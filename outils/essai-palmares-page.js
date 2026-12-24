// Parcours de la page Palmarès regroupée : serveur de vote réel (magasin en mémoire), serveur des Pharmacogames simulé.
const path = require('path'), fs = require('fs'), http = require('http'), R = process.argv[2] || require('path').join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir();
const { post, mag, le, h } = require('./essai-palmares-serveur.js'); const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const pseudos = ["Pipette", "Dr Flacon", "Capsule", "Sirop", "Gélule", "Bécher", "Ampoule", "Mortier", "Pilulier", "Spatule", "Compte-gouttes", "Tamis", "Fiole", "Burette", "Cachet", "Onguent", "Élixir", "Potion"];
let mode = 'points', demandes = [], bonus = null;
function enigme(b) {
  let x = 5; const al = n => (x = (x * 73 + 19) % 1009) % n, zero = mode === 'avant';
  const L = pseudos.map((p, i) => ({ p, b: mode === 'groupe' ? undefined : i % 5, a: [al(30), al(18), al(30)], pq: zero ? 0 : al(9) * 4, pj: zero ? 0 : 6 + al(16) * 2, pe: zero ? 0 : i % 4 ? 3 : 0, rep: 2, cl: zero ? 0 : 1 })).map(o => ({ ...o, pts: o.pq + o.pj + o.pe })).sort((a, c) => c.pts - a.pts || a.p.localeCompare(c.p, 'fr'));
  if (bonus) { L.find(o => o.p === bonus).pts += 500; L.sort((a, c) => c.pts - a.pts || a.p.localeCompare(c.p, 'fr')); }
  L.forEach((o, i) => { o.rang = i && L[i - 1].pts === o.pts ? L[i - 1].rang : i + 1; });
  const T = mode === 'groupe' ? [] : [0, 1, 2, 3, 4].map(k => { const M = L.filter(o => o.b === k), m = c => Math.round(M.reduce((s, o) => s + o[c], 0) / M.length * 10) / 10; const moy = Math.round((m('pq') + m('pj')) * 10) / 10, enq = zero ? 0 : [3, 2, 3, 1, 2][k]; return { b: k, n: M.length, actifs: M.length, moy, mq: m('pq'), mj: m('pj'), enq, tot: Math.round((moy + enq) * 10) / 10, titre: ['Les Sans Bulle', 'Flux Laminaire', 'Les Scellés', 'Lot Conforme', 'Hotte Couture'][k], embleme: [2, 5, 9, 14, 20][k] }; }).sort((a, c) => c.tot - a.tot);
  T.forEach((t, i) => { t.rang = i + 1; });
  const moi = L.find(o => o.p === b.prenom);
  return { jour: 8, portes: Array.from({ length: 25 }, (_, i) => ({ n: i + 1, etat: !zero && i < 6 ? 'close' : i < 8 ? 'ouverte' : 'avenir' })), classement: L, brigades: T, prenom: moi ? moi.p : undefined, profil: moi ? { a: moi.a, b: moi.b } : undefined, groupe: mode === 'groupe' || undefined };
}
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let d = '';
  if (u === '/api/votes' || (u === '/api/enigme' && q.method === 'POST')) { q.on('data', c => d += c); q.on('end', () => { const b = d ? JSON.parse(d) : undefined; const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { s.writeHead(this.c, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); } };
    if (u === '/api/votes') return h({ method: q.method, body: b }, res); demandes.push(b); if (b.code !== 'equipe') return res.status(401).json({ error: 'code' }); res.status(200).json(enigme(b)); }); return; }
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end(); }
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  const G = JSON.parse(fs.readFileSync(path.join(R, 'index.html'), 'utf8').match(/^const G=(\[.*\]);?\s*$/m)[1]); const de = c => G.filter(g => g.c === c).map(g => g.n), all = G.map(g => g.n);
  const noms = ['Alice', 'Bruno', 'Chloé', 'David', 'Emma', 'Farid', 'Gaëlle', 'Hugo', 'Inès', 'Jules']; mag.set('participants.json', { d: JSON.stringify({ noms }), e: '"p"' }); le('2026-12-08T10:00:00+01:00');
  let x = 7; const al = n => (x = (x * 31 + 11) % 997) % n;
  for (const [i, p] of noms.slice(0, 9).entries()) { const cats = {}; for (const c of ['E', 'F', 'I', 'X']) if (al(5)) cats[c] = de(c)[al(3)]; cats.F = cats.F || de('F')[0]; const ks = Object.keys(cats); await post({ code: 'equipe', prenom: p, jeu: i === 8 ? '' : cats[ks[i % 2 ? 0 : ks.length - 1]], cats }); }
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch(), err = []; let n = 0;
  const t = (c, m) => { n++; if (!c) err.push(m); };
  for (const [nom, vp] of [['ordi', { width: 1280, height: 900 }], ['tel', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    // La cérémonie plein écran a son banc (essai-palmares-ceremonie.js) : ici, elle est masquée pour ne pas couvrir la page.
    await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.pl-cer.plein{display:none!important}html.pl-cer-on,html.pl-cer-on body{overflow:visible!important}'; document.head.appendChild(s); }));
    const p = await ctx.newPage(); p.on('pageerror', e => err.push(nom + ' ' + e.message));
    mode = 'points'; demandes = [];
    await p.goto(base + '/?ouverture=non#vote'); await p.waitForSelector('#vtGate:not([hidden])');
    t(!(await p.$('#plJ')) && !demandes.length, nom + ' : rien de nominatif ni demandé sans code');
    await p.waitForSelector('#vtHall:not([hidden]) #vtFormes li');
    const sans = await p.evaluate(() => document.querySelector('#vote').innerText);
    t(!noms.some(x => sans.includes(x)) && !(await p.$('#vtHall .vt-who')) && await p.isHidden('#vtForm') && /9 bulletins/i.test(sans), nom + ' : sans code, hall of fame des jeux sans prénom ni bulletin');
    t(await require('./essai-palmares-serveur.js').publicOk(), nom + ' : décompte public du serveur sans rien de nominatif');
    if (nom === 'ordi') await (await p.$('.vt-body')).screenshot({ path: path.join(OUT, 'pal-sans-code.png') });
    await p.fill('#vtCode', 'equipe'); await p.click('#vtGate button'); await p.waitForSelector('#plJ');
    t(await p.locator('#plB .pl-pod .vt-step').count() === 3 && await p.locator('#plJ .pl-pod .vt-step').count() === 3, nom + ' : deux podiums à trois marches');
    t(await p.locator('#plB .pl-list .pl-ln').count() === 5, nom + ' : cinq brigades');
    t(await p.locator('#plJ .pl-list .pl-ln').count() === 5, nom + ' : liste des joueurs repliée à cinq');
    t(await p.locator('.pl-tuile').count() === 6 && await p.locator('#plB .pl-tuile').count() === 3 && !(await p.locator('#plB .pl-tuile[data-e="e"]').count()) && !(await p.locator('#plJ .pl-tuile[data-e="e"]').count()) && !/enquête/i.test(await p.locator('#plJ .pl-leg').textContent()) && /Réflexion/.test(await p.locator('#plJ .pl-tuile[data-e="q"]').textContent()), nom + ' : six tuiles, trois pour les brigades, trois pour les joueurs, sans tuile d\'enquête ; « Réflexion »');
    const ordre = await p.evaluate(() => { const y = s => document.querySelector(s).getBoundingClientRect(); return [y('#plB'), y('#plJ'), y('#plG')].map(r => [Math.round(r.top), Math.round(r.left)]); });
    t(nom === 'ordi' ? ordre[0][0] === ordre[1][0] && ordre[0][1] < ordre[1][1] && ordre[2][0] > ordre[1][0] : ordre[0][0] < ordre[1][0] && ordre[1][0] < ordre[2][0], nom + ' : ordre brigades, joueurs, jeux ' + JSON.stringify(ordre));
    await (await p.$('#vote')).screenshot({ path: path.join(OUT, 'pal-' + nom + '.png') });
    // Relecture discrète : au retour sur l'onglet et à la fermeture du détail par famille, la page suit le classement du serveur.
    {
      const tete = () => p.evaluate(() => document.querySelector('#plJ .pl-list .pl-ln p b').textContent.trim()), revenir = () => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      const plusTard = () => p.evaluate(() => { const d = Date.now; Date.now = () => d() + 20000; });
      await p.evaluate(() => document.documentElement.classList.remove('pl-cer-on'));
      const t0 = await tete(), n0 = demandes.length; await p.evaluate(() => { document.querySelector('#plJ').dataset.temoin = '1'; });
      await revenir(); await p.waitForTimeout(300);
      t(demandes.length === n0, nom + ' : pas de relecture dans les 15 s qui suivent une lecture complète');
      await plusTard(); await revenir(); await p.waitForTimeout(400);
      t(demandes.length > n0 && await p.getAttribute('#plJ', 'data-temoin') === '1' && await tete() === t0, nom + ' : retour sur l\'onglet, classement inchangé : relu, page non réécrite');
      const n1 = demandes.length; await revenir(); await p.waitForTimeout(300);
      t(demandes.length === n1, nom + ' : pas de seconde lecture dans les 15 s');
      bonus = 'Tamis'; await plusTard(); await revenir(); await p.waitForFunction(() => document.querySelector('#plJ .pl-list .pl-ln p b').textContent.trim() === 'Tamis', null, { timeout: 4000 }).catch(() => {});
      t(await tete() === 'Tamis' && !(await p.getAttribute('#plJ', 'data-temoin')), nom + ' : retour sur l\'onglet, classement changé : page mise à jour (' + await tete() + ')');
      bonus = 'Fiole'; await plusTard(); await p.evaluate(() => document.documentElement.classList.add('pf-on')); await revenir(); await p.waitForTimeout(300);
      t(await tete() === 'Tamis', nom + ' : rien pendant que le détail par famille est ouvert');
      await p.evaluate(() => document.documentElement.classList.remove('pf-on')); await p.waitForFunction(() => document.querySelector('#plJ .pl-list .pl-ln p b').textContent.trim() === 'Fiole', null, { timeout: 4000 }).catch(() => {});
      t(await tete() === 'Fiole', nom + ' : fermeture du détail par famille : classement relu (' + await tete() + ')');
      await p.evaluate(() => document.documentElement.classList.add('pl-cer-on')); bonus = 'Tamis'; await plusTard(); await revenir(); await p.waitForTimeout(300);
      t(await tete() === 'Fiole', nom + ' : rien pendant une cérémonie');
      await p.evaluate(() => document.documentElement.classList.remove('pl-cer-on')); bonus = null; await p.click('#vtRefresh'); await p.waitForFunction(x => document.querySelector('#plJ .pl-list .pl-ln p b').textContent.trim() === x, t0);
    }
    if (nom === 'ordi') {
      await p.click('#plJ .pl-tuile[data-e="q"]');
      const tete = await p.textContent('#plJ .pl-list .pl-ln p b'), ref = enigme({}).classement.slice().sort((a, c) => c.pq - a.pq)[0];
      t((await p.textContent('#plJ .pl-list .pl-ln p span')).trim() === ref.pq + ' pts', 'tuile Questions : la liste est reclassée (' + tete + ')');
      t(await p.getAttribute('#plJ .pl-tuile[data-e="q"]', 'aria-pressed') === 'true', 'tuile pressée');
      await p.click('#plJ [data-tout]'); t(await p.locator('#plJ .pl-list .pl-ln').count() === 18, 'liste dépliée : 18 joueurs');
      const mb = p.locator('#plB .pl-mb').first(); await mb.locator('summary').click();
      const rg = await mb.locator('li i').allTextContents(), nrg = rg.map(x => parseInt(x.replace('Rang ', ''), 10));
      t(rg.length >= 3 && nrg.every((v, i) => !i || v >= nrg[i - 1]) && /pts/.test(await mb.locator('li').first().textContent()), 'brigade dépliée : ses membres avec rang individuel croissant et points (' + nrg.join(', ') + ')');
      t(await p.locator('#plB .pl-mb').count() === 5 && (await p.locator('#plB .pl-mb li').count()) === 18, 'cinq brigades dépliables, 18 membres en tout');
      await (await p.$('#plB')).screenshot({ path: path.join(OUT, 'pal-membres.png') });
      await p.click('#plB .pl-tuile[data-e="j"]'); t(await p.locator('#plB .pl-mb[open]').count() === 1, 'brigade restée dépliée après un reclassement');
      await p.click('#plB .pl-tuile[data-e="gen"]');
      await p.click('.pl-nav a[data-vers="plG"]'); t(await p.evaluate(() => location.hash) === '#vote', "la navigation garde l'adresse #vote");
      mode = 'avant'; await p.click('#vtRefresh'); await p.waitForFunction(() => document.querySelector('#plJ .pl-d'));
      t(!(await p.$('.pl-pod')) && !(await p.$('.pl-tuile')) && /premiers points/.test(await p.textContent('#plJ .pl-d')), 'avant la première clôture : ni podium ni tuile');
      t(await p.locator('#plB .pl-list .pl-ln').count() === 5 && !(await p.$('#plB .pl-list .vt-med')), 'avant la première clôture : brigades sans rang');
      t(await p.locator('#plJ .pl-dep li').count() === 18 && !/pts/.test(await p.textContent('#plB')) && !/pts/.test(await p.textContent('#plJ')) && !(await p.$('.pl-rk')), 'avant la première clôture : 18 joueurs sur la ligne de départ, ni point ni rang');
      await (await p.$('#vtPal')).screenshot({ path: path.join(OUT, 'pal-avant.png') });
      await p.locator('#plB .pl-mb summary').nth(1).click(); t(!(await p.$('#plB .pl-mb li i')) && !/pts/.test(await p.textContent('#plB')), 'avant la première clôture : membres listés sans rang ni point');
      const vp0 = p.viewportSize(); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
      t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'avant la première clôture : pas de défilement horizontal sur téléphone');
      await (await p.$('#vtPal')).screenshot({ path: path.join(OUT, 'pal-avant-tel.png') }); await p.setViewportSize(vp0);
      mode = 'groupe'; await p.click('#vtRefresh'); await p.waitForFunction(() => !document.querySelector('#plB') && document.querySelector('#plJ .pl-pod'));
      t(!(await p.$('.pl-nav a[data-vers="plB"]')) && !(await p.$('#plJ .pl-emb')), 'groupe restreint : ni brigade ni emblème');
      // Groupe restreint (24 décembre) : l'enquête rangée dans la réflexion, comme pour les brigades.
      await p.waitForSelector('#plJ .pl-stats .pl-tuile');
      t(await p.$$eval('#plJ .pl-stats:not(.pl-sous) .pl-tuile', B => B.map(b => b.dataset.e).join()) === 'gen,q,j', 'groupe restreint : trois tuiles, sans tuile « Enquête »');
      await p.click('#plJ .pl-tuile[data-e="q"]'); await p.waitForSelector('#plJ .pl-sous .pl-tuile[data-e="e"]');
      t(/Enquête/.test(await p.textContent('#plJ .pl-sous')), 'groupe restreint : « Réflexion » se déplie jusqu\'à « Enquête »');
      t(await p.evaluate(() => { const l = document.querySelector('#plJ .pl-ln span'); return /\d/.test(l ? l.textContent : ''); }), 'groupe restreint : liste reclassée par la réflexion');
      await p.click('#plJ .pl-sous .pl-tuile[data-e="e"]'); await p.waitForSelector('#plJ .pl-sous .pl-tuile[data-e="e"][aria-pressed="true"]');
      t(Boolean(await p.$('#plJ .pl-sous')), 'groupe restreint : la rangée reste dépliée sur « Enquête »');
      await p.click('#plJ .pl-tuile[data-e="gen"]'); await p.waitForFunction(() => !document.querySelector('#plJ .pl-sous'));
      await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200); await p.click('#plJ .pl-tuile[data-e="q"]'); await p.waitForSelector('#plJ .pl-sous');
      t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'groupe restreint : pas de défilement horizontal sur téléphone');
      await (await p.$('#plJ')).screenshot({ path: path.join(OUT, 'pal-groupe-tel.png') }); await p.setViewportSize(vp0);
      t(demandes.every(d => Object.keys(d).every(k => k === 'code' || k === 'prenom' || k === 'detail')), 'lectures seules vers le serveur des Pharmacogames');
    }
    await ctx.close();
  }
  await b.close(); srv.close(); console.log((n - err.filter(e => !/ /.test(e) || true).length) + ' / ' + n + ' contrôles' + (err.length ? '\nECHECS : ' + err.join('\n') : ''));
})();
