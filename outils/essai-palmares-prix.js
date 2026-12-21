// Remise des prix (décisions du pharmacien, 5 décembre) : serveur de vote réel (magasin en mémoire), serveur des Pharmacogames
// simulé. Contrôles : rien le 24 ; le 25, les jeux (rideau, une médaille par catégorie votée, Hype d'or avec certificat tamponné,
// tableau d'honneur), une fois par joueur et par appareil, bouton pour la rejouer ; le 31 (25 portes closes), l'enquête, les
// brigades, les joueurs (3e et 2e, coupe au 1er, toute la promotion avec « vous »), tableau d'honneur ; elle passe avant la
// cérémonie du jour ; groupe restreint : enquête et joueurs seulement ; déroulé animé dans l'ordre, musique calée pour finir sur
// l'accord final ; aucun appel serveur de plus. Codes et noms factices.
// node outils/essai-palmares-prix.js [racine] [captures]
const path = require('path'), fs = require('fs'), http = require('http'), R = process.argv[2] || path.join(__dirname, '..'), OUT = process.argv[3] || require('os').tmpdir();
const { post, mag, le, h } = require('./essai-palmares-serveur.js'); const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
// nom, brigade, questions, jeux, enquête, rang de la veille
const P = [['Pipette', 0, 130, 160, 30], ['Dr Flacon', 1, 150, 136, 0], ['Capsule', 2, 120, 150, 30], ['Sirop', 0, 96, 110, 30], ['Gélule', 1, 70, 80, 0], ['Bécher', 2, 40, 30, 30]];
const TITRES = ['Les Sans Bulle', 'Flux Laminaire', 'Les Scellés'];
let jour = 24, groupe = false, appels = 0, trophee = false; // trophee : le serveur détaille le Pharmadoku (pct)
function enigme(b) {
  appels++;
  const clos = jour >= 31 ? 25 : Math.min(25, jour - 5);
  const L = P.map(([p, br, pq, pj, pe], i) => ({ p, b: groupe ? undefined : br, a: [p.length % 30, p.length % 18, (p.length * 7) % 30], pq, pj, pe, rep: 20, cl: clos, av: [2, 1, 3, 5, 4, 6][i], pct: trophee ? [21, 30, 21, 9, 0, 0][i] : undefined, pbt: trophee ? [40, 12, 55, 0, 20, 0][i] : undefined, pqq: trophee ? pq - [21, 30, 21, 9, 0, 0][i] - [40, 12, 55, 0, 20, 0][i] : undefined })).map(o => ({ ...o, pts: o.pq + o.pj + o.pe }))
    .sort((x, y) => y.pts - x.pts || x.p.localeCompare(y.p, 'fr'));
  L.forEach((o, i) => { o.rang = i && L[i - 1].pts === o.pts ? L[i - 1].rang : i + 1; });
  const T = groupe ? [] : [0, 1, 2].map(k => { const M = L.filter(o => o.b === k), mq = M.reduce((s, o) => s + o.pq, 0) / M.length, mj = M.reduce((s, o) => s + o.pj, 0) / M.length, enq = [31, 22, 27][k];
    return { b: k, n: M.length, actifs: M.length, moy: mq + mj, mq, mj, enq, tot: mq + mj + enq, titre: TITRES[k], embleme: [2, 5, 9][k], av: [1, 2, 3][k] }; }).sort((a, c) => c.tot - a.tot);
  T.forEach((t, i) => { t.rang = i + 1; });
  const moi = L.find(o => o.p === b.prenom);
  return { jour, portes: Array.from({ length: 25 }, (_, i) => ({ n: i + 1, etat: i < clos ? 'close' : 'ouverte' })), classement: L, brigades: T, prenom: moi ? moi.p : undefined, profil: moi ? { a: moi.a, b: moi.b } : undefined, groupe: groupe || undefined };
}
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); let d = '';
  if (u === '/api/votes' || (u === '/api/enigme' && q.method === 'POST')) { q.on('data', c => d += c); q.on('end', () => { const b = d ? JSON.parse(d) : undefined; const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { s.writeHead(this.c, { 'content-type': 'application/json' }); s.end(JSON.stringify(j)); } };
    if (u === '/api/votes') return h({ method: q.method, body: b }, res); if (b.code !== 'equipe') return res.status(401).json({ error: 'code' }); res.status(200).json(enigme(b)); }); return; }
  if (u.startsWith('/api/')) { s.writeHead(404); return s.end(); }
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  const ty = TYPES[path.extname(f)] || 'application/octet-stream', taille = fs.statSync(f).size, m = /^bytes=(\d*)-(\d*)$/.exec(q.headers.range || '');
  if (m) { const de = m[1] ? +m[1] : taille - +m[2], a = m[1] && m[2] ? Math.min(+m[2], taille - 1) : taille - 1; s.writeHead(206, { 'content-type': ty, 'accept-ranges': 'bytes', 'content-range': 'bytes ' + de + '-' + a + '/' + taille, 'content-length': a - de + 1 }); return fs.createReadStream(f, { start: de, end: a }).pipe(s); }
  s.writeHead(200, { 'content-type': ty, 'accept-ranges': 'bytes', 'content-length': taille }); fs.createReadStream(f).pipe(s); });
(async () => {
  const G = JSON.parse(fs.readFileSync(path.join(R, 'index.html'), 'utf8').match(/^const G=(\[.*\]);?\s*$/m)[1]), de = c => G.filter(g => g.c === c).map(g => g.n);
  const noms = ['Alice', 'Bruno', 'Chloé', 'David', 'Emma']; mag.set('participants.json', { d: JSON.stringify({ noms }), e: '"p"' });
  // Vote pendant la période : catégorie E (jeu 0 trois voix, jeu 1 deux), catégorie F (jeu 0 cinq voix) ; Hype d'or à égalité.
  le('2026-12-09T10:00:00+01:00'); const E = de('E'), F = de('F');
  for (const [p, e, g] of [['Alice', E[0], E[0]], ['Bruno', E[0], E[0]], ['Chloé', E[0], F[0]], ['David', E[1], E[1]], ['Emma', E[1], F[0]]]) await post({ code: 'equipe', prenom: p, jeu: g, cats: { E: e, F: F[0] } });
  le('2027-01-05T10:00:00+01:00'); // le vote est clos depuis le 4 janvier au soir (report du 16 décembre) : la remise des prix des jeux attend sa clôture
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch(), err = []; let n = 0;
  const t = (c, m) => { n++; if (!c) err.push(m); };
  const entrer = async p => { await p.waitForSelector('#vtGate:not([hidden]), #plJ'); if (await p.$('#vtGate:not([hidden])')) { await p.fill('#vtCode', 'equipe'); await p.click('#vtGate button'); } await p.waitForSelector('#plJ'); };
  const ouvrir = async (ctx, prenom) => { const p = await ctx.newPage(); p.on('pageerror', e => err.push(e.message)); await p.goto(base + '/?ouverture=non&rappel=non'); await p.evaluate(x => localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'equipe', prenom: x })), prenom); await p.goto(base + '/?ouverture=non&rappel=non#vote'); await entrer(p); return p; };
  const blocs = p => p.evaluate(() => [...document.querySelectorAll('.pl-cer .pl-px-b')].map(x => { const s = x.querySelector('.pl-cer-t span'), bb = x.querySelector('.pl-cer-t b'); return (s ? s.textContent : '') + ' | ' + (bb ? bb.textContent : '') + ' | ' + [...x.querySelectorAll('.vt-step ul li b, .pl-laur b, .pl-recap > div, .pl-cer-suite > li')].map(e => (e.matches('.pl-cer-suite > li') ? e.querySelector('i').textContent.replace('Rang ', '') + ' ' + e.querySelector('b').textContent : e.textContent).replace(/\s+/g, ' ').trim()).join(' / '); }));
  // Mouvement réduit : tout le contenu posé, lisible d'un coup.
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  jour = 24; let p = await ouvrir(ctx, 'Sirop'); await p.waitForTimeout(500);
  t(await p.evaluate(() => { const c = document.querySelector('.pl-cer'); return (!c || c.getAttribute('aria-label') !== 'Remise des prix') && !document.querySelector('[data-prix]'); }), 'le 24 : ni remise des prix ni bouton (la cérémonie du jour peut passer)');
  jour = 25; await p.reload(); await entrer(p); await p.waitForSelector('.pl-cer.fixe', { timeout: 5000 }).catch(() => {});
  const B25 = await blocs(p), lab = await p.getAttribute('.pl-cer', 'aria-label');
  t(lab === 'Remise des prix' && B25.length === 5, 'le 25 : la remise des prix des jeux part d\'elle-même, cinq plans (' + B25.length + ')');
  t(/Les jeux de Noël/.test(B25[0]) && /5 bulletins, 2 catégories/.test(await p.textContent('.pl-px-p')), 'le 25 : rideau, bulletins et catégories comptés');
  t(B25[1].startsWith('Catégorie 1 sur 2 | Jeune padawan · Seringue | ' + E[0] + ' / ' + E[1]) && B25[2].startsWith('Catégorie 2 sur 2 | La Team · Duoperf | ' + F[0]), 'le 25 : une médaille par catégorie votée, dans l\'ordre (' + B25[1] + ' ; ' + B25[2] + ')');
  const hy = [E[0], F[0]].sort((x, y) => x.localeCompare(y, 'fr')).join(' et ');
  t(B25[3].includes("Hype d'or") && B25[3].includes(hy) && /2 plus grandes Hype/.test(await p.textContent('.pl-laur small')) && await p.locator('.pl-laur img.pl-cov').count() === 2, 'le 25 : Hype d\'or à égalité, deux pochettes (' + B25[3] + ')');
  t(B25[4].includes(E[0] + 'Jeune padawan') && B25[4].includes(F[0] + 'La Team') && B25[4].includes(hy + "Hype d'or 2026"), 'le 25 : tableau d\'honneur (' + B25[4] + ')');
  await (await p.$('.pl-cer')).screenshot({ path: path.join(OUT, 'prix-25-calme.png') });
  t(await p.evaluate(() => localStorage.getItem('pm-prix:sirop')) === '25' && /^p\d+j\d+$/.test(await p.evaluate(() => localStorage.getItem('pm-ceremonie:sirop')) || ''), 'le 25 : trace par joueur, la cérémonie du jour ne s\'ajoute pas');
  await p.click('[data-cer="passer"]'); await p.waitForTimeout(300);
  t(await p.locator('[data-prix="25"]').count() === 1 && !(await p.$('[data-prix="31"]')) && !(await p.$('.pl-cer')), 'le 25 : bouton « Remise des prix : les jeux », pas encore la finale');
  await p.reload(); await entrer(p); await p.waitForTimeout(600); t(!(await p.$('.pl-cer')), 'le 25 : pas de seconde lecture automatique');
  await p.click('[data-prix="25"]'); await p.waitForSelector('.pl-cer'); t(await p.getAttribute('.pl-cer', 'aria-label') === 'Remise des prix', 'le 25 : le bouton la rejoue'); await p.click('[data-cer="passer"]');
  // Le 31 : la grande finale.
  jour = 31; const a0 = appels; await p.reload(); await entrer(p); await p.waitForSelector('.pl-cer.fixe', { timeout: 5000 }).catch(() => {});
  const B31 = await blocs(p);
  t(B31.length === 7, 'le 31 : rideau, enquête, brigades, joueurs, coupe, promotion, tableau d\'honneur (' + B31.length + ' plans)');
  t(/La grande finale/.test(B31[0]) && B31[1].startsWith("Prix de l'enquête | Les fins limiers | Les Sans Bulle / Les Scellés / Flux Laminaire"), 'le 31 : prix de l\'enquête sur les points d\'enquête (' + B31[1] + ')');
  t(B31[2].startsWith('Classement des brigades | Les brigades |') && B31[3].startsWith('Classement individuel | Les joueurs | À suivre… / Capsule / Dr Flacon'), 'le 31 : brigades, puis 3e et 2e des joueurs, 1re marche en suspens (' + B31[3] + ')');
  t(B31[4].includes('La coupe de Noël en Pharmaco') && /Pipette/.test(B31[4]) && /1re place, 320 points/.test(await p.locator('.pl-px-b').nth(4).locator('.pl-laur small').textContent()), 'le 31 : certificat puis coupe au 1er (' + B31[4] + ')');
  t(B31[5].startsWith('Classement individuel | Toute la promotion | 4e Sirop') && await p.locator('.pl-cer-suite > li.me').count() === 1 && /Sirop.*vous/.test(await p.textContent('.pl-cer-suite > li.me')), 'le 31 : toute la promotion, ligne « vous » (' + B31[5] + ')');
  t(/PipetteCoupe des Pharmacogames/.test(B31[6]) && /1re brigade/.test(B31[6]) && /Prix de l'enquête/.test(B31[6]), 'le 31 : tableau d\'honneur (' + B31[6] + ')');
  t(appels - a0 <= 2, 'le 31 : aucun appel serveur pour la scène (' + (appels - a0) + ')');
  await (await p.$('.pl-cer')).screenshot({ path: path.join(OUT, 'prix-31-calme.png') });
  await p.click('[data-cer="passer"]'); await p.waitForTimeout(300);
  t(await p.locator('[data-prix="25"]').count() === 1 && await p.locator('[data-prix="31"]').count() === 1 && /25,31/.test(await p.evaluate(() => localStorage.getItem('pm-prix:sirop'))), 'le 31 : deux boutons, les deux soirées vues');
  // Groupe restreint : pas de brigades, l'enquête de chacun.
  groupe = true; await p.evaluate(() => localStorage.removeItem('pm-prix:sirop')); await p.reload(); await entrer(p); await p.waitForSelector('.pl-cer.fixe', { timeout: 5000 }).catch(() => {});
  const BG = await blocs(p);
  t(!BG.some(x => /brigades/.test(x)) && BG.some(x => x.startsWith("Prix de l'enquête | Les fins limiers")) && BG.some(x => /Les joueurs du groupe/.test(x)), 'groupe restreint : enquête et joueurs, sans brigades (' + BG.map(x => x.split(' | ')[1]).join(', ') + ')');
  // Trophée Pharmadoku (demande du pharmacien, 21 décembre) : un plan de plus après l'enquête, et sa ligne au tableau d'honneur.
  groupe = false; trophee = true; await p.evaluate(() => localStorage.removeItem('pm-prix:sirop')); await p.reload(); await entrer(p); await p.waitForSelector('.pl-cer.fixe', { timeout: 5000 }).catch(() => {});
  const BT = await blocs(p), it = BT.findIndex(x => x.startsWith('Trophée Pharmadoku | Les fins limiers du plan'));
  t(BT.length === 11 && BT[4].startsWith("Trophée Blind test | Les oreilles d'or") && /Capsule/.test(BT[4]) && BT[5].startsWith('Trophée Blind test | La suite') && it === 2 && /Dr Flacon/.test(BT[2]) && /2 ex aequo|Pipette/.test(BT[2]) && BT[3].startsWith('Trophée Pharmadoku | La suite') && /Sirop/.test(BT[3]) && !/Bécher/.test(BT[3]), 'trophée Pharmadoku : podium après l\'enquête, suite sans les joueurs à zéro (' + BT.map(x => x.split(' | ')[1]).join(', ') + ' ; ' + BT[2] + ')');
  t(/Dr FlaconTrophée Pharmadoku/.test(BT[10]) && /CapsuleTrophée Blind test/.test(BT[10]), 'trophées Pharmadoku et Blind test au tableau d\'honneur (' + BT[10] + ')');
  await (await p.$('.pl-cer')).screenshot({ path: path.join(OUT, 'prix-trophee.png') });
  const tu = await p.evaluate(() => { document.querySelector('[data-cer="passer"]').click(); return 1; }); await p.waitForTimeout(400);
  const lire = () => p.evaluate(() => [...document.querySelectorAll('#plJ .pl-tuile')].map(x => x.dataset.e + ':' + x.querySelector('small').textContent + ':' + (x.querySelector('b') || {}).textContent).join(' / '));
  let TJ = await lire();
  t(/^gen:[^/]* \/ q:Réflexion:[^/]* \/ j:[^/]*$/.test(TJ) && !(await p.$('#plJ .pl-sous')), 'section des joueurs : par défaut trois tuiles, sans sous-rangée (' + TJ + ')');
  await p.click('#plJ .pl-tuile[data-e="q"]'); await p.waitForTimeout(200); TJ = await lire();
  t(/ \/ qq:Questions:[^/]* \/ c:Pharmadoku:Dr Flacon \/ b:Blind test:Capsule$/.test(TJ) && await p.locator('#plJ .pl-sous .pl-tuile').count() === 3 && await p.getAttribute('#plJ .pl-tuile[data-e="q"]', 'aria-expanded') === 'true', 'un toucher sur « Réflexion » déplie ses trois trophées, avec leur premier (' + TJ + ')');
  await p.click('#plJ .pl-tuile[data-e="c"]'); await p.waitForTimeout(200);
  const LC = await p.evaluate(() => [...document.querySelectorAll('#plJ .pl-list .pl-ln')].slice(0, 3).map(l => l.querySelector('b').textContent + ' ' + l.querySelector('p span').textContent.trim()).join(', '));
  t(/^Dr Flacon 30 pts, (Capsule|Pipette) 21 pts, (Capsule|Pipette) 21 pts$/.test(LC) && await p.getAttribute('#plJ .pl-tuile[data-e="q"]', 'aria-pressed') === 'true' && await p.locator('#plJ .pl-sous').count() === 1, 'le trophée Pharmadoku reclasse la liste, la rangée reste dépliée (' + LC + ')');
  t(await p.evaluate(() => { const u = document.querySelector('#plJ .pl-list .pl-ln .pl-bar u'); return Boolean(u) && u.getBoundingClientRect().width > 20 && getComputedStyle(u).backgroundColor !== 'rgba(0, 0, 0, 0)'; }), 'liste reclassée par le trophée : la barre de la ligne est remplie');
  await p.locator('#plJ').screenshot({ path: path.join(OUT, 'palmares-trophee.png') });
  await p.click('#plJ .pl-tuile[data-e="gen"]'); await p.waitForTimeout(200);
  t(!(await p.$('#plJ .pl-sous')), '« Général » replie les trophées');
  // Avant le 26 décembre (J+5 de la première séance), le trophée Blind test n'est pas montré.
  jour = 25; await p.reload(); await entrer(p); await p.waitForTimeout(500); if (await p.$('[data-cer="passer"]')) { await p.click('[data-cer="passer"]'); await p.waitForTimeout(300); }
  await p.click('#plJ .pl-tuile[data-e="q"]'); await p.waitForTimeout(200);
  t(await p.locator('#plJ .pl-tuile[data-e="c"]').count() === 1 && await p.locator('#plJ .pl-tuile[data-e="qq"]').count() === 1 && !(await p.locator('#plJ .pl-tuile[data-e="b"]').count()), 'le 25 : questions et Pharmadoku, le blind test attend le 26');
  jour = 31; trophee = false; await ctx.close();
  // Déroulé animé du 31 : plans dans l'ordre, certificat tamponné puis lauréat, musique calée sur l'accord final.
  const c2 = await b.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' });
  jour = 31; p = await ouvrir(c2, 'Sirop'); await p.waitForSelector('.pl-cer.anime'); const t0 = Date.now();
  const vus = []; let tampon = false, laur = false, son = null;
  while (await p.$('.pl-cer') && Date.now() - t0 < 80000) {
    const e = await p.evaluate(() => { const b = document.querySelector('.pl-cer .pl-px .pl-cer-t b'); return { b: b ? b.textContent : '', tp: Boolean(document.querySelector('.pl-tampon.pose')), lr: Boolean(document.querySelector('.pl-laur.vu')) }; }).catch(() => ({}));
    if (e.b && vus[vus.length - 1] !== e.b) vus.push(e.b);
    if (e.tp) tampon = true; if (e.lr && tampon) laur = true;
    if (!son && Date.now() - t0 > 6000) { await p.click('[data-cer="son"]'); son = await p.waitForFunction(() => { const a = document.querySelector('.pl-cer .pl-son-a'); return a && !a.paused && a.currentTime > 1 ? a.currentTime : false; }, null, { timeout: 6000 }).then(x => x.jsonValue()).catch(() => 0); son = { lu: son, ecoule: (Date.now() - t0) / 1000 }; }
    await p.waitForTimeout(250);
  }
  const duree = (Date.now() - t0) / 1000;
  t(vus.join(' > ') === 'La grande finale > Les fins limiers > Les brigades > Les joueurs > La coupe de Noël en Pharmaco > Toute la promotion > Merci à toutes et à tous', 'animé : plans dans l\'ordre (' + vus.join(' > ') + ')');
  t(tampon && laur, 'animé : certificat tamponné, puis lauréat');
  t(son && son.lu && Math.abs((117 - duree) + son.ecoule - son.lu) < 3, 'animé : la musique finit sur son accord final (lue à ' + (son && Number(son.lu).toFixed(1)) + ' s, scène de ' + duree.toFixed(1) + ' s)');
  t(duree > 25 && duree < 70, 'animé : durée ' + duree.toFixed(1) + ' s');
  await c2.close();
  await b.close(); srv.close(); console.log((n - err.length) + ' / ' + n + ' contrôles' + (err.length ? '\nECHECS : ' + err.join('\n') : ''));
})();
