// Banc de la fiche de départ commune des jeux d'adresse et de la notice en cartes (demande du pharmacien, 17 décembre) :
// ADMIN_CODE=… node outils/essai-fiche-depart.js "$PWD" <dossier de captures>. Vrai api/enigme.js sur la vraie banque, magasin simulé,
// horloge pilotée, code d'équipe factice. La page ne montre la fiche sous un navigateur piloté qu'avec ?fiche=essai.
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
  if (u.pathname === '/nu') { res.setHeader('Content-Type', TYPES['.html']); return res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;font-family:sans-serif"><div id="z"></div><script src="/jeux.js"></script>'); }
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
const AVEC = ['bowling', 'tir', 'flipper', 'tennis', 'labyrinthe', 'basket', 'penalty', 'volley', 'haies', 'etageres', 'pastilles', 'twirling', 'tour', 'seringue', 'minigolf', 'badminton'];
const SANS = ['halterophilie', 'handball', 'velo', 'biathlon', 'natation'];
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  for (const qui of ['Camille', 'Sacha', 'Alix']) { le('2026-11-27T10:00:00+01:00'); await post({ code: C, prenom: qui, action: 'profil', avatar: [1, 2, 3] }); }
  le('2026-12-01T10:00:00+01:00');
  const br = await chromium.launch();
  const errs = [];
  // 1. Les fiches elles-mêmes, jeu par jeu, hors de la page.
  {
    const ctx = await br.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true }), page = await ctx.newPage(); page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/nu');
    const vu = await page.evaluate(async ([avec, sans]) => {
      const z = document.getElementById('z'), o = {};
      for (const n of avec.concat(sans)) {
        const stop = window.PharmacoJeux[n](z, { duree: 60, fiche: true, onFin() {} }); const f = z.querySelector('.pj-fiche');
        o[n] = f ? { pas: f.querySelectorAll('.pj-fi-v li').length, svg: f.querySelectorAll('.pj-fi-v svg').length, titre: f.querySelector('.pj-fi-tete b').textContent, acc: f.querySelector('.pj-fi-acc').textContent.length,
          long: Math.max(...[...f.querySelectorAll('.pj-fi-v span')].flatMap(s => s.innerHTML.split('<br>').map(t => t.length))), cv: z.querySelectorAll('canvas').length, large: f.scrollWidth <= z.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth,
          aria: (f.getAttribute('aria-label') || '').length, haut: f.getBoundingClientRect().height } : { cv: z.querySelectorAll('canvas').length };
        stop(); o[n].reste = z.querySelectorAll('.pj-fiche').length; await new Promise(r => setTimeout(r, 30)); o[n].apres = z.querySelectorAll('canvas').length;
      }
      const sansOpt = (() => { const stop = window.PharmacoJeux.bowling(z, { duree: 60, onFin() {} }); const r = [z.querySelectorAll('.pj-fiche').length, z.querySelectorAll('canvas').length]; stop(); return r; })();
      return { o, sansOpt };
    }, [AVEC, SANS]);
    const A = AVEC.map(n => vu.o[n]);
    ok(A.every(f => f.pas >= 3 && f.pas <= 4 && f.svg === f.pas), 'les 16 jeux sans fiche propre ont la fiche commune, trois ou quatre vignettes dessinées', AVEC.filter((n, i) => !(A[i].pas >= 3 && A[i].svg === A[i].pas)));
    ok(A.every(f => f.titre && f.acc > 20 && f.acc <= 100 && f.aria > 60), 'chaque fiche a son titre, une phrase d\'objectif courte et un libellé lu par les lecteurs d\'écran', A.map(f => f.acc));
    ok(A.every(f => f.long <= 16), 'légendes des vignettes : 16 caractères au plus par ligne', AVEC.filter((n, i) => A[i].long > 17));
    ok(A.every(f => f.cv === 0), 'tant que la fiche est affichée, le jeu n\'est pas monté : le chrono ne tourne pas');
    ok(A.every(f => f.large), '320 px : aucune fiche ne déborde en largeur', AVEC.filter((n, i) => !A[i].large));
    ok(A.every(f => f.haut <= 480), '320 px : la fiche tient en 480 px de haut', A.map(f => Math.round(f.haut)));
    ok(A.every(f => f.reste === 0 && f.apres === 0), 'arrêt pendant la fiche : elle disparaît et le jeu ne démarre pas');
    ok(SANS.every(n => vu.o[n].pas === undefined && vu.o[n].cv === 1), 'les cinq jeux récents gardent leur propre fiche : pas de fiche commune', SANS.map(n => vu.o[n]));
    ok(vu.sansOpt[0] === 0 && vu.sansOpt[1] === 1, 'sans l\'option `fiche`, le jeu part aussitôt (bancs des jeux inchangés)', vu.sansOpt);
    // Départ : bouton inerte d'abord, puis un toucher lance ; sans geste, départ d'office.
    const dep = await page.evaluate(async () => {
      const z = document.getElementById('z'), att = ms => new Promise(r => setTimeout(r, ms)); let stop = window.PharmacoJeux.basket(z, { duree: 60, fiche: true, onFin() {} });
      const b = z.querySelector('.pj-fi-go'), r = { inerte: b.disabled, texte0: b.textContent }; z.querySelector('.pj-fiche').click(); r.tropTot = z.querySelectorAll('canvas').length;
      await att(950); r.pret = !b.disabled; r.texte = b.textContent; z.querySelector('.pj-fiche').click(); r.parti = [z.querySelectorAll('.pj-fiche').length, z.querySelectorAll('canvas').length]; stop();
      stop = window.PharmacoJeux.basket(z, { duree: 60, fiche: true, onFin() {} }); await att(950); document.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true })); r.espace = [z.querySelectorAll('.pj-fiche').length, z.querySelectorAll('canvas').length]; stop();
      stop = window.PharmacoJeux.basket(z, { duree: 60, fiche: true, onFin() {} }); await att(12300); r.office = [z.querySelectorAll('.pj-fiche').length, z.querySelectorAll('canvas').length]; stop();
      return r;
    });
    ok(dep.inerte && /pause/.test(dep.texte0) && dep.tropTot === 0, 'départ : bouton inerte « Chrono en pause… », un toucher trop tôt ne lance rien', dep);
    ok(dep.pret && /Touchez pour lancer le chrono/.test(dep.texte) && dep.parti[0] === 0 && dep.parti[1] === 1, 'départ : « Touchez pour lancer le chrono », un toucher retire la fiche et monte le jeu', dep);
    ok(dep.espace[0] === 0 && dep.espace[1] === 1, 'départ : Espace lance aussi la partie', dep.espace);
    ok(dep.office[0] === 0 && dep.office[1] === 1, 'départ : sans geste, la partie part seule au bout de 12 s', dep.office);
    await ctx.close();
  }
  // 2. Dans la page : la notice en cartes, la fiche avant l'essai libre, et les réglages de l'adresse.
  const ouvrir = async (qui, suffixe, vue) => {
    const ctx = await br.newContext({ viewport: vue || { width: 390, height: 844 }, hasTouch: true });
    await ctx.addInitScript(([t, q]) => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: q, jour: '2026-12-01' })); }, [simule, qui]);
    const page = await ctx.newPage(); page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non&rappel=non' + suffixe + '#pharmacogames'); await page.waitForTimeout(3000);
    await page.locator('#egGrid .eg-cell[data-n="1"]').click(); await page.waitForTimeout(900);
    return { ctx, page };
  };
  {
    const { ctx, page } = await ouvrir('Camille', '&fiche=essai');
    await page.locator('.eg-plus summary').first().click(); await page.waitForTimeout(300);
    const n = await page.evaluate(() => { const L = [...document.querySelectorAll('#egPanel .eg-plus .eg-rg.eg-sch li')]; return { n: L.length, svg: L.filter(l => l.querySelector('svg')).length, b: L.map(l => (l.querySelector('b') || {}).textContent || ''), deb: document.documentElement.scrollWidth <= innerWidth, col: getComputedStyle(document.querySelector('#egPanel .eg-sch')).gridTemplateColumns.split(' ').length }; });
    ok(n.n >= 2 && n.svg === n.b.filter(Boolean).length && n.b.filter(Boolean).length >= 2, 'page : la notice dépliée est en cartes, un pictogramme par rubrique', n);
    ok(n.b.filter(Boolean).every(t => ['Clavier', 'Points', 'Pièges', 'Astuce', 'Note'].includes(t)), 'page : chaque carte porte son étiquette (Clavier, Points, Pièges, Astuce, Note)', n.b);
    ok(n.deb && n.col === 1, 'page, 390 px : une carte par ligne, rien ne déborde', n);
    await page.locator('#egPanel').screenshot({ path: path.join(outDir, 'notice-cartes-390.png') });
    await page.locator('#egTry').click(); await page.waitForSelector('#egJbar', { timeout: 15000 }); await page.waitForTimeout(500);
    const f = await page.evaluate(() => ({ fiche: document.querySelectorAll('.eg-ill.jeu .pj-fiche').length, cv: document.querySelectorAll('.eg-ill.jeu canvas').length, plein: document.documentElement.classList.contains('eg-plein'), deb: document.documentElement.scrollWidth <= innerWidth, police: getComputedStyle(document.querySelector('.pj-fiche')).fontFamily === getComputedStyle(document.querySelector('#egPanel')).fontFamily }));
    ok(f.fiche === 1 && f.cv === 0, 'page : l\'essai libre s\'ouvre sur la fiche de départ, jeu pas encore monté', f);
    ok(f.plein && f.deb && f.police, 'page : la fiche est en plein écran avec la barre du jeu, dans la police du site, sans débordement', f);
    await page.waitForTimeout(700); await page.screenshot({ path: path.join(outDir, 'fiche-page-390.png') });
    await page.locator('.pj-fiche').click(); await page.waitForTimeout(600);
    const g = await page.evaluate(() => [document.querySelectorAll('.pj-fiche').length, document.querySelectorAll('.eg-ill.jeu canvas').length]);
    ok(g[0] === 0 && g[1] === 1, 'page : un toucher sur la fiche lance le jeu', g);
    await page.screenshot({ path: path.join(outDir, 'jeu-lance-390.png') });
    await page.locator('#egQuit').click(); await page.waitForTimeout(600);
    ok(!(await page.locator('.pj-fiche, .eg-ill.jeu canvas').count()), 'page : « Quitter l\'essai » referme tout');
    await ctx.close();
  }
  {
    const { ctx, page } = await ouvrir('Sacha', '&fiche=essai', { width: 1280, height: 900 });
    await page.locator('.eg-plus summary').first().click(); await page.waitForTimeout(300);
    const col = await page.evaluate(() => getComputedStyle(document.querySelector('#egPanel .eg-sch')).gridTemplateColumns.split(' ').length);
    ok(col === 2, 'page, ordinateur : la notice passe sur deux colonnes', col);
    await page.locator('#egPanel').screenshot({ path: path.join(outDir, 'notice-cartes-1280.png') });
    await page.locator('#egTry').click(); await page.waitForSelector('#egJbar', { timeout: 15000 }); await page.waitForTimeout(600);
    await page.locator('.pj-fiche').click(); await page.waitForTimeout(300);
    ok(await page.locator('.pj-fiche').count() === 1, 'page : un clic avant 0,8 s ne lance rien');
    await page.locator('#egQuit').click(); await page.waitForTimeout(400); await ctx.close();
  }
  for (const [qui, suffixe, quoi] of [['Alix', '', 'navigateur piloté (bancs)'], ['Alix', '&fiche=non', '?fiche=non']]) {
    const { ctx, page } = await ouvrir(qui, suffixe);
    await page.locator('#egTry').click(); await page.waitForSelector('#egJbar', { timeout: 15000 }); await page.waitForTimeout(700);
    const g = await page.evaluate(() => [document.querySelectorAll('.pj-fiche').length, document.querySelectorAll('.eg-ill.jeu canvas').length]);
    ok(g[0] === 0 && g[1] === 1, 'page, ' + quoi + ' : pas de fiche, le jeu part aussitôt', g);
    await page.locator('#egQuit').click(); await page.waitForTimeout(400); await ctx.close();
  }
  ok(!errs.length, 'aucune erreur de script', errs);
  await br.close(); server.close();
  const bons = res.filter(Boolean).length; console.log(bons + ' / ' + res.length + ' contrôles réussis'); process.exit(bons === res.length ? 0 : 1);
})();
