// Banc de la musique des jeux d'adresse (enigme.js) : ADMIN_CODE=… node outils/essai-musique-jeux.js "$PWD" <dossier de captures>.
// Code d'équipe factice, serveur simulé avec le vrai api/enigme.js. Le son lui-même ne s'écoute pas ici : le banc compte les lectures.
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
let simule = 0; enigme.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
let mp3 = 0;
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
  if (u.pathname === '/audio/musique-jeux-adresse.mp3') mp3++;
  const f = path.join(repo, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
});
// Horloge de la page, joueur mémorisé, et un témoin des lectures Web Audio (départs, arrêts, boucle, durée, volume).
const INIT = ([t, qui]) => {
  const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } };
  localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: qui, jour: '2026-12-01' }));
  window.__zik = { departs: 0, arrets: 0, boucle: null, duree: 0, volume: null };
  window.__fs = 0; const rf = Element.prototype.requestFullscreen; // témoin des demandes de plein écran du navigateur
  Element.prototype.requestFullscreen = function () { window.__fs++; return rf ? rf.apply(this, arguments) : Promise.resolve(); };
  const A = window.AudioContext;
  if (A) {
    const c = A.prototype.createBufferSource;
    A.prototype.createBufferSource = function () {
      const s = c.call(this), st = s.start.bind(s), sp = s.stop.bind(s);
      s.start = (...a) => { window.__zik.departs++; window.__zik.boucle = s.loop; window.__zik.duree = s.buffer ? s.buffer.duration : 0; return st(...a); };
      s.stop = (...a) => { window.__zik.arrets++; return sp(...a); };
      return s;
    };
    const g = A.prototype.createGain;
    A.prototype.createGain = function () { const n = g.call(this); setTimeout(() => { window.__zik.volume = n.gain.value; }, 0); return n; };
  }
};
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  // Un joueur par appareil : les deux essais libres sont comptés par le serveur, par joueur.
  for (const qui of ['Camille', 'Sacha', 'Alix']) {
    le('2026-11-27T10:00:00+01:00'); await post({ code: C, prenom: qui, action: 'profil', avatar: [1, 2, 3] });
    le('2026-12-01T10:00:00+01:00'); await post({ code: C, prenom: qui, action: 'sapin', jours: [1] });
  }
  const br = await chromium.launch({ args: ['--autoplay-policy=document-user-activation-required'] });
  const res = [];
  const ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  for (const [nom, dev, qui] of [['tel', devices['iPhone 13'], 'Camille'], ['ordi', { viewport: { width: 1280, height: 900 } }, 'Sacha']]) {
    const ctx = await br.newContext({ ...dev });
    await ctx.addInitScript(INIT, [simule, qui]);
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    mp3 = 0;
    await page.goto(base + '/?ouverture=non&rappel=non#pharmacogames'); await page.waitForTimeout(3000);
    const z = () => page.evaluate(() => window.__zik);
    const son = () => page.evaluate(() => { const b = document.querySelector('#egSon'); return b ? b.textContent + '|' + b.getAttribute('aria-pressed') : ''; });
    const lancer = async () => { await page.locator('#egTry').click(); await page.waitForSelector('#egJbar', { timeout: 15000 }); await page.waitForTimeout(1500); };
    await page.locator('#egGrid .eg-cell[data-n="1"]').click(); await page.waitForTimeout(800);
    await lancer();
    ok(await son() === 'Musique : non|false', nom + ' : bouton « Musique » dans la barre du jeu, coupée par défaut');
    ok(mp3 === 0 && (await z()).departs === 0, nom + ' : coupée, rien n\'est chargé ni joué');
    await page.locator('#egSon').click(); await page.waitForTimeout(2500);
    let s = await z();
    ok(await son() === 'Musique : oui|true' && mp3 === 1 && s.departs === 1 && s.arrets === 0, nom + ' : un toucher la lance, fichier chargé une fois');
    ok(await page.evaluate(() => window.PharmacoJeuxSon === true), nom + ' : témoin posé pour l\'ambiance de l\'enquête');
    ok(s.boucle === true && s.duree > 65 && s.duree < 66.2, nom + ' : lecture en boucle, ' + s.duree.toFixed(3) + ' s décodées');
    ok(s.volume > 0.2 && s.volume < 0.4, nom + ' : volume bas (' + s.volume + ')');
    await page.screenshot({ path: path.join(outDir, nom + '-1-musique.png') });
    ok(await page.evaluate(() => { const b = document.querySelector('#egJbar').getBoundingClientRect(), j = document.querySelector('.eg-ill.jeu').getBoundingClientRect(); return j.top >= b.bottom - 1 && j.bottom <= innerHeight + 1 && document.documentElement.scrollWidth <= innerWidth; }), nom + ' : plein écran d\'office, le jeu tient sous la barre à trois boutons');
    await page.screenshot({ path: path.join(outDir, nom + '-2-plein.png') });
    // Garde de la partie : ni sélection, ni menu contextuel, ni copier, couper, coller ou glisser, sur toute la page.
    const garde = () => page.evaluate(() => ['body', '#egJbar', '#egSon', '.eg-ill.jeu', 'h1'].map(c => ['selectstart', 'contextmenu', 'copy', 'cut', 'paste', 'dragstart'].filter(t => { const e = new Event(t, { bubbles: true, cancelable: true }); (document.querySelector(c) || document.body).dispatchEvent(e); return !e.defaultPrevented; }).map(t => c + ' ' + t)).flat());
    const libre = await garde();
    ok(!libre.length && await page.evaluate(() => getComputedStyle(document.querySelector('#egJbar')).userSelect === 'none' && getComputedStyle(document.body).userSelect === 'none'), nom + ' : partie lancée, sélection et copier-coller bloqués sur toute la page ' + libre.join(', '));
    await page.locator('#egPlein').click(); await page.waitForTimeout(400);
    await page.locator('#egSon').click(); await page.waitForTimeout(300);
    s = await z();
    ok(await son() === 'Musique : non|false' && s.arrets === 1, nom + ' : un second toucher la coupe');
    await page.locator('#egSon').click(); await page.waitForTimeout(600);
    ok((await z()).departs === 2 && mp3 === 1, nom + ' : relancée sans recharger le fichier');
    await page.locator('#egQuit').click(); await page.waitForTimeout(500);
    s = await z();
    ok(s.arrets === 2 && !(await page.locator('#egJbar').count()), nom + ' : « Quitter l\'essai » arrête la musique');
    ok((await page.evaluate(() => ['copy', 'paste', 'selectstart'].filter(t => { const e = new Event(t, { bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented; }))).length === 0 && await page.evaluate(() => getComputedStyle(document.body).userSelect !== 'none'), nom + ' : partie quittée, sélection et copier-coller rendus à la page');
    ok(await page.evaluate(() => window.PharmacoJeuxSon === false), nom + ' : témoin levé à la fin de la partie');
    ok(await page.evaluate(() => localStorage.getItem('pm-jeux-son')) === '1', nom + ' : choix gardé sur l\'appareil');
    await lancer();
    s = await z();
    ok(await son() === 'Musique : oui|true' && s.departs === 3, nom + ' : partie suivante, la musique repart d\'elle-même');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForTimeout(200);
    ok((await z()).arrets === 3, nom + ' : onglet à l\'arrière-plan, elle se tait');
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForTimeout(400);
    ok((await z()).departs === 4, nom + ' : retour sur l\'onglet, elle reprend');
    ok(!errs.length, nom + ' : aucune erreur de page ' + errs.join(' ; '));
    await ctx.close();
  }
  // Plein écran sur iPad (12 décembre) : Safari quitte le sien au premier doigt glissé vers le bas ; la page garde donc le sien seul.
  for (const [nom, dev, qui, veut] of [['iPad', devices['iPad (gen 7)'], 'Alix', false], ['ordi', { viewport: { width: 1280, height: 900 } }, 'Alix', true]]) {
    const ctx = await br.newContext({ ...dev });
    await ctx.addInitScript(INIT, [simule, qui]);
    const page = await ctx.newPage();
    await page.goto(base + '/?ouverture=non&rappel=non#pharmacogames'); await page.waitForTimeout(3000);
    await page.locator('#egGrid .eg-cell[data-n="1"]').click(); await page.waitForTimeout(800);
    await page.locator('#egTry').click(); await page.waitForSelector('#egJbar', { timeout: 15000 }); await page.waitForTimeout(1500);
    const e = await page.evaluate(() => ({ fs: window.__fs, plein: document.documentElement.classList.contains('eg-plein') }));
    ok(e.plein && (e.fs > 0) === veut, nom + ' : partie en plein écran de la page, plein écran du navigateur ' + (veut ? 'demandé' : 'jamais demandé') + ' (' + e.fs + ')');
    await page.locator('#egPlein').click(); await page.waitForTimeout(300); await page.locator('#egPlein').click(); await page.waitForTimeout(300);
    const g = await page.evaluate(() => ({ fs: window.__fs, plein: document.documentElement.classList.contains('eg-plein') }));
    ok(g.plein && (veut || g.fs === 0), nom + ' : bouton « Plein écran », sortie puis retour' + (veut ? '' : ', toujours sans le navigateur'));
    await ctx.close();
  }
  await br.close(); server.close();
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})();
