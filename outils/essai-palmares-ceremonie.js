// Cérémonie de remise des médailles de la page Palmarès (session Palmarès) : serveur de vote réel (magasin en mémoire),
// serveur des Pharmacogames simulé. Contrôles : rien avant la première clôture ; lecture automatique une fois par joueur et
// par classement ; brigades puis joueurs, marches 3, 2, 1, médailles posées ; ex aequo sur la même marche ; « Passer »,
// « Revoir la cérémonie » ; nouveau classement : nouvelle lecture ; groupe restreint : joueurs seulement ; mouvement réduit :
// podiums posés, sans animation ; plein écran (couvre l'écran et le menu, défilement bloqué, focus sur « Passer », Échap,
// rien sur une autre page) ; aucun appel serveur de plus. Codes et noms factices.
// node outils/essai-palmares-ceremonie.js [racine] [captures]
const path = require('path'), fs = require('fs'), http = require('http'), R = process.argv[2] || path.join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir();
const { post, mag, le, h } = require(path.join(R, 'outils/essai-palmares-serveur.js')); const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const pseudos = ['Pipette', 'Dr Flacon', 'Capsule', 'Sirop', 'Gélule', 'Bécher', 'Ampoule', 'Mortier', 'Pilulier', 'Spatule'];
let clos = 0, groupe = false, appels = 0;
function enigme(b) {
  appels++;
  // Pipette et Dr Flacon ex aequo en tête (70 points), puis Capsule ; brigades sans égalité.
  const L = pseudos.map((p, i) => ({ p, b: groupe ? undefined : i % 5, a: [i * 3 % 30, i % 18, i * 7 % 30], pq: clos ? 40 - i * 3 + (i === 1 ? 3 : 0) : 0, pj: clos ? 30 - i * 2 + (i === 1 ? 2 : 0) : 0, pe: 0, rep: 3, cl: clos ? 2 : 0 })).map(o => ({ ...o, pts: o.pq + o.pj }));
  L.sort((x, y) => y.pts - x.pts || x.p.localeCompare(y.p, 'fr')); L.forEach((o, i) => { o.rang = i && L[i - 1].pts === o.pts ? L[i - 1].rang : i + 1; });
  const T = groupe ? [] : [0, 1, 2, 3, 4].map(k => { const M = L.filter(o => o.b === k), moy = clos ? Math.round(M.reduce((s, o) => s + o.pts, 0) / M.length * 10) / 10 : 0; return { b: k, n: M.length, actifs: M.length, moy, mq: moy / 2, mj: moy / 2, enq: 0, tot: moy, titre: ['Les Sans Bulle', 'Flux Laminaire', 'Les Scellés', 'Lot Conforme', 'Hotte Couture'][k], embleme: [2, 5, 9, 14, 20][k] }; }).sort((a, c) => c.tot - a.tot);
  T.forEach((t, i) => { t.rang = i + 1; });
  const moi = L.find(o => o.p === b.prenom);
  return { jour: 9, portes: Array.from({ length: 25 }, (_, i) => ({ n: i + 1, etat: i < clos ? 'close' : i < 9 ? 'ouverte' : 'avenir' })), classement: L, brigades: T, prenom: moi ? moi.p : undefined, profil: moi ? { a: moi.a, b: moi.b } : undefined, groupe: groupe || undefined };
}
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let d = '';
  if (u === '/api/votes' || (u === '/api/enigme' && q.method === 'POST')) { q.on('data', c => d += c); q.on('end', () => { const b = d ? JSON.parse(d) : undefined; const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { s.writeHead(this.c, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); } };
    if (u === '/api/votes') return h({ method: q.method, body: b }, res); if (b.code !== 'equipe') return res.status(401).json({ error: 'code' }); res.status(200).json(enigme(b)); }); return; }
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end(); }
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  mag.set('participants.json', { d: JSON.stringify({ noms: ['Alice', 'Bruno'] }), e: '"p"' }); le('2026-12-09T10:00:00+01:00');
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch(), err = []; let n = 0;
  const t = (c, m) => { n++; if (!c) err.push(m); };
  // Le code d'équipe saisi une fois dans la page (comme un joueur), le joueur identifié étant déjà mémorisé sur l'appareil.
  const entrer = async p => { await p.waitForSelector('#vtGate:not([hidden]), #plJ'); if (await p.$('#vtGate:not([hidden])')) { await p.fill('#vtCode', 'equipe'); await p.click('#vtGate button'); } await p.waitForSelector('#plJ'); };
  for (const [nom, vp] of [['ordi', { width: 1280, height: 900 }], ['tel', { width: 390, height: 844 }]]) {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, reducedMotion: 'no-preference' }), p = await ctx.newPage(); p.on('pageerror', e => err.push(nom + ' ' + e.message));
    await p.goto(base + '/?ouverture=non'); await p.evaluate(() => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Pipette' })));
    // Avant la première clôture : rien.
    clos = 0; groupe = false;
    await p.goto(base + '/?ouverture=non#vote'); await entrer(p); await p.waitForTimeout(500);
    t(!(await p.$('.pl-cer')) && !(await p.$('.pl-revoir')), nom + ' : avant la première clôture, ni cérémonie ni bouton');
    // Premier classement : lecture automatique.
    clos = 3; const a0 = appels;
    await p.reload(); await p.waitForSelector('.pl-cer.anime'); const t0 = Date.now();
    t(/Les brigades/.test(await p.textContent('.pl-cer-t b')), nom + ' : la cérémonie commence par les brigades');
    await p.waitForSelector('.pl-cer .vt-step.s3.recu'); const ordre = await p.evaluate(() => ['s1', 's2', 's3'].map(c => document.querySelector('.pl-cer .vt-step.' + c).classList.contains('recu')));
    t(ordre[2] && !ordre[0], nom + ' : la 3e marche reçoit sa médaille avant la 1re');
    await p.waitForSelector('.pl-cer .vt-step.s1 .vt-med.pose'); await p.waitForTimeout(350);
    if (nom === 'ordi' || nom === 'tel') await (await p.$('.pl-cer')).screenshot({ path: path.join(OUT, 'cer-brigades-' + nom + '.png') });
    t(await p.locator('.pl-cer .vt-step.s1 ul li.monte').count() === 1 && await p.locator('.pl-cer .vt-step .vt-med.pose').count() === 3, nom + ' : brigades sur les trois marches, trois médailles posées');
    // Plein écran (demande du pharmacien, 4 décembre) : la scène couvre l'écran et le menu, la page ne défile pas, « Passer » a le focus.
    const plein = await p.evaluate(() => { const c = document.querySelector('.pl-cer'), r = c.getBoundingClientRect(), x = document.elementFromPoint(innerWidth / 2, 12), y = document.elementFromPoint(innerWidth / 2, innerHeight - 12);
      return { cadre: Math.round(r.left) === 0 && Math.round(r.top) === 0 && Math.round(r.width) === innerWidth && Math.round(r.height) === innerHeight, dessus: c.contains(x) && c.contains(y), dialogue: c.getAttribute('role') === 'dialog' && c.getAttribute('aria-modal') === 'true', focus: document.activeElement === c.querySelector('[data-cer="passer"]'), bloque: document.documentElement.classList.contains('pl-cer-on'), y: scrollY }; });
    await p.mouse.move(vp.width / 2, vp.height / 2); await p.mouse.wheel(0, 700); await p.waitForTimeout(250);
    t(plein.cadre && plein.dessus && plein.dialogue && plein.focus && plein.bloque && await p.evaluate(() => scrollY) === plein.y, nom + ' : plein écran, au-dessus du menu, page immobile, focus sur « Passer » (' + JSON.stringify(plein) + ')');
    await p.waitForFunction(() => /Les joueurs/.test((document.querySelector('.pl-cer-t b') || {}).textContent || ''), null, { timeout: 8000 });
    await p.waitForSelector('.pl-cer .vt-step.s1 .vt-med.pose'); await p.waitForTimeout(600);
    t(await p.locator('.pl-cer .vt-step.s1 ul li').count() === 2 && !(await p.locator('.pl-cer .vt-step.s2 ul li').count()) && !(await p.$('.pl-cer .vt-step.s2 .vt-med')), nom + ' : joueurs ex aequo sur la même marche, marche 2 vide et sans médaille');
    await (await p.$('.pl-cer')).screenshot({ path: path.join(OUT, 'cer-joueurs-' + nom + '.png') });
    await p.waitForSelector('.pl-cer', { state: 'detached', timeout: 9000 }); const duree = (Date.now() - t0) / 1000;
    t(duree > 7 && duree < 13, nom + ' : durée ' + duree.toFixed(1) + ' s');
    t(await p.$('.pl-revoir') !== null, nom + ' : « Revoir la cérémonie » après la scène');
    t(appels - a0 <= 2, nom + ' : aucun appel serveur pour la cérémonie (' + (appels - a0) + ' lecture(s) du classement)');
    t(await p.evaluate(() => localStorage.getItem('pm-ceremonie:pipette')) === 'p3', nom + ' : trace rangée par joueur sur l\'appareil');
    // Même classement : pas de nouvelle lecture automatique.
    await p.reload(); await p.waitForSelector('#plJ'); await p.waitForTimeout(600);
    t(!(await p.$('.pl-cer')), nom + ' : même classement, pas de nouvelle lecture automatique');
    // Revoir, puis Passer.
    await p.click('.pl-revoir'); await p.waitForSelector('.pl-cer.anime'); t(!(await p.$('.pl-revoir')), nom + ' : « Revoir » rejoue la scène');
    await p.keyboard.press('Escape'); await p.waitForSelector('.pl-cer', { state: 'detached', timeout: 2000 }).catch(() => {});
    t(!(await p.$('.pl-cer')) && !(await p.evaluate(() => document.documentElement.classList.contains('pl-cer-on'))) && await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('pl-revoir')), nom + ' : Échap referme la scène, défilement et focus rendus');
    // Changement de page pendant la scène : rien ne reste par-dessus l'autre page, qui défile.
    await p.click('.pl-revoir'); await p.waitForSelector('.pl-cer.anime'); await p.evaluate(() => { location.hash = '#avent'; }); await p.waitForTimeout(300);
    t(await p.evaluate(() => { const c = document.querySelector('.pl-cer'); return (!c || getComputedStyle(c).display === 'none') && getComputedStyle(document.documentElement).overflowY !== 'hidden'; }), nom + ' : une autre page ouverte pendant la scène reste visible et défile');
    await p.evaluate(() => { location.hash = '#vote'; }); await p.waitForSelector('.pl-cer', { state: 'detached', timeout: 12000 }).catch(() => {}); await p.waitForSelector('.pl-revoir');
    await p.click('.pl-revoir'); await p.waitForSelector('.pl-cer.anime');
    await p.click('[data-cer="passer"]'); await p.waitForSelector('.pl-cer', { state: 'detached', timeout: 2000 }).catch(() => {});
    t(!(await p.$('.pl-cer')) && await p.$('.pl-revoir') !== null, nom + ' : « Passer » arrête aussitôt la scène');
    // Nouveau classement : nouvelle lecture.
    clos = 4; await p.reload(); await p.waitForSelector('.pl-cer.anime', { timeout: 5000 }).catch(() => {});
    t(await p.$('.pl-cer') !== null, nom + ' : nouveau classement, nouvelle cérémonie'); await p.click('[data-cer="passer"]').catch(() => {});
    t(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), nom + ' : pas de défilement horizontal');
    // Groupe restreint : joueurs seulement.
    if (nom === 'ordi') {
      groupe = true; clos = 5; await p.reload(); await p.waitForSelector('.pl-cer.anime');
      t(/Les joueurs du groupe/.test(await p.textContent('.pl-cer-t b')), 'groupe restreint : la cérémonie commence par les joueurs, sans brigades');
      await p.click('[data-cer="passer"]'); groupe = false;
    }
    await ctx.close();
  }
  // Mouvement réduit : podiums posés, sans animation.
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }), p = await ctx.newPage(); p.on('pageerror', e => err.push('calme ' + e.message));
  await p.goto(base + '/?ouverture=non'); await p.evaluate(() => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: 'Pipette' })));
  clos = 3; await p.goto(base + '/?ouverture=non#vote'); await entrer(p); await p.waitForSelector('.pl-cer.fixe');
  t(!(await p.$('.pl-cer.anime')) && await p.locator('.pl-cer .pl-cer-sc').count() === 2 && /Fermer/.test(await p.textContent('[data-cer="passer"]')), 'mouvement réduit : les deux podiums posés, bouton Fermer');
  await (await p.$('.pl-cer')).screenshot({ path: path.join(OUT, 'cer-calme.png') });
  await p.click('[data-cer="passer"]'); await p.waitForTimeout(200); t(!(await p.$('.pl-cer')), 'mouvement réduit : Fermer retire la scène');
  await ctx.close();
  await b.close(); srv.close(); console.log((n - err.length) + ' / ' + n + ' contrôles' + (err.length ? '\nECHECS : ' + err.join('\n') : ''));
})();
