const http = require('http'), fs = require('fs'), path = require('path'), R = process.argv[2] || require('path').join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir();
const { post, mag, le, h } = require('./essai-palmares-serveur.js');
const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.css': 'text/css' };
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/api/votes') { let d = ''; q.on('data', c => d += c); q.on('end', () => { const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { s.writeHead(this.c, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); } }; h({ method: q.method, body: d ? JSON.parse(d) : undefined }, res); }); return; }
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end(); }
  const f = path.join(R, u === '/' ? 'index.html' : u);
  if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
(async () => {
  const G = JSON.parse(fs.readFileSync(path.join(R, 'index.html'), 'utf8').match(/^const G=(\[.*\]);?\s*$/m)[1]);
  const de = c => G.filter(g => g.c === c).map(g => g.n);
  const noms = ['Alice', 'Bruno', 'Chloé', 'David', 'Emma', 'Farid', 'Gaëlle', 'Hugo', 'Inès', 'Jules', 'Karim', 'Léa'];
  mag.set('participants.json', { d: JSON.stringify({ noms }), e: '"p"' });
  le('2026-12-08T10:00:00+01:00');
  const all = G.map(g => g.n); let x = 7; const al = n => (x = (x * 31 + 11) % 997) % n;
  for (const [i, p] of noms.slice(0, 10).entries()) { const cats = {}; for (const c of ['E', 'F', 'I', 'X']) if (al(5)) cats[c] = de(c)[al(3)]; cats.F = cats.F || de('F')[0]; const ks = Object.keys(cats); await post({ code: 'equipe', prenom: p, jeu: i === 8 ? '' : cats[ks[i % 2 ? 0 : ks.length - 1]], cats }); }
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch(); const err = [];
  for (const [nom, vp, dsf] of [['ordi', { width: 1280, height: 900 }, 2], ['tel', { width: 390, height: 844 }, 2]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: dsf, reducedMotion: 'reduce' }); const p = await ctx.newPage();
    p.on('pageerror', e => err.push(nom + ' ' + e.message));
    await p.goto(base + '/?ouverture=non&centrifugeuse=non#vote'); await p.waitForSelector('#vtGate:not([hidden])');
    await p.fill('#vtCode', 'equipe'); await p.click('#vtGate button'); await p.waitForSelector('#vtForm:not([hidden])');
    if (nom === 'ordi') {
      // Parcours : bulletin de Karim, quatre médailles et la plus grande Hype, puis corrections.
      await p.selectOption('#vtNom', 'Karim');
      if (!(await p.isDisabled('input[data-h="E"]'))) err.push('case Hype active sans médaille');
      for (const c of ['E', 'F', 'I', 'X']) await p.selectOption('#vtC' + c, de(c)[0]);
      await p.check('input[data-h="F"]'); await p.check('input[data-h="E"]');
      if (await p.isChecked('input[data-h="F"]')) err.push('deux plus grandes Hype cochées');
      await p.click('#vtBtn'); await p.waitForFunction(() => /Bulletin enregistré : 4 médailles et votre plus grande Hype/.test(document.querySelector('#vtMsg').textContent));
      let st = JSON.parse(mag.get('votes.json').d).karim; if (st.g !== de('E')[0] || st.c.X !== de('X')[0]) err.push('bulletin stocké ' + JSON.stringify(st));
      await p.selectOption('#vtCX', ''); await p.click('#vtBtn'); await p.waitForFunction(() => /déjà déposé/.test(document.querySelector('#vtMsg').textContent));
      await p.click('#vtBtn'); await p.waitForFunction(() => /Bulletin remplacé : 3 médailles et votre plus grande Hype/.test(document.querySelector('#vtMsg').textContent));
      await p.selectOption('#vtCE', de('E')[1]);
      if (await p.isChecked('input[data-h="E"]')) err.push('la plus grande Hype ne tombe pas quand la médaille change');
      await p.mouse.move(2, 2); // la souris restée au bord du bouton le fait osciller d'un pixel au survol (podium désormais toujours montré : la page a changé de hauteur)
      await p.click('#vtBtn'); await p.click('#vtBtn'); await p.waitForFunction(() => /Bulletin remplacé : 3 médailles\./.test(document.querySelector('#vtMsg').textContent));
      st = JSON.parse(mag.get('votes.json').d).karim; if (st.g || st.c.X || st.c.E !== de('E')[1]) err.push('bulletin stocké après chute ' + JSON.stringify(st));
      await p.check('input[data-h="I"]'); await p.click('#vtBtn'); await p.click('#vtBtn'); await p.waitForFunction(() => /plus grande Hype\. Merci/.test(document.querySelector('#vtMsg').textContent));
      await p.reload(); await p.waitForSelector('#vtMine:not([hidden])');
      const pre = await p.evaluate(() => [...document.querySelectorAll('#vtForm select')].map(e => e.value).join('|')); console.log('prérempli :', pre);
      console.log('mine :', await p.textContent('#vtMine')); console.log('fin :', await p.textContent('#vtFin')); console.log('sum :', await p.textContent('#vtSum'));
    }
    await p.evaluate(() => document.querySelectorAll('.vt-formes details').forEach((d, i) => { d.open = i === 1; }));
    await (await p.$('#vote')).screenshot({ path: path.join(OUT, 'vote-' + nom + '.png') });
    if (nom === 'ordi') { le('2027-01-05T09:00:00+01:00'); await p.reload(); await p.waitForSelector('#vtClos:not([hidden])'); if (await p.isVisible('#vtForm')) err.push('formulaire visible après clôture'); console.log('clos :', await p.textContent('#vtClosT')); await (await p.$('.vt-body')).screenshot({ path: path.join(OUT, 'vote-clos.png') }); le('2026-12-08T10:00:00+01:00'); }
    await ctx.close();
  }
  await b.close(); srv.close(); console.log(err.length ? 'ERREURS ' + err.join(' ; ') : 'page : sans erreur');
})();
