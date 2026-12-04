// Évolution depuis la veille dans la page Palmarès (session Palmarès) : pastilles en relief (montée, descente, stable,
// nouveau) sur les joueurs, les brigades et les jeux de la Hype. Serveur de vote réel (magasin en mémoire, deux journées
// simulées), serveur des Pharmacogames simulé (champ `av` du classement et des brigades). Codes et noms factices.
// node outils/essai-palmares-evolution.js [racine] [captures]
const path = require('path'), fs = require('fs'), http = require('http'), R = process.argv[2] || path.join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir();
const { post, mag, le, h } = require(path.join(R, 'outils/essai-palmares-serveur.js')); const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const pseudos = ['Pipette', 'Dr Flacon', 'Capsule', 'Sirop', 'Gélule', 'Bécher', 'Ampoule', 'Mortier', 'Pilulier', 'Spatule'];
let suivi = true;
function enigme(b) {
  // Points fixes ; rang d'hier : Pipette monte de 2, Dr Flacon descend de 1, Capsule stable, Sirop nouveau, etc.
  const L = pseudos.map((p, i) => ({ p, b: i % 5, a: [i * 3 % 30, i % 18, i * 7 % 30], pq: 40 - i * 3, pj: 30 - i * 2, pe: 0, rep: 3, cl: 2 })).map(o => ({ ...o, pts: o.pq + o.pj }));
  L.forEach((o, i) => { o.rang = i + 1; });
  const AV = [3, 1, 3 - 0, undefined, 4, 7, 6, 8, 10, 9]; AV[2] = 3;
  if (suivi) L.forEach((o, i) => { if (AV[i] !== undefined) o.av = AV[i]; });
  const T = [0, 1, 2, 3, 4].map(k => { const M = L.filter(o => o.b === k), moy = Math.round(M.reduce((s, o) => s + o.pts, 0) / M.length * 10) / 10; return { b: k, n: M.length, actifs: M.length, moy, mq: moy / 2, mj: moy / 2, enq: 0, tot: moy, titre: ['Les Sans Bulle', 'Flux Laminaire', 'Les Scellés', 'Lot Conforme', 'Hotte Couture'][k], embleme: [2, 5, 9, 14, 20][k] }; }).sort((a, c) => c.tot - a.tot);
  T.forEach((t, i) => { t.rang = i + 1; if (suivi) t.av = [2, 1, 3, 5, 4][i]; });
  const moi = L.find(o => o.p === b.prenom);
  return { jour: 9, portes: Array.from({ length: 25 }, (_, i) => ({ n: i + 1, etat: i < 3 ? 'close' : i < 9 ? 'ouverte' : 'avenir' })), classement: L, brigades: T, prenom: moi ? moi.p : undefined, profil: moi ? { a: moi.a, b: moi.b } : undefined };
}
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let d = '';
  if (u === '/api/votes' || (u === '/api/enigme' && q.method === 'POST')) { q.on('data', c => d += c); q.on('end', () => { const b = d ? JSON.parse(d) : undefined; const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { s.writeHead(this.c, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); } };
    if (u === '/api/votes') return h({ method: q.method, body: b }, res); if (b.code !== 'equipe') return res.status(401).json({ error: 'code' }); res.status(200).json(enigme(b)); }); return; }
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end(); }
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  const G = JSON.parse(fs.readFileSync(path.join(R, 'index.html'), 'utf8').match(/^const G=(\[.*\]);?\s*$/m)[1]), de = c => G.filter(g => g.c === c).map(g => g.n);
  const E = de('E'), F = de('F');
  const noms = ['Alice', 'Bruno', 'Chloé', 'David', 'Emma', 'Farid', 'Gaëlle']; mag.set('participants.json', { d: JSON.stringify({ noms }), e: '"p"' });
  // Veille (8 décembre) : Hype E0 3 voix, E1 2 voix, F0 1 voix. Jour (9 décembre) : un bulletin passe de E0 à E1, un
  // nouveau bulletin pour F1 : E1 monte au 1er rang, E0 descend au 2e, F0 reste 3e, F1 est nouveau (3e ex aequo).
  le('2026-12-08T10:00:00+01:00');
  for (const [p, g] of [['Alice', E[0]], ['Bruno', E[0]], ['Chloé', E[0]], ['David', E[1]], ['Emma', E[1]], ['Farid', F[0]]]) await post({ code: 'equipe', prenom: p, jeu: g, cats: { [g === F[0] ? 'F' : 'E']: g } });
  le('2026-12-09T10:00:00+01:00');
  for (const p of ['Alice']) await post({ code: 'equipe', prenom: p, jeu: E[1], cats: { E: E[1] }, remplacer: true });
  await post({ code: 'equipe', prenom: 'Gaëlle', jeu: F[1], cats: { F: F[1] } });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch(), err = []; let n = 0;
  const t = (c, m) => { n++; if (!c) err.push(m); };
  for (const [nom, vp] of [['ordi', { width: 1280, height: 900 }], ['tel', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, reducedMotion: 'reduce' });
    // La cérémonie plein écran a son banc (essai-palmares-ceremonie.js) : ici, elle est masquée pour ne pas couvrir la page.
    await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.pl-cer.plein{display:none!important}html.pl-cer-on,html.pl-cer-on body{overflow:visible!important}'; document.head.appendChild(s); }));
    const p = await ctx.newPage(); p.on('pageerror', e => err.push(nom + ' ' + e.message));
    suivi = true;
    await p.goto(base + '/?ouverture=non#vote'); await p.waitForSelector('#vtFormes li'); await p.waitForTimeout(300);
    const evoJeu = g => p.evaluate(g => { const r = [...document.querySelectorAll('#vtList .vt-row')].find(x => x.dataset.g === g); const e = r && r.querySelector('.vt-evo'); return e ? e.className.replace('vt-evo ', '') + (e.querySelector('b') ? e.querySelector('b').textContent : '') : ''; }, g);
    t(await evoJeu(E[1]) === 'up1' && await evoJeu(E[0]) === 'down1' && await evoJeu(F[0]) === 'eq' && await evoJeu(F[1]) === 'neuf', nom + ' : sans code, jeux : montée, descente, stable, nouveau (' + [await evoJeu(E[1]), await evoJeu(E[0]), await evoJeu(F[0]), await evoJeu(F[1])] + ')');
    t(await p.locator('#vtFormes .vt-mrk .vt-evo').count() >= 2, nom + ' : pastilles dans la légende des catégories');
    await p.fill('#vtCode', 'equipe'); await p.click('#vtGate button'); await p.waitForSelector('#plJ .pl-list');
    const ligne = i => p.evaluate(i => { const e = document.querySelectorAll('#plJ .pl-list .pl-ln')[i].querySelector('.vt-evo'); return e ? e.className.replace('vt-evo ', '') + (e.querySelector('b') ? e.querySelector('b').textContent : '') : ''; }, i);
    t([await ligne(0), await ligne(1), await ligne(2), await ligne(3)].join() === 'up2,down1,eq,neuf', nom + ' : joueurs : ' + [await ligne(0), await ligne(1), await ligne(2), await ligne(3)]);
    t(await p.locator('#plJ .pl-pod .vt-evo').count() === 3 && await p.locator('#plB .pl-pod .vt-evo').count() === 3, nom + ' : pastilles sur les deux podiums');
    t(await p.locator('#plB .pl-list .pl-ln .vt-evo').count() >= 5, nom + ' : pastilles sur les brigades');
    t(await p.locator('#vtList .vt-evo').count() >= 3, nom + ' : pastilles sur les jeux avec code');
    const tx = await p.evaluate(() => [...document.querySelectorAll('.vt-evo')].every(e => e.title && e.querySelector('.sr') && e.querySelector('.sr').textContent === e.title));
    t(tx, nom + ' : chaque pastille dit son évolution en clair (titre et texte pour lecteur d\'écran)');
    if (nom === 'ordi') {
      await p.click('#plJ .pl-tuile[data-e="q"]'); t(!(await p.$('#plJ .pl-list .vt-evo')), 'tuile Questions : pas de pastille sur un classement par épreuve');
      await p.click('#plJ .pl-tuile[data-e="gen"]');
    }
    await (await p.$('#plJ')).screenshot({ path: path.join(OUT, 'evo-joueurs-' + nom + '.png') });
    await (await p.$('#plB')).screenshot({ path: path.join(OUT, 'evo-brigades-' + nom + '.png') });
    await (await p.$('#vtHall')).screenshot({ path: path.join(OUT, 'evo-jeux-' + nom + '.png') });
    if (nom === 'ordi') {
      await p.evaluate(() => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Pipette' })));
      await p.reload(); await p.waitForSelector('#plJ .pl-moi');
      const fi = await p.textContent('#plJ .pl-moi .pl-evo').catch(() => '');
      t(/Vous montez de 2 places depuis hier/.test(fi) && await p.locator('#plJ .pl-moi .vt-evo.up').count() === 1, 'fiche du joueur : « ' + fi + ' »');
      await (await p.$('#plJ .pl-moi')).screenshot({ path: path.join(OUT, 'evo-fiche.png') });
    } else {
      // Téléphone : la ligne de sa brigade (« la vôtre ») et les membres dépliés gardent des noms lisibles, la pastille ne couvre pas les points.
      await p.evaluate(() => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Pipette' })));
      await p.reload(); await p.waitForSelector('#plB .pl-ln.me');
      for (const w of [390, 360]) {
        await p.setViewportSize({ width: w, height: 844 }); await p.evaluate(() => document.querySelectorAll('#plB details.pl-mb').forEach(d => { d.open = true; })); await p.waitForTimeout(200);
        const mise = await p.evaluate(() => {
          const lignes = el => { const T = new Set(), w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const r = document.createRange(); r.selectNodeContents(n); [...r.getClientRects()].forEach(x => T.add(Math.round(x.top))); } return T.size; }; // lignes du seul texte (un nom peut être un bouton)
          const casses = [...document.querySelectorAll('#plB .pl-ln p > b, #plB .pl-mb li > b, #plJ .pl-ln p > b')].filter(b => lignes(b) > b.textContent.trim().split(/\s+/).length).map(b => b.textContent);
          const touche = (a, c) => a.right > c.left + 1 && c.right > a.left + 1 && a.bottom > c.top + 1 && c.bottom > a.top + 1;
          const couverts = [...document.querySelectorAll('#plB .pl-mb li')].filter(li => { const e = li.querySelector(':scope > .vt-evo'), s = li.querySelector(':scope > span:not(.vt-evo)'); return e && s && touche(e.getBoundingClientRect(), s.getBoundingClientRect()); }).length;
          return { casses, couverts, moi: !!document.querySelector('#plB .pl-ln.me em'), membres: document.querySelectorAll('#plB .pl-mb li .vt-evo').length };
        });
        t(mise.moi && mise.membres >= 2 && !mise.casses.length && !mise.couverts, 'tel ' + w + ' px : noms lisibles dans « la vôtre » et les membres, pastille à côté des points (' + JSON.stringify(mise) + ')');
      }
      await (await p.$('#plB .pl-ln.me')).screenshot({ path: path.join(OUT, 'evo-membres-tel.png') });
      await p.setViewportSize(vp);
    }
    suivi = false; await p.click('#vtRefresh'); await p.waitForTimeout(600);
    t(!(await p.$('#plJ .vt-evo')) && !(await p.$('#plB .vt-evo')), nom + ' : sans rang de la veille, aucune pastille sur les joueurs ni les brigades');
    t(await p.evaluate(() => !document.documentElement.scrollWidth || document.documentElement.scrollWidth <= innerWidth), nom + ' : pas de défilement horizontal');
    await ctx.close();
  }
  await b.close(); srv.close(); console.log((n - err.length) + ' / ' + n + ' contrôles' + (err.length ? '\nECHECS : ' + err.join('\n') : ''));
})();
