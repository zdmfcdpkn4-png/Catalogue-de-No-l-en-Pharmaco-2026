// Banc du relevé du vote de la Hype par stats.js (demande du pharmacien, 22 décembre) : usage de la centrifugeuse et voie de
// chaque vote. Vraie page, vrais vote.js, vote-carrousel.js et api/votes.js, magasin en mémoire, prénoms factices ;
// /api/stats est un témoin qui garde ce que la page envoie. Le serveur et le tableau sont contrôlés dans essai-stats-epreuves.js.
// node outils/essai-stats-vote.js "$PWD" <dossier des captures>
const path = require('path'), fs = require('fs'), http = require('http'), R = process.argv[2] || path.join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir();
fs.mkdirSync(OUT, { recursive: true }); process.argv[2] = R;
const { mag, le, h } = require('./essai-palmares-serveur.js'); const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const SRC = fs.readFileSync(path.join(__dirname, 'essai-palmares-page.js'), 'utf8'), enigme = new Function('let mode = "points", demandes = [], bonus = null;' + SRC.slice(SRC.indexOf('const pseudos'), SRC.indexOf('let mode =')) + SRC.slice(SRC.indexOf('function enigme(b)'), SRC.indexOf('const srv =')) + 'return enigme;')();
const journaux = [], votesVus = [];
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let d = '';
  if (u === '/api/votes') { q.on('data', c => d += c); q.on('end', () => { const b = d ? JSON.parse(d) : undefined; if (b && (b.cats || b.jeu || b.retirer)) votesVus.push(b); const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { s.writeHead(this.c || 200, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); } }; h({ method: q.method, body: b }, res); }); return; }
  if (u === '/api/stats') { q.on('data', c => d += c); q.on('end', () => { const b = JSON.parse(d || '{}'); if (b.journal) journaux.push(b); s.writeHead(200, { 'content-type': 'application/json' }); s.end(JSON.stringify({ journal: true, ok: true })); }); return; }
  if (u === '/api/enigme' && q.method === 'POST') { q.on('data', c => d += c); q.on('end', () => { const b = JSON.parse(d || '{}'); s.writeHead(b.code === 'equipe' ? 200 : 401, { 'content-type': 'application/json' }); s.end(JSON.stringify(b.code === 'equipe' ? enigme(b) : { error: 'code' })); }); return; }
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end('{}'); }
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const res = [], ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
(async () => {
  mag.set('participants.json', { d: JSON.stringify({ noms: ['Alice', 'Bruno', 'Chloé', 'David'] }), e: '"p"' }); mag.set('enigme.json', { d: JSON.stringify({ capsule: { p: 'Capsule', l: 'Chloé' } }), e: '"e"' }); le('2026-12-22T10:00:00+01:00');
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch(), err = [];
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.pl-cer.plein{display:none!important}html.pl-cer-on,html.pl-cer-on body{overflow:visible!important}'; document.head.appendChild(s); }));
  await ctx.addInitScript(x => { if (!localStorage.getItem('pharmacotechnie-enigme-2026')) localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify(x)); }, { code: 'equipe', prenom: 'Capsule', jour });
  const vc = p => p.evaluate(() => { const S = JSON.parse(localStorage.getItem('pm-stats') || '{}'), k = Object.keys(S.d || {}).find(x => /\|Capsule$/.test(x)); return ((S.d[k] || {}).vc || []).join(); });
  const repos = async p => { await p.waitForTimeout(140); await p.waitForFunction(() => document.querySelector('.vk-m.vk-net'), null, { timeout: 9000 }); await p.waitForTimeout(80); };
  const jusqua = async n => { for (let i = 0; i < 80 && votesVus.length < n; i++) await new Promise(z => setTimeout(z, 100)); return votesVus.length >= n; };
  const attendre = (p, g) => p.waitForFunction(x => { const S = JSON.parse(localStorage.getItem('pm-stats') || '{}'); return Object.entries(S.d || {}).some(([k, f]) => /\|Capsule$/.test(k) && (f.vc || []).includes(x)); }, g, { timeout: 6000 }).then(() => true, () => false);

  // 1. Accueil : affiche vue, fenêtre ouverte, vote par la fenêtre.
  let p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto(base + '/?ouverture=non&noel=non&rappel=non'); await p.waitForSelector('.vk-une');
  await p.locator('.vk-une').scrollIntoViewIfNeeded(); await p.evaluate(() => window.dispatchEvent(new Event('scroll')));
  ok(await attendre(p, 'affiche'), 'accueil : affiche vue à l\'écran');
  await p.click('.vk-une'); await p.waitForSelector('.vk-fen .vk-go:not([disabled])'); await repos(p);
  ok(await attendre(p, 'fenetre'), 'accueil : fenêtre ouverte');
  ok(!/v-/.test(await vc(p)) && !votesVus.length, 'ouvrir la fenêtre ne compte aucun vote (' + await vc(p) + ')');
  await p.click('.vk-fen .vk-f[data-p="1"]'); await repos(p);
  ok(await attendre(p, 'tourne'), 'fenêtre : centrifugeuse manipulée');
  await p.waitForSelector('.vk-fen [data-a=voter]'); await p.click('.vk-fen [data-a=voter]'); await p.waitForSelector('.vk-fen .vk-c.mien', { state: 'attached' });
  ok(await attendre(p, 'v-fen') && votesVus.length === 1, 'vote dans la fenêtre : voie « fenêtre de l\'accueil »');
  ok(!/v-cen|v-bul|v-fic/.test(await vc(p)), 'aucune autre voie notée (' + await vc(p) + ')');
  await p.screenshot({ path: path.join(OUT, 'stats-vote-fenetre.png') });
  await p.keyboard.press('Escape'); await p.close();

  // 2. Palmarès : médaille par la centrifugeuse, bulletin détaillé déplié puis déposé, retrait.
  p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto(base + '/?ouverture=non&noel=non&rappel=non#vote'); await p.waitForSelector('#vkBloc .vk-nom h4'); await p.waitForSelector('.vk-go:not([disabled])'); await p.locator('#vkBloc').scrollIntoViewIfNeeded(); await p.waitForTimeout(2500);
  await p.click('#vkBloc .vk-p[data-k=I]'); await p.waitForTimeout(1500); if (!(await p.$('#vkBloc .vk-go:not([disabled])'))) { await p.click('#vkBloc .vk-f[data-p="1"]'); await p.waitForTimeout(1500); } /* le jeu de face peut être celui déjà choisi dans la fenêtre : pas de bouton de vote */ await p.waitForSelector('#vkBloc .vk-go:not([disabled])'); await p.click('#vkBloc .vk-go'); await p.click('#vkBloc .vk-op:last-child'); /* le bouton ouvre le choix : meilleur de sa catégorie en dernier */ await jusqua(2); await p.waitForTimeout(700);
  ok(await attendre(p, 'v-cen') && votesVus.length === 2, 'vote dans la page Palmarès : voie « centrifugeuse du palmarès »');
  await p.click('.vk-pl'); await p.waitForSelector('#vtForm:not([hidden])');
  ok(await attendre(p, 'detail'), 'bulletin détaillé déplié');
  ok(!/v-bul/.test(await vc(p)), 'déplier le bulletin ne compte pas un vote');
  await p.waitForTimeout(600); await p.click('#vtBtn'); await jusqua(3);
  ok(await attendre(p, 'v-bul') && votesVus.length === 3, 'bulletin déposé : voie « bulletin détaillé » (' + await vc(p) + ')');
  await p.click('.vk-pl'); await p.waitForTimeout(300);
  if (!(await p.$('[data-a=retirer]'))) await p.click('#vkBloc .vk-a [data-a=choisir]'); /* sur le meilleur d'une catégorie, « Retirer » est dans le choix */
  await p.locator('[data-a=retirer]').first().click(); await jusqua(4);
  ok(await attendre(p, 'retrait'), 'retrait relevé');
  await p.close();

  // 3. Catalogue : médaille donnée depuis une fiche.
  p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message));
  await p.goto(base + '/?ouverture=non&noel=non&rappel=non'); await p.waitForSelector('#list .vt-fb', { timeout: 9000 });
  const fb = p.locator('#list .vt-fb[aria-pressed="false"]').first(); /* une fiche sans médaille : toucher une fiche médaillée la retire, ce qui est un retrait */ await fb.scrollIntoViewIfNeeded(); await fb.click(); await p.waitForSelector('#list .vt-fp:not([hidden]) button');
  const n0 = votesVus.length; await p.waitForTimeout(500); await p.locator('#list .vt-fp:not([hidden]) button').first().click(); await p.waitForTimeout(700); if (votesVus.length === n0) await p.locator('#list .vt-fp:not([hidden]) button').first().click(); /* famille déjà médaillée : le premier toucher arme la confirmation */ await jusqua(n0 + 1);
  ok(votesVus.length === n0 + 1 && await attendre(p, 'v-fic'), 'médaille depuis une fiche : voie « fiche du catalogue » (' + await vc(p) + ')');

  // 4. Un refus du serveur n'est pas compté ; l'envoi au journal porte le champ vc ; sans joueur identifié, rien.
  const refus = await p.evaluate(async () => { const avant = JSON.parse(localStorage.getItem('pm-stats')); const r = await fetch('/api/votes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: 'faux', prenom: 'Alice', jeu: 'x', cats: { F: 'x' } }) }); await new Promise(z => setTimeout(z, 200)); return { s: r.status, pareil: JSON.stringify(avant.d) === JSON.stringify(JSON.parse(localStorage.getItem('pm-stats')).d) }; });
  ok(refus.s >= 400 && refus.pareil, 'vote refusé par le serveur (' + refus.s + ') : rien de noté');
  await p.waitForTimeout(3200);
  const J = journaux.filter(x => x.prenom === 'Capsule').flatMap(x => x.journal), dernier = J[J.length - 1] || {};
  ok(J.length && ['affiche', 'fenetre', 'tourne', 'detail', 'v-fen', 'v-cen', 'v-bul', 'v-fic', 'retrait', 'vu'].every(g => (dernier.vc || []).includes(g)), 'journal envoyé au serveur avec les dix gestes (' + (dernier.vc || []).join() + ')');
  await p.close();
  const a = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await a.addInitScript(() => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe' })));
  p = await a.newPage(); await p.goto(base + '/?ouverture=non&noel=non&rappel=non'); await p.waitForSelector('.vk-une'); await p.click('.vk-une'); await p.waitForSelector('.vk-fen'); await p.waitForTimeout(3200);
  const anon = await p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('pm-stats') || '{}').d || {}));
  ok(!/"vc":\["/.test(anon), 'sans joueur identifié : aucun geste de vote gardé');
  ok(!err.length, 'aucune erreur de page ' + err.join(' | '));
  await b.close(); srv.close();
  const n = res.filter(Boolean).length; console.log(n + ' / ' + res.length + ' contrôles'); process.exit(n === res.length ? 0 : 1);
})().catch(e => { console.log('ARRÊT', e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
