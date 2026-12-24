// Banc propre au sprint du couloir : un coureur automatique joue de vrais niveaux dans Chromium par de vrais évènements (doigt, souris, clavier),
// avec captures (saut, glissade, chute, fin), contrôle du résultat rendu à la salle et de l'arrêt. Complète outils/essai-arcade-jeu.js.
// Usage : node outils/arcade/haies-essai.js <dossier des captures> [tel|ordi|calme] [niveaux : 1,2,3]   (quatre niveaux joués en parallèle)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), OUT = path.resolve(process.argv[2] || '.'), QUI = process.argv[3] || 'tel', TEL = QUI !== 'ordi', { chromium } = require('playwright');
const NIV = (process.argv[4] || (QUI === 'tel' ? '1,3,5,10' : QUI === 'ordi' ? '2,4,7,9' : '1,6,8')).split(',').map(x => x - 1);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', QUI, m); } };
// Dans la page : le geste conseillé par le cœur, rendu par des évènements ; une chute voulue au quatrième obstacle, un salto sur les grands sauts pairs.
const piloter = ([niveau, type, fiche]) => {
  const z = document.querySelector('#ja-zone'), A = PharmacoArcadeNiveaux.haies, K = A._coeur; window.fin = null; window.fois = 0; window.directs = [];
  window.arr = A.jouer(z, { niveau, fiche, memoire: {}, onScore: v => window.directs.push(v), onFin: r => { window.fois++; window.fin = r; } }); const s = window.etat = window.arr.partie; if (type === 'passif') return;
  const cv = z.querySelector('canvas'), q = () => cv.getBoundingClientRect(), ev = (t, id, x) => cv.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: type, button: 0, buttons: 1, clientX: q().left + x / 360 * q().width, clientY: q().top + .85 * q().height, bubbles: true, cancelable: true }));
  const touche = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true })), cl = type === 'clavier', bas = {}, G = { saut: [' ', 5, 280], glisse: ['ArrowDown', 6, 80] };
  const lache = g => { if (!bas[g]) return; bas[g] = 0; cl ? touche('keyup', G[g][0]) : ev('pointerup', G[g][1], G[g][2]); }, appuie = (g, d) => { lache(g); cl ? touche('keydown', G[g][0]) : ev('pointerdown', G[g][1], G[g][2]); bas[g] = s.t + d; };
  let vu = null, tour = 0; const depart = performance.now() + (fiche ? 1500 : 0);
  const tic = () => {
    if (s.fini) return; requestAnimationFrame(tic); if (performance.now() < depart) return; if (fiche && !s.t) { if (!vu) { vu = 1; cl ? (touche('keydown', ' '), touche('keyup', ' ')) : (ev('pointerdown', 5, 280), ev('pointerup', 5, 280)); } return; }
    for (const g in bas) if (bas[g] && s.t >= bas[g]) lache(g); if (tour && s.t >= tour) { tour = 0; if (!s.sol) appuie('saut', .05); }
    const c = K.conseil(s, false); if (!c || c.o === vu || c.o.i === 3 || s.arret > 0 || c.dans > .012) return; vu = c.o; if (c.t === 'glisse') { lache('saut'); appuie('glisse', .3); } else { lache('glisse'); appuie('saut', c.grand ? .36 : .05); if (c.grand && c.o.i % 2 === 0) tour = s.t + .4; }
  }; requestAnimationFrame(tic);
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), url = 'http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=haies&muet=1';
  const page = async () => { const p = await b.newPage(Object.assign(TEL ? { viewport: { width: 390, height: 844 }, hasTouch: true } : { viewport: { width: 1280, height: 800 } }, QUI === 'calme' ? { reducedMotion: 'reduce' } : {})); p.on('pageerror', e => ok(false, 'erreur : ' + e.message)); p.on('console', m => { if (m.type() === 'error') ok(false, 'console : ' + m.text()); }); await p.goto(url); await p.waitForFunction(() => window.pret, null, { timeout: 15000 }); return p; };
  const niveau = async k => {
    const p = await page(), nom = 'niveau ' + (k + 1), type = TEL ? 'touch' : k % 2 ? 'clavier' : 'mouse', photo = x => p.screenshot({ path: path.join(OUT, `haies-${QUI}-n${k + 1}-${x}.png`) }); await p.evaluate(piloter, [k, type, k === NIV[0]]); if (k === NIV[0]) { await p.waitForTimeout(900); await photo('fiche'); }
    const quand = async (f, x, t) => { await p.waitForFunction(f, null, { timeout: t || 60000 }).then(() => photo(x), () => ok(false, nom + ' : moment « ' + x + ' » jamais atteint')); };
    await quand(() => etat.i >= 1 && !etat.sol && etat.y > 40, 'saut'); await quand(() => etat.arret > .3 && etat.arret < .6, 'chute'); if (k > 1) await quand(() => etat.i > 4 && etat.glisse, 'glisse'); await quand(() => etat.x > .55 * etat.p.long && etat.arret <= 0, 'milieu');
    await p.waitForFunction(() => etat.fini, null, { timeout: 90000 }).catch(() => ok(false, nom + ' : pas fini')); await p.waitForTimeout(500); await photo('fin'); await p.waitForFunction(() => window.fin, null, { timeout: 8000 }).catch(() => ok(false, nom + ' : onFin jamais appelé')); await p.waitForTimeout(500);
    const r = await p.evaluate(() => ({ f: window.fin || {}, fois, directs, t: etat.t, ch: etat.L.filter(o => o.touche).map(o => o.i + o.k), cles: PharmacoArcadeNiveaux.haies.stats.map(x => x.cle) })), f = r.f, co = 1 + k / 2;
    ok(r.fois === 1, nom + ' : onFin appelé une fois (' + r.fois + ')'); ok(typeof f.reussi === 'boolean' && f.score % 10 === 0 && f.score > 0 && f.score <= 3000 * co, nom + ' : score multiple de 10 sous le plafond (' + f.score + ')'); ok(!f.reussi || f.score >= 1000 * co, nom + ' : une réussite vaut au moins la base du niveau');
    ok(r.directs.length > 5 && r.directs.every((v, i) => v % 10 === 0 && (!i || v >= r.directs[i - 1])) && r.directs[r.directs.length - 1] === f.score, nom + ' : onScore monte sans redescendre et finit sur le score rendu'); ok(f.detail && !/sur 10\b|\/ ?10\b|\u2014/.test(f.detail) && r.cles.every(c => Number.isInteger(f.stats[c])), nom + ' : détail et statistiques');
    ok(f.reussi, nom + ' : un coureur régulier livre à l\'heure (' + f.detail + ')'); ok(r.ch.length <= 3, nom + ' : trois chutes au plus, dont une voulue (' + r.ch + ')'); console.log(QUI, nom, type, f.reussi ? 'livré' : 'manqué', f.score, 'en', Math.round(r.t) + ' s :', f.detail, JSON.stringify(f.stats)); await p.close();
  };
  const arrets = async () => {
    const p = await page(); await p.evaluate(piloter, [0, 'passif', false]); ok(await p.evaluate(() => etat.x === 0 && etat.attente > 0), 'il attend le signal'); await p.waitForTimeout(2800); ok(await p.evaluate(() => etat.x > 100), 'il court tout seul après le signal'); await p.evaluate(() => arr()); await p.waitForTimeout(400); const x = await p.evaluate(() => etat.x); await p.waitForTimeout(600); ok(await p.evaluate(() => etat.x) === x && await p.evaluate(() => fois) === 0, 'arrêt net, sans onFin');
    await p.evaluate(piloter, [0, 'passif', false]); await p.evaluate(() => { const K = PharmacoArcadeNiveaux.haies._coeur; for (let i = 0; i < 9000 && !etat.fini; i++) K.pas(etat, 1 / 60); }); await p.waitForTimeout(300); ok(await p.evaluate(() => etat.fini && !etat.reussi), 'sans rien toucher, le niveau finit et n\'est pas réussi'); await p.evaluate(() => arr()); await p.waitForTimeout(2200); ok(await p.evaluate(() => fois) === 0, 'aucun onFin après un arrêt pendant le panneau de fin'); await p.close();
  };
  await Promise.all(NIV.map(niveau).concat(arrets())); console.log('haies', QUI, n - ko + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
