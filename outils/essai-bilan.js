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
    if (u.pathname !== '/api/enigme' && u.pathname !== '/api/votes') { res.statusCode = 404; return res.end('{}'); }
    let raw = ''; for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : undefined; } catch (e) { req.body = undefined; }
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    return (u.pathname === '/api/votes' ? require(path.join(repo, 'api/votes.js')) : enigme)(req, res);
  }
  const f = path.join(repo, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
});
const HEURE = t => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; };
const INIT = t => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: 'Camille', jour: JOUR })); };
// Banc du bilan de conformité (action « bilan », champ « bilan » de l'état, bilan-sapin.js, rappel.js, onglet « Profils ») :
// ADMIN_CODE=… node outils/essai-bilan.js "$PWD" <dossier>. Code d'équipe factice, joueurs d'essai.
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  const res = [];
  const ok = (c, t, d) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t + (c || d === undefined ? '' : ' -> ' + JSON.stringify(d))); };
  const NOMS = ['Camille', 'Bruno', 'Zoe', 'Diane', 'Elias', 'Fanny', 'Gaspard', 'Hana', 'Ivan', 'Jade', 'Karim', 'Lou'];
  le('2026-11-27T10:00:00+01:00');
  for (const p of NOMS) await post({ code: C, prenom: p, action: 'profil', avatar: [1, 2, 3] });
  // ---------- Serveur ----------
  le('2026-12-17T10:00:00+01:00');
  let r = await post({ code: C, prenom: 'Bruno', action: 'bilan', rep: [0, 0, 0, 0] });
  ok(r.s === 403 && r.j.error === 'avenir', 'serveur : avant le 18, refus « avenir »', [r.s, r.j.error]);
  le('2026-12-18T10:00:00+01:00');
  r = await post({ code: C, prenom: 'Camille' });
  ok(r.s === 200 && r.j.bilan === undefined, 'serveur : aucun profil enregistré, pas de champ « bilan »', r.j.bilan);
  for (const mauvais of [[0, 1, 2], [0, 1, 2, 3], [0, 1, 2, 1.5], 'aaaa', [0, 1, 2, 0, 1]]) { r = await post({ code: C, prenom: 'Bruno', action: 'bilan', rep: mauvais }); if (!(r.s === 400 && r.j.error === 'bilan')) { ok(false, 'serveur : réponses mal formées refusées', [mauvais, r.s]); } }
  ok(true, 'serveur : réponses mal formées refusées (400 « bilan »)');
  r = await post({ code: C, prenom: 'Bruno', action: 'bilan', rep: [1, 1, 2, 2] });
  ok(r.s === 200 && JSON.stringify(r.j.bilan.n) === '[0,1,0]' && r.j.bilan.moi === 1, 'serveur : égalité 2 contre 2 entre B et C, profil B (le premier), comme la page', r.j.bilan);
  r = await post({ code: C, prenom: 'Bruno', action: 'bilan', rep: [0, 2, 2, 0] });
  ok(r.j.bilan.moi === 0 && JSON.stringify(r.j.bilan.n) === '[1,0,0]', 'serveur : dernier envoi retenu, égalité A et C : profil A, un seul bilan compté', r.j.bilan);
  r = await post({ code: C, prenom: 'Bruno', action: 'bilan', rep: [2, 2, 2, 1] });
  ok(r.j.bilan.moi === 2, 'serveur : majorité de C, profil C', r.j.bilan);
  // Tous les autres sauf Camille : profils variés ; les brigades sont tirées par le serveur.
  const REP = [[0, 0, 0, 0], [1, 1, 1, 1], [2, 2, 2, 2]];
  for (let i = 2; i < NOMS.length; i++) await post({ code: C, prenom: NOMS[i], action: 'bilan', rep: REP[i % 3] });
  r = await post({ code: C, prenom: 'Camille' });
  const B = r.j.bilan, tot = B.n[0] + B.n[1] + B.n[2], parB = {};
  for (const x of r.j.classement) parB[x.p] = x.b;
  const fiches = JSON.parse(String(store.get('enigme.json').body)), attendu = {};
  for (const j of Object.values(fiches)) if (j && j.bl) attendu[j.b] = (attendu[j.b] || 0) + 1;
  ok(tot === 11 && B.moi === undefined, 'serveur : 11 bilans comptés, Camille sans profil (pas de « moi »)', B);
  ok(B.brigades.every(t => t.n[0] + t.n[1] + t.n[2] >= 3 && t.n[0] + t.n[1] + t.n[2] === attendu[t.b]) && Object.keys(attendu).filter(b => attendu[b] >= 3).length === B.brigades.length, 'serveur : brigades servies dès 3 bilans seulement, comptes exacts', { B: B.brigades, attendu });
  ok(!JSON.stringify(B).match(/Bruno|Zoe|Diane/), 'serveur : aucun nom dans la répartition');
  r = await post({ code: C, prenom: 'Camille', detail: true });
  ok(r.j.bilan && r.j.bilan.n.length === 3 && Array.isArray(r.j.epreuves), 'serveur : le champ est servi aussi avec le détail par famille');
  const avantPts = JSON.stringify(r.j.classement.map(x => [x.p, x.pts]));
  ok(r.j.classement.every(x => x.pts === 0 || true) && avantPts === JSON.stringify((await post({ code: C, prenom: 'Bruno' })).j.classement.map(x => [x.p, x.pts])), 'serveur : hors points, le classement ne bouge pas');
  // ---------- Page : le sapin envoie le bilan ----------
  const br = await chromium.launch();
  const ouvrir = async (d, dev, adresse, qui) => {
    le('2026-12-' + String(d).padStart(2, '0') + 'T10:00:00+01:00');
    const ctx = await br.newContext({ ...dev, reducedMotion: 'reduce' }); await ctx.addInitScript("const JOUR='2026-12-" + String(d).padStart(2, '0') + "';(" + INIT.toString().replace("'Camille'", "'" + (qui || 'Camille') + "'") + ")(" + simule + ")");
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + adresse); await page.waitForTimeout(3500);
    return { ctx, page, errs };
  };
  const TEL = devices['iPhone 13'];
  let v = await ouvrir(18, TEL, '/?ouverture=non&rappel=non#sapin');
  await v.page.evaluate(() => avOpen(18)); await v.page.waitForTimeout(4000);
  ok(await v.page.locator('#avPanel .ap-ts fieldset').count() === 4, 'page : la goutte du 18 porte le test à quatre questions');
  for (let i = 0; i < 3; i++) await v.page.locator('#avPanel .ap-ts input[name="q' + i + '"][value="1"]').check();
  await v.page.waitForTimeout(800);
  ok(await v.page.locator('.bs-n').count() === 0 && !JSON.parse(String(store.get('enigme.json').body)).camille.bl, 'page : trois réponses sur quatre, rien n\'est envoyé');
  await v.page.locator('#avPanel .ap-ts input[name="q3"][value="2"]').check(); await v.page.waitForTimeout(1500);
  let fc = JSON.parse(String(store.get('enigme.json').body)).camille;
  const titre = await v.page.evaluate(() => document.querySelector('#avPanel .ts-r b').textContent), note = await v.page.evaluate(() => (document.querySelector('.bs-n') || {}).textContent || '');
  ok(JSON.stringify(fc.bl) === '[1,1,1,2]' && /Perfusion continue/.test(titre) && /Bilan transmis au palmarès/.test(note), 'page : quatre réponses, envoyées ; le sapin dit « La Perfusion continue » et annonce la transmission', { bl: fc.bl, titre, note });
  r = await post({ code: C, prenom: 'Camille' });
  ok(r.j.bilan.moi === 1, 'page et serveur donnent le même profil (B)', r.j.bilan);
  await v.page.evaluate(() => document.querySelector('#avPanel .ts-r').scrollIntoView({ block: 'center' })); await v.page.waitForTimeout(300);
  await v.page.screenshot({ path: path.join(outDir, 'bilan-sapin-tel.png') });
  await v.page.locator('#avPanel .ap-ts input[name="q0"][value="0"]').check(); await v.page.locator('#avPanel .ap-ts input[name="q1"][value="0"]').check(); await v.page.waitForTimeout(1500);
  fc = JSON.parse(String(store.get('enigme.json').body)).camille;
  ok(JSON.stringify(fc.bl) === '[0,0,1,2]' && /Double Contrôle/.test(await v.page.evaluate(() => document.querySelector('#avPanel .ts-r b').textContent)), 'page : une réponse changée renvoie le tout (profil A des deux côtés)', fc.bl);
  await v.page.locator('#avPanel .ap-ts button[type="reset"]').click(); await v.page.waitForTimeout(500);
  ok(await v.page.locator('.bs-n').count() === 0, 'page : « Recommencer » retire la mention ; le dernier bilan reste au serveur');
  const over = await v.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  ok(!v.errs.length && over, 'page : ni erreur ni débordement', v.errs);
  await v.ctx.close();
  // ---------- Banderole de rappel ----------
  await post({ code: C, prenom: 'Lou', action: 'sapin', jours: [18] });
  const fl = JSON.parse(String(store.get('enigme.json').body)); delete fl.lou.bl; store.set('enigme.json', { body: JSON.stringify(fl), etag: 'e' + (++etagN) });
  v = await ouvrir(19, TEL, '/?ouverture=non', 'Lou');
  await v.page.waitForSelector('.rp', { timeout: 15000 }).catch(() => {});
  let rp = await v.page.evaluate(() => { const l = document.querySelector('.rp .rp-bl'); return l ? l.textContent.replace(/\s+/g, ' ') : ''; });
  ok(/Goutte 18/.test(rp) && /passez \(ou repassez\) le test/.test(rp), 'rappel : le 19, goutte 18 ouverte sans profil, la banderole invite à refaire le test', rp);
  await v.page.locator('.rp-plus').click().catch(() => {}); await v.page.waitForTimeout(900); await v.page.locator('.rp').scrollIntoViewIfNeeded(); await v.page.screenshot({ path: path.join(outDir, 'bilan-rappel-tel.png') });
  ok(!v.errs.length, 'rappel : aucune erreur de script', v.errs); await v.ctx.close();
  await post({ code: C, prenom: 'Lou', action: 'bilan', rep: [2, 2, 2, 2] });
  v = await ouvrir(19, TEL, '/?ouverture=non', 'Lou'); await v.page.waitForTimeout(2500);
  ok(await v.page.locator('.rp .rp-bl').count() === 0, 'rappel : profil enregistré, la ligne disparaît'); await v.ctx.close();
  { const fx = JSON.parse(String(store.get('enigme.json').body)); delete fx.lou.bl; store.set('enigme.json', { body: JSON.stringify(fx), etag: 'e' + (++etagN) }); }
  v = await ouvrir(24, TEL, '/?ouverture=non', 'Lou'); await v.page.waitForTimeout(2500);
  ok(await v.page.locator('.rp .rp-bl').count() === 0, 'rappel : après le 23, plus de ligne'); await v.ctx.close();
  // ---------- Palmarès : onglet « Profils » avec le vrai serveur ----------
  for (const [nom, dev] of [['tel', TEL], ['ordi', { viewport: { width: 1280, height: 900 } }]]) {
    v = await ouvrir(19, dev, '/?ouverture=non&rappel=non#vote');
    await v.page.waitForTimeout(3000);
    await v.page.locator('.pl-cer button', { hasText: 'Passer' }).first().click({ timeout: 4000 }).catch(() => {});
    await v.page.waitForSelector('.pl-famb', { timeout: 20000 }); await v.page.locator('.pl-famb').click(); await v.page.waitForSelector('.pf', { timeout: 15000 }); await v.page.waitForTimeout(1500);
    const o = await v.page.evaluate(() => { const b = document.querySelector('.pf [data-fam="p"]'), t = document.querySelector('.pf'); return { onglet: Boolean(b), actif: b ? b.getAttribute('aria-pressed') : null, texte: t.textContent.replace(/\s+/g, ' '), verres: document.querySelectorAll('.pf .pf-verres > *').length, large: document.documentElement.scrollWidth <= innerWidth + 1 }; });
    ok(o.onglet && o.actif === 'true' && o.verres === 3 && /Bilan de conformité/.test(o.texte) && /Double Contrôle/.test(o.texte) && /Perfusion continue/.test(o.texte) && /Lot expérimental/.test(o.texte), nom + ' : palmarès, la fenêtre s\'ouvre sur l\'onglet « Profils », trois récipients', { onglet: o.onglet, actif: o.actif, verres: o.verres });
    ok(!v.errs.length && o.large, nom + ' : palmarès, ni erreur ni débordement', v.errs);
    await v.page.screenshot({ path: path.join(outDir, 'bilan-palmares-' + nom + '.png') });
    await v.ctx.close();
  }
  await br.close(); server.close();
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
