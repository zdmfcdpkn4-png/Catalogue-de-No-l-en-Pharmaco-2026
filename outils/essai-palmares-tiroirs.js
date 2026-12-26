// Tiroirs du palmarès (proposition A retenue par le pharmacien, 4 décembre) : serveur de vote réel (magasin en mémoire),
// serveur des Pharmacogames simulé. Contrôles : pas de tiroir avant la première clôture ; un toucher sur la ligne (ou Entrée sur
// le nom) ouvre et ferme ; contenu juste (rangs par épreuve, écarts, portes jouées, évolution ; parts des membres, membres
// actifs, meilleur apport) ; l'état survit à un reclassement par épreuve ; « N membres » et l'intérieur du tiroir n'y touchent
// pas ; « Toutes les voix » d'une catégorie (total, ordre, plus grandes Hype) ; entrée en cascade à la première vue ; rien
// d'animé en mouvement réduit ; noms lisibles et pas de défilement horizontal à 360 px. Codes et noms factices.
// node outils/essai-palmares-tiroirs.js [racine] [captures]
const path = require('path'), fs = require('fs'), http = require('http'), R = process.argv[2] || path.join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir();
const { post, mag, le, h } = require('./essai-palmares-serveur.js'); const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
// nom, brigade, questions, jeux, enquête, portes jouées, rang de la veille
const P = [['Pipette', 0, 30, 40, 3, 3, 2], ['Dr Flacon', 1, 36, 34, 0, 3, 1], ['Capsule', 2, 20, 40, 3, 2, 3], ['Sirop', 0, 18, 22, 3, 3, undefined], ['Gélule', 1, 10, 16, 0, 1, 4], ['Bécher', 2, 0, 0, 0, 0, 5]];
const TITRES = ['Les Sans Bulle', 'Flux Laminaire', 'Les Scellés'];
let clos = 0;
function enigme(b) {
  const L = P.map(([p, br, pq, pj, pe, cl, av]) => ({ p, b: br, a: [p.length % 30, p.length % 18, (p.length * 7) % 30], pq: clos ? pq : 0, pj: clos ? pj : 0, pe: clos ? pe : 0, rep: cl, cl: clos ? cl : 0, av: clos ? av : undefined }))
    .map(o => ({ ...o, pts: o.pq + o.pj + o.pe })).sort((x, y) => y.pts - x.pts || x.p.localeCompare(y.p, 'fr'));
  L.forEach((o, i) => { o.rang = i && L[i - 1].pts === o.pts ? L[i - 1].rang : i + 1; if (o.av === undefined) delete o.av; });
  const T = [0, 1, 2].map(k => { const M = L.filter(o => o.b === k), A = M.filter(o => o.cl > 0), n = A.length || 1, mq = A.reduce((s, o) => s + o.pq, 0) / n, mj = A.reduce((s, o) => s + o.pj, 0) / n, enq = clos ? [3, 0, 3][k] : 0;
    return { b: k, n: M.length, actifs: A.length, moy: mq + mj, mq, mj, enq, tot: mq + mj + enq, titre: TITRES[k], embleme: [2, 5, 9][k], av: clos ? [1, 2, 3][k] : undefined }; }).sort((a, c) => c.tot - a.tot);
  T.forEach((t, i) => { t.rang = i + 1; if (t.av === undefined) delete t.av; });
  // Détail de la réflexion (lecture avec `detail`) : questions, Pharmadoku, blind test ; par brigade, la moyenne par membre actif.
  if (b.detail) { L.forEach(o => { o.pct = Math.floor(o.pq / 3); o.pbt = Math.floor(o.pq / 6); o.pqq = o.pq - o.pct - o.pbt; }); T.forEach(t => { const A = L.filter(o => o.b === t.b && o.cl > 0), n = A.length || 1, m = k => Math.round(A.reduce((x, o) => x + o[k], 0) / n * 10) / 10; t.fam = { q: m('pqq'), c: m('pct'), b: m('pbt'), j: m('pj') }; }); }
  const moi = L.find(o => o.p === b.prenom);
  const det = b.detail ? { epreuves: [{ id: 'p2', f: 'q', max: 60 }, { id: 'p4', f: 'q', max: 40 }, { id: 'c1', f: 'c', max: 50 }, { id: 'b21', f: 'b', max: 40 }, { id: 'p1', f: 'j', max: 20 }] } : {};
  if (b.detail && L[0]) L[0].ev = { b21: { p: L[0].pbt, m: 30 } }; // le premier joueur porte un handicap au blind test : son possible à lui
  return { ...det, jour: 9, portes: Array.from({ length: 25 }, (_, i) => ({ n: i + 1, etat: i < clos ? 'close' : i < 9 ? 'ouverte' : 'avenir' })), classement: L, brigades: T, prenom: moi ? moi.p : undefined, profil: moi ? { a: moi.a, b: moi.b } : undefined };
}
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let d = '';
  if (u === '/api/votes' || (u === '/api/enigme' && q.method === 'POST')) { q.on('data', c => d += c); q.on('end', () => { const b = d ? JSON.parse(d) : undefined; const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { s.writeHead(this.c, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); } };
    if (u === '/api/votes') return h({ method: q.method, body: b }, res); if (b.code !== 'equipe') return res.status(401).json({ error: 'code' }); res.status(200).json(enigme(b)); }); return; }
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end(); }
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  const G = JSON.parse(fs.readFileSync(path.join(R, 'index.html'), 'utf8').match(/^const G=(\[.*\]);?\s*$/m)[1]), de = c => G.filter(g => g.c === c).map(g => g.n);
  const noms = ['Alice', 'Bruno', 'Chloé', 'David', 'Emma']; mag.set('participants.json', { d: JSON.stringify({ noms }), e: '"p"' }); le('2026-12-09T10:00:00+01:00');
  // Catégorie E : jeu 0 trois voix (dont deux plus grandes Hype), jeu 1 deux voix.
  const E = de('E'), F = de('F');
  for (const [p, e, g] of [['Alice', E[0], E[0]], ['Bruno', E[0], E[0]], ['Chloé', E[0], F[0]], ['David', E[1], E[1]], ['Emma', E[1], F[0]]]) await post({ code: 'equipe', prenom: p, jeu: g, cats: { E: e, F: F[0] } });
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch(), err = []; let n = 0;
  const t = (c, m) => { n++; if (!c) err.push(m); };
  const entrer = async p => { await p.waitForSelector('#vtGate:not([hidden]), #plJ'); if (await p.$('#vtGate:not([hidden])')) { await p.fill('#vtCode', 'equipe'); await p.click('#vtGate button'); } await p.waitForSelector('#plJ'); };
  const sansCer = ctx => ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = '.pl-cer.plein{display:none!important}html.pl-cer-on,html.pl-cer-on body{overflow:visible!important}'; document.head.appendChild(s); }));
  const ligne = (p, nom) => p.locator('#plJ .pl-ln[data-t]', { has: p.locator('.pl-tg', { hasText: new RegExp('^' + nom + '$') }) });
  const etat = loc => loc.evaluate(li => { const d = li.querySelector('.pl-tir>div'); return { ouvert: li.classList.contains('ouvert'), aria: li.querySelector('.pl-tg').getAttribute('aria-expanded'), haut: Math.round(li.querySelector('.pl-tir').getBoundingClientRect().height), vu: getComputedStyle(d).visibility }; });
  const texte = loc => loc.evaluate(li => li.querySelector('.pl-tir-in').textContent.replace(/\s+/g, ' '));
  for (const [nom, vp] of [['ordi', { width: 1280, height: 900 }], ['tel', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, reducedMotion: 'reduce' }); await sansCer(ctx);
    const p = await ctx.newPage(); p.on('pageerror', e => err.push(nom + ' ' + e.message));
    await p.goto(base + '/?ouverture=non&rappel=non'); await p.evaluate(() => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Pipette' })));
    clos = 0; await p.goto(base + '/?ouverture=non&rappel=non#vote'); await entrer(p); await p.waitForTimeout(400);
    t(!(await p.$('.pl-ln[data-t]')) && !(await p.$('.pl-tg')), nom + ' : avant la première clôture, pas de tiroir');
    clos = 3; await p.reload(); await p.waitForSelector('#plJ .pl-ln[data-t]');
    const nb = await p.evaluate(() => [document.querySelectorAll('#plJ .pl-ln').length, document.querySelectorAll('#plJ .pl-ln[data-t] .pl-tg[aria-expanded="false"]').length, document.querySelectorAll('#plB .pl-ln[data-t]').length]);
    t(nb[0] === 6 && nb[1] === 6 && nb[2] === 3, nom + ' : chaque joueur et chaque brigade a son tiroir, fermé (' + nb + ')');
    const pip = ligne(p, 'Pipette'), dr = ligne(p, 'Dr Flacon'), sir = ligne(p, 'Sirop'), bec = ligne(p, 'Bécher');
    const e0 = await etat(pip); t(!e0.ouvert && e0.haut < 2 && e0.vu === 'hidden', nom + ' : tiroir fermé, rien de visible (' + JSON.stringify(e0) + ')');
    await pip.locator('p > span').last().click(); await p.waitForTimeout(150); const e1 = await etat(pip);
    t(e1.ouvert && e1.aria === 'true' && e1.haut > 60 && e1.vu === 'visible', nom + ' : un toucher sur la ligne ouvre le tiroir (' + JSON.stringify(e1) + ')');
    const tp = await texte(pip);
    t(/Réflexion\s*2e sur 6/.test(tp) && /Jeux d'adresse\s*1er sur 6/.test(tp) && !/Enquête\s*1er sur 6/.test(tp) && /Total avec 3 pts d'enquête de sa brigade/.test(tp) && /En tête/.test(tp) && /3 pts d'avance sur Dr Flacon/.test(tp) && /3 portes jouées sur 3/.test(tp) && /Monte de 1 place depuis hier/.test(tp), nom + ' : Pipette, rangs par épreuve, écart, portes, évolution (« ' + tp + ' »)');
    t(/Quiz\s*15 pts/.test(tp) && /Pharmadoku\s*10 pts/.test(tp) && /Blind test\s*5 pts/.test(tp), nom + ' : la réflexion se détaille en questions, Pharmadoku et blind test');
    await pip.locator('.pl-jg').click(); t((await etat(pip)).ouvert, nom + " : un toucher dans le tiroir ne le referme pas");
    await dr.locator('.pl-tg').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(150); const td = await texte(dr);
    t((await etat(dr)).ouvert && /À 3 pts de Pipette/.test(td) && /7 pts d'avance sur Capsule/.test(td) && /Recule de 1 place depuis hier/.test(td) && /Réflexion\s*1er sur 6/.test(td), nom + ' : Entrée sur le nom ouvre ; Dr Flacon, écarts des deux côtés (« ' + td + ' »)');
    await p.keyboard.press(' '); await p.waitForTimeout(150); t(!(await etat(dr)).ouvert && (await etat(dr)).aria === 'false', nom + ' : Espace referme');
    await sir.locator('.pl-tg').click(); await bec.locator('.pl-tg').click(); await p.waitForTimeout(150);
    const ts = await texte(sir), tb = await texte(bec);
    t(/Nouveau au classement/.test(ts) && /À 26 pts de Gélule/.test(tb) && /0 porte jouée sur 3/.test(tb) && !/En tête/.test(tb), nom + ' : nouveau venu, joueur sans point (« ' + tb + ' »)');
    // Reclassement par épreuve puis retour : les tiroirs ouverts le restent.
    await p.click('#plJ .pl-tuile[data-e="q"]'); await p.click('#plJ .pl-tuile[data-e="gen"]'); await p.waitForTimeout(150);
    t((await etat(ligne(p, 'Pipette'))).ouvert && (await etat(ligne(p, 'Sirop'))).ouvert && !(await etat(ligne(p, 'Dr Flacon'))).ouvert, nom + ' : les tiroirs ouverts le restent après un reclassement');
    // Brigades.
    const bl = p.locator('#plB .pl-ln[data-t]');
    await bl.nth(0).locator('.pl-mb summary').click(); await p.waitForTimeout(100);
    t(!(await bl.nth(0).evaluate(li => li.classList.contains('ouvert'))) && await bl.nth(0).evaluate(li => li.querySelector('details.pl-mb').open), nom + ' : « N membres » se déplie sans ouvrir le tiroir');
    for (let i = 0; i < 2; i++) await bl.nth(i).locator('.pl-tg').click();
    await p.waitForTimeout(150);
    const B0 = await bl.nth(0).evaluate(li => ({ nom: li.querySelector('.pl-tg').textContent, txt: li.querySelector('.pl-tir-in').textContent.replace(/\s+/g, ' '), parts: [...li.querySelectorAll('.pl-lg span')].map(s => s.textContent) }));
    const B1 = await bl.nth(1).evaluate(li => ({ nom: li.querySelector('.pl-tg').textContent, txt: li.querySelector('.pl-tir-in').textContent.replace(/\s+/g, ' '), parts: [...li.querySelectorAll('.pl-lg span')].map(s => s.textContent) }));
    t(B0.nom === 'Les Scellés' && B0.parts.join() === 'Capsule 100 %' && /En tête/.test(B0.txt) && /5 pts d'avance sur Les Sans Bulle/.test(B0.txt) && /1 membre actif sur 2/.test(B0.txt) && /Meilleur apport : Capsule/.test(B0.txt), nom + ' : brigade en tête, part du seul membre qui marque, membres actifs (« ' + B0.txt + ' »)');
    const somme = B1.parts.reduce((s, x) => s + +x.match(/(\d+) %$/)[1], 0);
    t(B1.nom === 'Les Sans Bulle' && B1.parts.join() === 'Pipette 64 %,Sirop 36 %' && somme === 100 && /À 5 pts de Les Scellés/.test(B1.txt) && /Réflexion\s*1er sur 3/.test(B1.txt), nom + ' : parts des membres (somme ' + somme + ' %), écart, rang par épreuve (« ' + B1.parts.join(' ; ') + ' »)');
    // Brigades (demande du pharmacien, 21 décembre) : trois tuiles par défaut, l'enquête rangée dans la réflexion, qui se déplie.
    const tuB = () => p.evaluate(() => [...document.querySelectorAll('#plB .pl-tuile')].map(x => x.dataset.e + ':' + x.querySelector('small').textContent + ':' + (x.querySelector('b') || {}).textContent + ':' + (x.querySelector('i') || {}).textContent).join(' / '));
    let TB = await tuB();
    t(/^gen:[^/]* \/ q:Réflexion:Les Sans Bulle:27 pts \/ j:[^/]*$/.test(TB) && !(await p.$('#plB .pl-sous')) && /enquête/.test(await p.textContent('#plB .pl-leg')) && (await p.$$('#plB .pl-leg span')).length === 2, nom + ' : brigades, trois tuiles par défaut, la réflexion compte l\'enquête (' + TB + ')');
    t(/Réflexion\s*1er sur 327 pts\s*Quiz\s*12 ptsPharmadoku\s*8 ptsBlind test\s*4 ptsEnquête\s*3 pts\s*Jeux d'adresse/.test(B1.txt) && !/Enquête\s*\d+e? sur 3/.test(B1.txt), nom + ' : tiroir d\'une brigade, l\'enquête en sous-ligne de la réflexion (« ' + B1.txt + ' »)');
    // Sous-jauges en part du possible (demande du pharmacien, 25 décembre) : Quiz sur 100, Pharmadoku sur 50, blind test sur 40
    // (30 pour le premier joueur, à handicap) ; l'enquête garde l'ancienne échelle ; les points restent en bout de ligne.
    const SJ = await p.evaluate(() => [...document.querySelectorAll('#plJ .pl-jb.pl-js, #plB .pl-jb.pl-js')].map(x => ({ z: x.closest('#plJ') ? 'J' : 'B', qui: x.closest('.pl-ln, li').querySelector('.pl-tg').textContent.trim(), lib: x.previousElementSibling.textContent, poss: x.dataset.poss ? +x.dataset.poss : null, w: parseFloat(x.querySelector('u').style.width), v: +x.nextElementSibling.dataset.n, txt: x.nextElementSibling.textContent })));
    const attendu = { Quiz: 100, Pharmadoku: 50, 'Blind test': 40 }, prem = SJ.find(x => x.z === 'J').qui;
    t(SJ.filter(x => x.z === 'J').length >= 6 && SJ.filter(x => x.lib !== 'Enquête').every(x => x.poss === (x.z === 'J' && x.qui === prem && x.lib === 'Blind test' ? 30 : attendu[x.lib]) && Math.abs(x.w - Math.min(100, x.v / x.poss * 100)) < 0.01 && /pts?$/.test(x.txt)) && SJ.filter(x => x.lib === 'Enquête').every(x => x.poss === null),
      nom + ' : sous-jauges en part du possible (' + SJ.filter(x => x.qui === prem).map(x => x.lib + ' ' + x.v + '/' + x.poss + ' = ' + Math.round(x.w) + ' %').join(', ') + ')');
    await p.click('#plB .pl-tuile[data-e="q"]'); await p.waitForTimeout(200); TB = await tuB();
    t(/ \/ qq:Quiz:[^/]* \/ c:Pharmadoku:[^/]* \/ e:Enquête:2 à égalité:3 pts$/.test(TB) && await p.getAttribute('#plB .pl-tuile[data-e="q"]', 'aria-expanded') === 'true' && !(await p.$('#plJ .pl-sous')), nom + ' : un toucher sur « Réflexion » des brigades déplie questions, Pharmadoku et enquête, pas celle des joueurs (' + TB + ')');
    await p.click('#plB .pl-tuile[data-e="e"]'); await p.waitForTimeout(200);
    const LE = await p.evaluate(() => [...document.querySelectorAll('#plB .pl-list > .pl-ln')].map(l => l.querySelector('.pl-tg').textContent + ' ' + l.querySelector('p span').textContent.trim()).join(', '));
    t(/^(Les Sans Bulle|Les Scellés) 3 pts, (Les Sans Bulle|Les Scellés) 3 pts, Flux Laminaire/.test(LE) && await p.locator('#plB .pl-sous').count() === 1, nom + ' : la tuile « Enquête » reclasse les brigades, la rangée reste dépliée (' + LE + ')');
    if (nom === 'tel') await (await p.$('#plB')).screenshot({ path: path.join(OUT, 'brigades-reflexion-tel.png') });
    await p.click('#plB .pl-tuile[data-e="gen"]'); await p.waitForTimeout(200);
    t(!(await p.$('#plB .pl-sous')), nom + ' : « Général » replie la rangée des brigades');
    // Jeux : « Toutes les voix » d'une catégorie.
    const cat = p.locator('#vtFormes > li', { has: p.locator('.vt-mrk', { hasText: E[0] }) }), tg = cat.locator('.vt-tg');
    t(/Toutes les voix \(5\)/.test(await tg.textContent()) && await tg.getAttribute('aria-expanded') === 'false' && await cat.evaluate(li => getComputedStyle(li.querySelector('.vt-tir>div')).visibility) === 'hidden', nom + ' : catégorie, total des voix, tiroir fermé');
    await tg.click(); await p.waitForTimeout(150);
    const C = await cat.evaluate(li => [...li.querySelectorAll('.vt-tl li')].map(x => x.querySelector('b').textContent + '|' + x.querySelector('.vt-tv').textContent + '|' + ((x.querySelector('small') || {}).textContent || '')));
    t(await tg.getAttribute('aria-expanded') === 'true' && C.length === 2 && C[0] === E[0] + '|3 voix|dont 2 plus grandes Hype' && C[1] === E[1] + '|2 voix|dont 1 plus grande Hype', nom + ' : toutes les voix de la catégorie, dans l\'ordre, avec les plus grandes Hype (' + C.join(' ; ') + ')');
    await p.click('#vtRefresh'); await p.waitForTimeout(500);
    t(await p.locator('#vtFormes > li', { has: p.locator('.vt-mrk', { hasText: E[0] }) }).locator('.vt-tg').getAttribute('aria-expanded') === 'true', nom + ' : le tiroir de la catégorie reste ouvert après une actualisation');
    if (nom === 'tel') {
      await (await p.$('#plJ')).screenshot({ path: path.join(OUT, 'tiroirs-joueurs-tel.png') });
      await (await p.$('#plB')).screenshot({ path: path.join(OUT, 'tiroirs-brigades-tel.png') });
      // 360 px, tiroirs ouverts : noms lisibles, pas de défilement horizontal.
      await p.setViewportSize({ width: 360, height: 800 }); await p.waitForTimeout(200);
      const mise = await p.evaluate(() => { const lignes = el => { const T = new Set(), w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const r = document.createRange(); r.selectNodeContents(n); [...r.getClientRects()].forEach(x => T.add(Math.round(x.top))); } return T.size; };
        return { casses: [...document.querySelectorAll('.pl-ln p > b, .pl-pc span, .pl-jg > span:first-child')].filter(e => lignes(e) > e.textContent.trim().split(/\s+/).length + (e.querySelector('small') ? 2 : 0)).map(e => e.textContent), large: document.documentElement.scrollWidth - innerWidth }; });
      t(!mise.casses.length && mise.large <= 0, 'tel 360 px : tiroirs ouverts, textes lisibles, pas de défilement horizontal (' + JSON.stringify(mise) + ')');
    }
    await ctx.close();
  }
  // Animations : transitions coupées en mouvement réduit (ci-dessus) ; ici, sans réduction, entrée en cascade à la première vue.
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' }); await sansCer(ctx);
  const p = await ctx.newPage(); p.on('pageerror', e => err.push('anime ' + e.message));
  await p.goto(base + '/?ouverture=non&rappel=non'); await p.evaluate(() => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Pipette' })));
  clos = 3; await p.goto(base + '/?ouverture=non&rappel=non#vote'); await entrer(p); await p.waitForSelector('#plJ .pl-ln[data-t]'); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300);
  const avant = await p.evaluate(() => document.querySelector('#plJ .pl-list').className);
  await p.evaluate(() => document.querySelector('#plJ .pl-list').scrollIntoView({ block: 'center', behavior: 'instant' })); await p.waitForTimeout(1600);
  const apres = await p.evaluate(() => { const ol = document.querySelector('#plJ .pl-list'); return { c: ol.className, op: [...ol.querySelectorAll('.pl-ln')].map(li => getComputedStyle(li).opacity).join() }; });
  t(/attend/.test(avant) && /entre/.test(apres.c) && !/attend/.test(apres.c) && /^(1,)*1$/.test(apres.op), 'entrée en cascade : lignes en attente hors de l\'écran, puis montées et visibles (' + avant + ' → ' + apres.c + ', ' + apres.op + ')');
  const tr = await p.evaluate(() => { const li = document.querySelector('#plJ .pl-ln[data-t]'); li.querySelector('.pl-tg').click(); return getComputedStyle(li.querySelector('.pl-tir')).transitionDuration; });
  await p.waitForTimeout(900);
  t(parseFloat(tr) > 0 && await p.evaluate(() => getComputedStyle(document.querySelector('#plJ .pl-ln.ouvert .pl-jb u')).transform) === 'none', 'ouverture animée, jauges remplies à la fin (' + tr + ')');
  await ctx.close();
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' }); await sansCer(c2); const q = await c2.newPage();
  await q.goto(base + '/?ouverture=non&rappel=non'); await q.evaluate(() => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Pipette' })));
  await q.goto(base + '/?ouverture=non&rappel=non#vote'); await entrer(q); await q.waitForSelector('#plJ .pl-ln[data-t]');
  t(await q.evaluate(() => !document.querySelector('.pl-list.attend, .pl-list.entre') && getComputedStyle(document.querySelector('.pl-tir')).transitionDuration.split(',').every(d => parseFloat(d) === 0)), 'mouvement réduit : ni entrée en cascade ni glissement');
  await c2.close();
  await b.close(); srv.close(); console.log((n - err.length) + ' / ' + n + ' contrôles' + (err.length ? '\nECHECS : ' + err.join('\n') : ''));
})();
