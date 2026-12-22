// Banc du vote à la centrifugeuse (vote-carrousel.js) : vraie page, vrai vote.js, vrai api/votes.js, magasin en mémoire, prénoms factices.
// node outils/essai-vote-carrousel.js <dossier des captures> [tel|ordi|calme]
const path = require('path'), fs = require('fs'), http = require('http'), R = path.join(__dirname, '..'), OUT = process.argv[2] || require('os').tmpdir(), QUI = process.argv[3];
process.argv[2] = R; const { mag, le, h } = require('./essai-palmares-serveur.js'); const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const G = JSON.parse(fs.readFileSync(path.join(R, 'index.html'), 'utf8').match(/^const G=(\[.*\]);?\s*$/m)[1]), de = c => G.filter(g => g.c === c).map(g => g.n);
const noms = ['Alice', 'Bruno', 'Chloé', 'David', 'Emma', 'Farid'], envois = [];
const SRC = fs.readFileSync(path.join(__dirname, 'essai-palmares-page.js'), 'utf8'), enigme = new Function('let mode = "points", demandes = [], bonus = null;' + SRC.slice(SRC.indexOf('const pseudos'), SRC.indexOf('let mode =')) + SRC.slice(SRC.indexOf('function enigme(b)'), SRC.indexOf('const srv =')) + 'return enigme;')();
let lent = 0;
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let d = '';
  if (u === '/api/votes') { q.on('data', c => d += c); q.on('end', () => { const b = d ? JSON.parse(d) : undefined; if (b && (b.cats || b.retirer)) envois.push(b); const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { setTimeout(() => { s.writeHead(this.c || 200, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); }, lent); } }; h({ method: q.method, body: b }, res); }); return; }
  if (u === '/api/enigme' && q.method === 'POST') { q.on('data', c => d += c); q.on('end', () => { const b = JSON.parse(d || '{}'); s.writeHead(b.code === 'equipe' ? 200 : 401, { 'content-type': 'application/json' }); s.end(JSON.stringify(b.code === 'equipe' ? enigme(b) : { error: 'code' })); }); return; }
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end('{}'); }
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0; const err = [], ok = (c, m) => { n++; if (!c) err.push(m); };
const votes = () => JSON.parse(mag.get('votes.json').d);
const semer = () => { const V = {}; [['Alice', 'F', 0, { E: 0 }], ['Bruno', 'X', 1, { F: 0, I: 2 }], ['David', 'F', 1, {}], ['Emma', 'I', 2, { F: 0, X: 1 }]].forEach(([p, k, i, c], t) => { const cats = { [k]: de(k)[i] }; for (const z in c) cats[z] = de(z)[c[z]]; V[p.toLowerCase()] = { p, g: de(k)[i], c: cats, t: Date.parse('2026-12-10T10:00:00Z') + t }; }); mag.set('votes.json', { d: JSON.stringify(V), e: '"v' + Math.random() + '"' }); };
(async () => {
  mag.set('participants.json', { d: JSON.stringify({ noms }), e: '"p"' }); mag.set('enigme.json', { d: JSON.stringify({ capsule: { p: 'Capsule', l: 'Chloé' } }), e: '"e"' }); le('2026-12-22T10:00:00+01:00');
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch();
  for (const [m, vp] of [['tel', { width: 390, height: 844 }], ['ordi', { width: 1280, height: 900 }], ['calme', { width: 390, height: 844 }]]) {
    if (QUI && QUI !== m) continue; semer(); envois.length = 0; const tel = m !== 'ordi', calme = m === 'calme';
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: tel, isMobile: tel, reducedMotion: calme ? 'reduce' : 'no-preference' });
    const page = async mem => { const p = await ctx.newPage(); p.on('pageerror', e => err.push(m + ' ' + e.message)); await p.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.pl-cer.plein{display:none!important}html.pl-cer-on,html.pl-cer-on body{overflow:visible!important}'; document.head.appendChild(s); })); await p.addInitScript(x => { if (x) for (const k in x) if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(x[k])); }, mem); await p.goto(base + '/?ouverture=non&noel=non&rappel=non#vote'); await p.waitForSelector('#vkBloc .vk-nom h4'); return p; };
    const nom = p => p.textContent('.vk-nom h4'), repos = async p => { await p.waitForTimeout(140); await p.waitForFunction(() => document.querySelector('.vk-m.vk-net'), null, { timeout: 9000 }); await p.waitForTimeout(80); };
    const photo = async (p, f, sel) => { const e = sel && await p.$(sel); if (e) await e.screenshot({ path: path.join(OUT, m + '-' + f + '.png') }); else await p.screenshot({ path: path.join(OUT, m + '-' + f + '.png') }); };
    // Sans code : l'anneau tourne, le vote renvoie au code d'équipe
    let p = await page(null); await p.waitForFunction(() => /code/i.test(document.querySelector('.vk-go')?.textContent || '')); ok(await p.isVisible('#vtGate') && !(await p.isVisible('.vk-ap')), m + ' : sans code');
    await p.click('.vk-go'); ok(await p.evaluate(() => document.activeElement.id === 'vtCode'), m + ' : le bouton mène au code');
    await p.fill('#vtCode', 'equipe'); await p.click('#vtGate button'); await p.waitForSelector('#vkNom'); ok(await p.isHidden('#vtForm') && await p.isVisible('.vk-pl'), m + ' : bulletin replié, choix du nom');
    await p.selectOption('#vkNom', 'Alice'); await p.waitForFunction(() => document.querySelectorAll('.vk-p.a').length === 2); ok((await p.textContent('.vk-p.hy small')) === de('F')[0], m + ' : bulletin existant relu dans le portoir');
    await p.close(); await ctx.clearCookies();
    // Joueur reconnu à son pseudo (Capsule, relié à Chloé), jamais voté
    p = await page({ 'pharmacotechnie-enigme-2026': { code: 'equipe', prenom: 'Capsule', jour: new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()) } });
    await p.evaluate(() => { localStorage.removeItem('pharmacotechnie-vote-2026'); }); await p.waitForFunction(() => /vote pour ce jeu/.test(document.querySelector('.vk-go')?.textContent || ''));
    ok(await p.isVisible('.vk-ap'), m + ' : rappel « Il manque ton vote »'); await photo(p, 'page'); await p.click('.vk-ap'); await p.waitForTimeout(calme ? 200 : 1500); ok(await p.evaluate(() => Math.abs(document.querySelector('#vkBloc').getBoundingClientRect().top) < 60), m + ' : le rappel mène au bloc'); await repos(p); await photo(p, 'accueil');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), m + ' : pas de débordement'); ok(await p.evaluate(() => document.querySelector('.vk-go').getBoundingClientRect().bottom < innerHeight), m + ' : bouton de vote visible au premier écran');
    const r = await p.locator('.vk-scene').boundingBox(), y = r.y + r.height * .5, x = r.x + r.width / 2; let a = await nom(p);
    if (tel) { const s = await ctx.newCDPSession(p), e = (type, X) => s.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: X, y }] }); await e('touchStart', x + 60); for (let i = 1; i <= 9; i++) { await e('touchMove', x + 60 - i * 14); await p.waitForTimeout(16); } if (!calme) await photo(p, 'mouvement', '.vk'); await e('touchEnd'); }
    else { await p.mouse.move(x, y); await p.waitForTimeout(300); await p.mouse.move(x + 60, y - 50); await p.waitForTimeout(500); await photo(p, 'survol', '.vk'); await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 9; i++) { await p.mouse.move(x - i * 22, y); await p.waitForTimeout(12); } await photo(p, 'mouvement', '.vk'); await p.mouse.up(); await p.mouse.move(x, r.y - 30); }
    await repos(p); ok(await nom(p) !== a, m + ' : glisser'); ok(!envois.length, m + ' : glisser ne vote pas'); a = await nom(p);
    await p.click('.vk-f[data-p="1"]'); await repos(p); ok(await nom(p) !== a, m + ' : flèche'); await p.focus('.vk-scene'); await p.keyboard.press('ArrowLeft'); await repos(p); ok(await nom(p) === a, m + ' : clavier');
    const vx = x + r.width * (tel ? .34 : .13); if (tel) await p.touchscreen.tap(vx, y); else await p.mouse.click(vx, y); await repos(p); ok(await nom(p) !== a && !envois.length, m + ' : toucher une voisine la met de face, sans voter');
    // Recherche, puis premier vote en touchant le flacon de face
    await p.fill('#vkQ', 'botsw'); await repos(p); ok(await nom(p) === 'Botswana', m + ' : recherche'); await p.waitForTimeout(260); await p.locator('.vk-scene').scrollIntoViewIfNeeded(); const r2 = await p.locator('.vk-scene').boundingBox(); if (tel) await p.touchscreen.tap(r2.x + r2.width / 2, r2.y + r2.height * .5); else await p.mouse.click(r2.x + r2.width / 2, r2.y + r2.height * .5);
    await p.waitForSelector('.vk-c.mien', { state: 'attached' }); if (!calme) { await p.waitForTimeout(520); await photo(p, 'sceau', '.vk'); }
    ok(votes().chloe.g === 'Botswana' && votes().chloe.c.F === 'Botswana', m + ' : vote écrit, médaille et plus grande Hype');
    await p.waitForTimeout(100); const haut0 = await p.evaluate(() => document.querySelector('#vkBloc').getBoundingClientRect().top); await p.waitForFunction(() => document.querySelector('.vk-p.hy .vk-sc'), null, { timeout: 5000 });
    ok(await p.isHidden('.vk-ap'), m + ' : rappel retiré'); await p.waitForTimeout(1900); ok(Math.abs(await p.evaluate(() => document.querySelector('#vkBloc').getBoundingClientRect().top) - haut0) < 3, m + ' : la page ne saute pas quand le palmarès se relit'); ok(/Botswana/.test(await p.textContent('#vtHall')), m + ' : hall of fame à jour'); await photo(p, 'portoir', '.vk');
    if (!calme) { await p.waitForFunction(() => document.querySelector('.vk-p[aria-pressed=true]'), null, { timeout: 6000 }); ok(await p.textContent('.vk-p[aria-pressed=true] b') === 'Agent habilité', m + ' : passage à la famille suivante'); } else await p.click('.vk-p[data-k=I]');
    await repos(p); ok(/Ma médaille/.test(await p.textContent('.vk-go')), m + ' : médaille proposée, préféré gardé'); a = await nom(p); await p.click('.vk-go'); await p.waitForFunction(() => document.querySelectorAll('.vk-p.a').length === 2); ok(votes().chloe.g === 'Botswana' && votes().chloe.c.I === a, m + ' : médaille seule, préféré intact');
    // Médaille donnée ailleurs entre-temps : gardée
    const V = votes(); V.chloe.c.X = de('X')[3]; mag.set('votes.json', { d: JSON.stringify(V), e: '"z' + m + '"' }); await p.waitForTimeout(4200); await p.click('.vk-p[data-k=E]'); await p.waitForTimeout(100); if (await p.getAttribute('.vk-p[data-k=E]', 'aria-pressed') !== 'true') await p.click('.vk-p[data-k=E]'); await repos(p); a = await nom(p);
    await p.click('[data-a=voter]'); await p.waitForFunction(() => document.querySelectorAll('.vk-p.a').length === 4, null, { timeout: 5000 }); ok(votes().chloe.g === a && votes().chloe.c.X === de('X')[3] && votes().chloe.c.F === 'Botswana', m + ' : nouveau préféré, médailles des autres familles gardées'); await p.waitForTimeout(1200); await photo(p, 'complet', '.vk');
    await p.click('.vk-pl'); ok(await p.isVisible('#vtForm') && await p.inputValue('#vtCF') === 'Botswana' && await p.inputValue('#vtNom') === 'Chloé', m + ' : bulletin détaillé rempli'); await p.waitForTimeout(900); await photo(p, 'deplie'); await p.click('.vk-pl');
    await p.locator('[data-a=retirer]').click(); await p.waitForFunction(() => document.querySelectorAll('.vk-p.a').length === 3); ok(!votes().chloe.g && !votes().chloe.c.E && votes().chloe.c.F === 'Botswana', m + ' : retrait'); ok(Object.keys(votes()).length === 5 && votes().alice.c.E === de('E')[0], m + ' : bulletins des autres intacts');
    // Clôture : le bloc s'efface
    le('2027-01-05T00:00:30+01:00'); await p.click('.vk-go'); await p.waitForSelector('#vkBloc', { state: 'detached' }); ok(await p.waitForSelector('#vtClos:not([hidden])').then(() => true, () => false), m + ' : clôture, bloc retiré'); le('2026-12-22T10:00:00+01:00'); await ctx.close();
  }
  await b.close(); srv.close(); console.log((n - err.length) + ' / ' + n + ' contrôles'); err.forEach(e => console.log('- ' + e)); process.exit(err.length ? 1 : 0);
})().catch(e => { console.log('ARRÊT', e.message.split('\n').slice(0, 4).join(' '), err); process.exit(1); });
