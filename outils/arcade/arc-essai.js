// Banc propre au tir à l'arc : un archer automatique joue de vrais niveaux dans Chromium par de vrais évènements (doigt, souris, clavier), en temps
// réel, avec captures, contrôle du résultat rendu à la salle, de l'arrêt et d'un appareil lent. Complète outils/essai-arcade-jeu.js.
// Usage : node outils/arcade/arc-essai.js <dossier des captures> [tel|ordi] [niveaux : 1,2,3 | arrets | formats:1,2,3]   (niveaux joués en parallèle, une minute environ)
//         formats : chaque niveau cité est lancé seul, sans rien avant, sur 390 x 664, 390 x 844 en mouvement réduit, 820 x 1180 et 1180 x 820
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), OUT = path.resolve(process.argv[2] || '.'), QUI = process.argv[3] === 'ordi' ? 'ordi' : 'tel', { chromium } = require('playwright');
const QUOI = process.argv[4] || (QUI === 'tel' ? '1,3,6' : '2,4,8'), NIV = /^[\d,]+$/.test(QUOI) ? QUOI.split(',').map(x => x - 1) : [];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', QUI, m); } };
// Dans la page : lance un niveau et le joue par de vrais évènements ; le viseur est mené à la cible comme le ferait un doigt.
const piloter = ([niveau, type, muet]) => {
  const z = document.querySelector('#ja-zone'), J = PharmacoArcadeNiveaux.arc, K = J._coeur, F = K.REG.F; window.fin = null; window.fois = 0; window.directs = []; let s, bas = false, x = 250, y = 420; const cl = type === 'clavier';
  window.arr = J.jouer(z, { niveau, fiche: false, memoire: {}, espion: e => { s = e; }, onScore: v => window.directs.push(v), onFin: r => { window.fois++; window.fin = r; } }); window.etat = () => s;
  const cv = z.querySelector('canvas'), ev = t => { const q = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: type, button: 0, buttons: 1, clientX: q.left + x / 360 * q.width, clientY: q.top + y / 640 * q.height, bubbles: true, cancelable: true })); }, touche = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true }));
  if (muet) return; const poser = () => { bas = true; x = 250; y = 420; if (cl) touche('keydown', ' '); else ev('pointerdown'); }, lever = () => { if (!bas) return; bas = false; if (cl) touche('keyup', ' '); else ev('pointerup'); }, fl = {}, fleche = (k, on) => { if (!!fl[k] === on) return; fl[k] = on; touche(on ? 'keydown' : 'keyup', k); };
  let but = null; const tic = () => {
    if (!s || s.fini) return; requestAnimationFrame(tic); const a = s.phase; if (a !== 'arme' && cl) for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) fleche(k, false);
    if (a === 'pret') { but = null; const L = s.C.filter(c => K.tirable(c) && Math.abs(K.ideal(s, c, 0, 0, 0.8)[0]) < 0.16); if (!bas && s.tp > 0.35 && L.length) poser(); else if (bas && !cl && y < 480) { y += 8; ev('pointermove'); } }
    else if (a === 'arme') {
      if (!but || !K.tirable(but)) but = s.C.filter(K.tirable).sort((p, q) => Math.abs(K.ideal(s, p)[0]) - Math.abs(K.ideal(s, q)[0]))[0]; if (!but) return; const q = K.ideal(s, but), dx = (q[0] - s.ax) * F, dy = (q[1] - s.ay) * F, d = Math.hypot(dx, dy), v = s.vx ? 14 : 9;
      if (cl) { fleche('ArrowLeft', dx < -4); fleche('ArrowRight', dx > 4); fleche('ArrowUp', dy > 4); fleche('ArrowDown', dy < -4); } else if (s.ta > 0.1) { x += Math.max(-v, Math.min(v, dx)); y -= Math.max(-v, Math.min(v, dy)); ev('pointermove'); }
      const b = K.souffle(s); if (d < (cl ? 9 : 4) && b.etat === 1 && Math.abs(b.x) < 0.1 && s.ta > 0.6 || s.ta > 4.6) lever();
    } else if (bas) lever();
  }; requestAnimationFrame(tic);
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), url = 'http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=arc&muet=1';
  const page = async o => { const p = await b.newPage(Object.assign(QUI === 'tel' ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } }, o)); p.on('pageerror', e => { ok(false, 'erreur : ' + String(e.stack).slice(0, 400)); process.exit(1); }); p.on('console', m => { if (m.type() === 'error') ok(false, 'console : ' + m.text()); }); await p.goto(url); await p.waitForFunction(() => window.pret, null, { timeout: 15000 }); return p; };
  const niveau = async k => {
    const p = await page(), nom = 'niveau ' + (k + 1), type = QUI === 'tel' ? 'touch' : k % 2 ? 'mouse' : 'clavier', photo = x => p.screenshot({ path: path.join(OUT, `arc-${QUI}-n${k + 1}-${x}.png`) }); await p.evaluate(piloter, [k, type]);
    const quand = async (f, x) => { await p.waitForFunction(f, null, { timeout: 40000, polling: 'raf' }).then(() => photo(x), () => ok(false, nom + ' : moment « ' + x + ' » jamais atteint')); };
    await quand(() => etat().k === 1 && etat().phase === 'arme' && etat().ta > 0.5, 'arme'); await quand(() => etat().phase === 'vol' && etat().vol.z > 9, 'vol'); await quand(() => etat().phase === 'impact' && etat().tp > 0.3, 'impact');
    await p.waitForFunction(() => etat().phase === 'fin' && etat().tp > 0.7, null, { timeout: 75000 }).catch(() => ok(false, nom + ' : niveau pas fini')); await photo('fin'); await p.waitForFunction(() => window.fin, null, { timeout: 8000 }).catch(() => ok(false, nom + ' : onFin jamais appelé')); await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({ f: window.fin || {}, fois, directs, t: etat().t, total: etat().total, cles: PharmacoArcadeNiveaux.arc.stats.map(x => x.cle) })), f = r.f, plaf = 3000 * (1 + k / 2);
    ok(r.fois === 1, nom + ' : onFin appelé une fois (' + r.fois + ')'); ok(typeof f.reussi === 'boolean' && f.score % 10 === 0 && f.score > 0 && f.score <= plaf, nom + ' : score multiple de 10 sous le plafond (' + f.score + ')'); ok(!f.reussi || f.score >= 1000 * (1 + k / 2), nom + ' : une réussite vaut au moins la base du niveau');
    ok(r.directs.length > 2 && r.directs.every(v => v % 10 === 0) && r.directs[r.directs.length - 1] === f.score, nom + ' : onScore suit et finit sur le score rendu'); ok(f.detail && !/sur 10\b(?! fl)|\/ ?10\b|\u2014/.test(f.detail) && r.cles.every(c => Number.isInteger(f.stats[c])), nom + ' : détail et statistiques entières');
    ok(f.reussi, nom + ' : un archer régulier réussit (' + f.detail + ')'); console.log(QUI, nom, type, f.reussi ? 'réussi' : 'manqué', f.score, 'pour', r.total, 'points en', Math.round(r.t) + ' s :', f.detail, JSON.stringify(f.stats)); await p.close();
  };
  const arrets = async () => {
    const un = async () => {
      // L'arrêt en plein vol, puis pendant le bilan : onFin ne part pas. Personne ne touche : la partie avance seule et se perd.
      const p = await page(); await p.evaluate(piloter, [0, 'touch']); await p.waitForFunction(() => etat().phase === 'vol', null, { timeout: 30000, polling: 'raf' }); await p.evaluate(() => arr()); await p.waitForTimeout(900); ok(await p.evaluate(() => fois) === 0, 'aucun onFin après un arrêt en plein vol');
      await p.evaluate(piloter, [0, 'touch', true]); const seul = await p.evaluate(() => { const K = PharmacoArcadeNiveaux.arc._coeur, s = etat(); for (let i = 0; i < 9000 && s.phase !== 'fin'; i++) K.pas(s, 1 / 30); return { f: s.phase, r: s.reussi, t: s.t }; }); ok(seul.f === 'fin' && !seul.r && seul.t < 80, 'sans aucun geste, le niveau se termine seul, manqué, en ' + Math.round(seul.t) + ' s'); await p.waitForTimeout(300); await p.evaluate(() => arr()); await p.waitForTimeout(1800); ok(await p.evaluate(() => fois) === 0, 'aucun onFin après un arrêt pendant le bilan'); await p.close();
    };
    const deux = async () => {
      // Appareil à 8 images par seconde : le temps du jeu reste le temps réel. Doigt gardé trop longtemps : la corde échappe. Doigt levé trop tôt : la flèche reste.
      const p = await page(); await p.evaluate(piloter, [0, 'touch', true]); const lent = await p.evaluate(async () => { const t0 = performance.now(), s0 = etat().t; let occupe = true; const charge = () => { const t = performance.now(); while (performance.now() - t < 120); if (occupe) setTimeout(charge, 0); }; charge(); await new Promise(r => setTimeout(r, 4000)); occupe = false; const d = (performance.now() - t0) / 1000, j = etat().t - s0; arr(); return j / d; }); ok(lent > 0.88 && lent < 1.12, 'à 8 images par seconde, le jeu suit le temps réel (rapport ' + lent.toFixed(2) + ')');
      await p.evaluate(piloter, [0, 'touch', true]); await p.evaluate(() => { window.EV = (t, x, y) => { const cv = document.querySelector('canvas'), q = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { pointerId: 9, pointerType: 'touch', clientX: q.left + x / 360 * q.width, clientY: q.top + y / 640 * q.height, bubbles: true, cancelable: true })); }; EV('pointerdown', 200, 400); EV('pointermove', 200, 412); }); await p.waitForTimeout(60); await p.evaluate(() => EV('pointerup', 200, 412)); await p.waitForTimeout(300); ok(await p.evaluate(() => etat().k === 0 && etat().phase === 'pret'), 'un doigt levé trop tôt détend l\'arc sans perdre la flèche');
      await p.evaluate(() => { EV('pointerdown', 200, 400); EV('pointermove', 200, 460); }); await p.waitForFunction(() => etat().phase === 'arme' && etat().ta > 4.6, null, { timeout: 9000, polling: 'raf' }); await p.screenshot({ path: path.join(OUT, `arc-${QUI}-tremble.png`) }); await p.waitForFunction(() => etat().phase !== 'arme', null, { timeout: 5000 }).then(() => ok(true, ''), () => ok(false, 'doigt gardé : la corde n\'échappe pas')); await p.evaluate(() => arr()); await p.close();
    };
    const trois = async () => {
      const c = await page({ reducedMotion: 'reduce' }); await c.evaluate(piloter, [4, 'touch']); await c.waitForFunction(() => etat().phase === 'impact' && etat().res.c && etat().tp > 0.2, null, { timeout: 30000, polling: 'raf' }).then(() => ok(true, ''), () => ok(false, 'mouvement réduit : pas de tir réussi')); await c.screenshot({ path: path.join(OUT, `arc-${QUI}-calme.png`) }); await c.evaluate(() => arr()); await c.close();
    };
    await Promise.all([un(), deux(), trois()]);
  };
  const formats = async L => {
    const V = [['664', { width: 390, height: 664 }, {}], ['calme', { width: 390, height: 844 }, { reducedMotion: 'reduce' }], ['ipad', { width: 820, height: 1180 }, {}], ['paysage', { width: 1180, height: 820 }, {}]];
    await Promise.all(V.map(async ([v, viewport, o]) => { const p = await page(Object.assign({ viewport, hasTouch: true, isMobile: v !== 'paysage' }, o)); for (const k of L) { await p.evaluate(piloter, [k, 'touch']); const bon = await p.waitForFunction(() => etat().phase === 'impact' && etat().tp > 0.25, null, { timeout: 20000, polling: 'raf' }).then(() => true, () => false); ok(bon, 'niveau ' + (k + 1) + ' lancé seul, ' + v + ' : une flèche part et arrive'); ok(await p.evaluate(() => { const q = document.querySelector('canvas').getBoundingClientRect(); return q.left >= -1 && q.right <= innerWidth + 1 && q.bottom <= innerHeight + 1; }), 'niveau ' + (k + 1) + ', ' + v + ' : le jeu tient dans l\'écran'); await p.screenshot({ path: path.join(OUT, `arc-f-${v}-n${k + 1}.png`) }); await p.evaluate(() => { arr(); document.querySelector('#ja-zone').innerHTML = ''; }); } await p.close(); }));
  };
  if (QUOI === 'arrets') await arrets(); else if (/^formats:/.test(QUOI)) await formats(QUOI.slice(8).split(',').map(x => x - 1)); else await Promise.all(NIV.map(niveau));
  console.log('arc', QUI, QUOI, n - ko + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
