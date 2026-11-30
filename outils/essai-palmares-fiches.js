// Parcours de la page Palmarès regroupée : serveur de vote réel (magasin en mémoire), serveur des Pharmacogames simulé.
const path = require('path'), fs = require('fs'), http = require('http'), R = process.argv[2] || require('path').join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir();
const { post, mag, le, h } = require('./essai-palmares-serveur.js'); const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const pseudos = ["Pipette", "Dr Flacon", "Capsule", "Sirop", "Gélule", "Bécher", "Ampoule", "Mortier", "Pilulier", "Spatule", "Compte-gouttes", "Tamis", "Fiole", "Burette", "Cachet", "Onguent", "Élixir", "Potion"];
let mode = 'points', demandes = [];
function enigme(b) {
  let x = 5; const al = n => (x = (x * 73 + 19) % 1009) % n, zero = mode === 'avant';
  const L = pseudos.map((p, i) => ({ p, b: mode === 'groupe' ? undefined : i % 5, a: [al(30), al(18), al(30)], pq: zero ? 0 : al(9) * 4, pj: zero ? 0 : 6 + al(16) * 2, pe: zero ? 0 : i % 4 ? 3 : 0, rep: 2, cl: zero ? 0 : 1 })).map(o => ({ ...o, pts: o.pq + o.pj + o.pe })).sort((a, c) => c.pts - a.pts || a.p.localeCompare(c.p, 'fr'));
  L.forEach((o, i) => { o.rang = i && L[i - 1].pts === o.pts ? L[i - 1].rang : i + 1; });
  const T = mode === 'groupe' ? [] : [0, 1, 2, 3, 4].map(k => { const M = L.filter(o => o.b === k), m = c => Math.round(M.reduce((s, o) => s + o[c], 0) / M.length * 10) / 10; const moy = Math.round((m('pq') + m('pj')) * 10) / 10, enq = zero ? 0 : [3, 2, 3, 1, 2][k]; return { b: k, n: M.length, actifs: M.length, moy, mq: m('pq'), mj: m('pj'), enq, tot: Math.round((moy + enq) * 10) / 10, titre: ['Les Sans Bulle', 'Flux Laminaire', 'Les Scellés', 'Lot Conforme', 'Hotte Couture'][k], embleme: [2, 5, 9, 14, 20][k] }; }).sort((a, c) => c.tot - a.tot);
  T.forEach((t, i) => { t.rang = i + 1; });
  const moi = L.find(o => o.p === b.prenom);
  return { nom: b.prenom === 'Capsule' ? 'Jules' : undefined, jour: 8, portes: Array.from({ length: 25 }, (_, i) => ({ n: i + 1, etat: !zero && i < 6 ? 'close' : i < 8 ? 'ouverte' : 'avenir' })), classement: L, brigades: T, prenom: moi ? moi.p : undefined, profil: moi ? { a: moi.a, b: moi.b } : undefined, groupe: mode === 'groupe' || undefined };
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
  const V = () => JSON.parse(mag.get('votes.json').d);
  for (const [nom, vp] of [['ordi', { width: 1280, height: 900 }], ['tel', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, reducedMotion: 'reduce' }), p = await ctx.newPage(); p.on('pageerror', e => err.push(nom + ' ' + e.message));
    mode = 'points'; le('2026-12-08T10:00:00+01:00'); mag.set('enigme.json', { d: JSON.stringify({ capsule: { p: 'Capsule', l: 'Jules' } }), e: '"e"' });
    await p.goto(base + '/?ouverture=non'); await p.waitForSelector('#list .card'); await p.waitForTimeout(600);
    t(!(await p.$('.vt-fb')), nom + ' : sans joueur identifié, aucune pastille');
    await p.evaluate(() => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Capsule' })));
    le('2026-11-29T10:00:00+01:00'); await p.reload(); await p.waitForSelector('#list .card'); await p.waitForTimeout(600);
    t(!(await p.$('.vt-fb')), nom + " : avant l'ouverture, aucune pastille");
    le('2026-12-08T10:00:00+01:00'); await p.reload(); await p.waitForSelector('.vt-fb');
    const nb = await p.locator('#list .card').count(); t(nb > 0 && await p.locator('.vt-fb').count() === nb, nom + ' : une pastille par fiche (' + nb + ')');
    delete (await (async () => { const v = V(); delete v.jules; mag.set('votes.json', { d: JSON.stringify(v), e: '"z' + Math.random() + '"' }); return {}; })()).x; await p.reload(); await p.waitForSelector('.vt-fb');
    const c1 = p.locator('#list .card').nth(0), c2 = p.locator('#list .card').nth(1), n1 = await c1.locator('.vt-fb').getAttribute('data-n'), n2 = await c2.locator('.vt-fb').getAttribute('data-n'), cat = G.find(g => g.n === n1).c;
    const cat2 = G.find(g => g.n === n2).c; if (cat2 !== cat) err.push('banc : les deux premières fiches ne sont pas de la même catégorie');
    const mini0 = await p.evaluate(() => document.body.classList.contains('mini')); if (nom === 'tel') t(mini0, 'tel : vue réduite par défaut');
    await c1.locator('.vt-fb').click(); t(await c1.locator('.vt-fp button').count() === 1 && await c1.locator('.vt-fp button[data-k="m"]').count() === 1, nom + ' : fiche non médaillée, un seul bouton (la médaille)');
    await c1.locator('.vt-fp button[data-k="m"]').click(); await p.waitForFunction(() => /Médaille décernée/.test(document.querySelector('.vt-fp p').textContent));
    t(V().jules && V().jules.c[cat] === n1 && !V().jules.g && V().jules.p === 'Jules', nom + ' : médaille de catégorie enregistrée au nom de la liste, sans plus grande Hype');
    t(await c1.locator('.vt-fb').getAttribute('aria-pressed') === 'true' && await c1.locator('.vt-fp button[data-k="g"]').count() === 1, nom + ' : pastille pleine, « Ma plus grande Hype » proposée sur la fiche médaillée');
    if (nom === 'ordi') await c1.screenshot({ path: path.join(OUT, 'fiche-choix.png') });
    t(await p.evaluate(() => document.body.classList.contains('mini')) === mini0, nom + ' : pastille et panneau ne changent pas de vue');
    if (nom === 'tel') await p.screenshot({ path: path.join(OUT, 'fiche-tel-mini.png') });
    await c1.locator('.vt-fp button[data-k="g"]').click(); await p.waitForFunction(() => /Plus grande Hype enregistrée/.test(document.querySelector('.vt-fp p').textContent));
    t(V().jules.g === n1 && V().jules.c[cat] === n1 && await c1.locator('.vt-fb.hype').count() === 1, nom + ' : plus grande Hype désignée parmi ses médaillés');
    await c2.locator('.vt-fb').click(); t(await c2.locator('.vt-fp button').count() === 1, nom + ' : autre fiche de la catégorie, la plus grande Hype ne se propose pas');
    await c2.locator('.vt-fp button[data-k="m"]').click();
    t(V().jules.c[cat] === n1 && /confirmer : remplace/.test(await c2.locator('.vt-fp button[data-k="m"]').textContent()), nom + ' : déplacement demandé, rien envoyé au premier toucher');
    if (nom === 'ordi') await c2.screenshot({ path: path.join(OUT, 'fiche-remplace.png') });
    await c2.locator('.vt-fp button[data-k="m"]').click(); await p.waitForFunction(() => /Médaille décernée/.test(document.querySelectorAll('.vt-fp')[1].textContent));
    t(V().jules.c[cat] === n2 && !V().jules.g && await p.locator('.vt-fb[aria-pressed="true"]').count() === 1 && !(await p.$('.vt-fb.hype')), nom + ' : une seule médaille par catégorie, la plus grande Hype est tombée');
    await c2.locator('.vt-fp button[data-k="m"]').click(); await p.waitForFunction(() => /Médaille retirée/.test(document.querySelectorAll('.vt-fp')[1].textContent));
    t(!V().jules, nom + ' : dernière médaille retirée, bulletin retiré');
    await p.locator('#presets .chip').first().click(); await p.waitForTimeout(300);
    const nb2 = await p.locator('#list .card').count(); t(nb2 > 0 && await p.locator('.vt-fb').count() === nb2, nom + ' : pastilles reposées après un filtre (' + nb2 + ')');
    le('2026-12-24T10:00:00+01:00'); await p.reload(); await p.waitForSelector('#list .card'); await p.waitForTimeout(600);
    t(!(await p.$('.vt-fb')), nom + ' : après la clôture, aucune pastille');
    await ctx.close();
  }
  await b.close(); srv.close(); console.log((n - err.filter(e => !/ /.test(e) || true).length) + ' / ' + n + ' contrôles' + (err.length ? '\nECHECS : ' + err.join('\n') : ''));
})();
