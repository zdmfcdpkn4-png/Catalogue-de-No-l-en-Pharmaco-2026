// Banc propre au tournoi de paillasse : un joueur automatique dispute de vrais matchs dans Chromium (doigt, puis souris et clavier),
// avec captures en plein échange, contrôle du résultat rendu à la salle et de l'arrêt. Complète outils/essai-arcade-jeu.js.
// Usage : node outils/arcade/tennis-essai.js <dossier des captures>
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), OUT = path.resolve(process.argv[2] || '.'), { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', m); } };
// Dans la page : lance un niveau et pilote la spatule par de vrais évènements de pointeur, d'après l'état que le jeu prête au banc.
const piloter = ([niveau, type, fiche]) => {
  const z = document.querySelector('#ja-zone'), J = PharmacoArcadeNiveaux.tennis, C = J._coeur; window.fin = null; window.fois = 0; window.directs = [];
  let s; window.arr = J.jouer(z, { niveau, fiche, memoire: {}, espion: e => { s = e; }, onScore: v => { window.directs.push(v); }, onFin: r => { window.fois++; window.fin = r; } });
  const cv = z.querySelector('canvas'), ev = (t, x, y) => { const q = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: type, buttons: 1, pressure: 0.5, clientX: q.left + (180 + (x - 180) * (0.8 + 0.2 * (y - 14) / 484)) / 360 * q.width, clientY: q.top + (y + 26 + (type === 'touch' ? 34 : 0)) / 586 * q.height, bubbles: true, cancelable: true })); };
  window.etat = () => s; let vue = null, pose = false; const depart = performance.now() + (fiche ? 1200 : 0);   // la fiche des règles reste le temps d'une capture
  clearInterval(window.pilote); window.pilote = setInterval(() => {
    if (!s || s.fini || performance.now() < depart) return;
    if (!pose) { ev('pointerdown', 180, 456); pose = true; return; }
    if (s.phase === 'curseur') { if (Math.abs(s.curseur.x - 270) < 8) { ev('pointerup', s.pj.x, s.pj.y); ev('pointerdown', s.pj.x, s.pj.y); } return; }
    const b = s.balle;
    if (b && b.par === 1) {
      if (vue !== b) { vue = b; if (s.T.lob && s.ad.maison > 170) window.cle('l'); else if (s.T.amorti && s.ad.maison < 95 && Math.random() < 0.5) window.cle('a'); }
      const p = C.planifier(s, b, 0, s.pj, C.VJ, 1, 1, 0, b.type === 'lift' || s.arme === 'amorti' ? 410 : 456);
      if (p) ev('pointermove', p.x - (s.ad.x < 180 ? 1 : -1) * 16, p.y);
    } else ev('pointermove', 180, 456);
  }, 16);
  window.cle = k => { for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true })); };
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  for (const [qui, opt, type] of [['tel', { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 }, 'touch'], ['ordi', { viewport: { width: 1280, height: 800 } }, 'mouse']]) {
    const p = await b.newPage(opt); p.on('pageerror', e => ok(false, qui + ' erreur : ' + e.message)); p.on('console', m => { if (m.type() === 'error') ok(false, qui + ' console : ' + m.text()); });
    await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=tennis&muet=1'); await p.waitForFunction(() => window.pret, null, { timeout: 10000 });
    for (const k of qui === "tel" ? [0, 2, 7] : [3, 5]) {
      await p.evaluate(piloter, [k, type, k === 0]);
      if (k === 0) { await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, `tennis-${qui}-fiche.png`) }); }
      await p.waitForFunction(() => { const s = etat(); return s && s.balle && s.echange >= 2 && s.balle.seg === 1 && s.balle.t > 0.25; }, null, { timeout: 60000 }).catch(() => ok(false, qui + ' niveau ' + (k + 1) + ' : pas d\'échange en 60 s'));
      await p.screenshot({ path: path.join(OUT, `tennis-${qui}-n${k + 1}-echange.png`) });
      await p.waitForFunction(() => window.fin, null, { timeout: 240000 }).catch(() => ok(false, qui + ' niveau ' + (k + 1) + ' : match pas fini en 4 min'));
      const r = await p.evaluate(() => ({ fin: window.fin, fois: window.fois, t: etat().t, journal: etat().journal, directs: window.directs }));
      const f = r.fin || {}, plafond = 3000 * (1 + k / 2);
      ok(r.directs.length === r.journal.length && r.directs.every(v => Number.isInteger(v) && v % 10 === 0) && r.directs[r.directs.length - 1] === f.score, qui + ' niveau ' + (k + 1) + ' : onScore à chaque point, et le dernier vaut le score final (' + r.directs + ')');
      ok(r.fois === 1, qui + ' niveau ' + (k + 1) + ' : onFin appelé une fois (' + r.fois + ')');
      ok(typeof f.reussi === 'boolean' && Number.isInteger(f.score) && f.score % 10 === 0 && f.score >= 0 && f.score <= plafond, qui + ' niveau ' + (k + 1) + ' : score multiple de 10 sous le plafond (' + f.score + ')');
      ok(f.detail && !/\/ ?10|sur 10|\u2014/.test(f.detail) && f.stats && ['points', 'aces', 'amortis', 'lobs', 'volees', 'echange'].every(c => Number.isInteger(f.stats[c])), qui + ' niveau ' + (k + 1) + ' : détail et statistiques');
      console.log(qui, 'niveau', k + 1, f.reussi ? 'gagné' : 'perdu', f.score, 'points en', Math.round(r.t) + ' s :', f.detail, JSON.stringify(f.stats));
      await p.evaluate(() => { clearInterval(window.pilote); document.querySelector('#ja-zone').innerHTML = ''; });
    }
    // Arrêt en plein match, puis pendant le panneau de fin : onFin ne doit plus être appelé.
    await p.evaluate(piloter, [0, type, false]); await p.waitForTimeout(1500); await p.evaluate(() => { arr(); clearInterval(pilote); }); await p.waitForTimeout(1500);
    ok(await p.evaluate(() => window.fois) === 0, qui + ' : aucun onFin après un arrêt en plein match');
    await p.evaluate(piloter, [0, type, false]); await p.waitForFunction(() => etat() && etat().fini, null, { timeout: 120000 }); await p.waitForTimeout(300); await p.evaluate(() => { arr(); clearInterval(pilote); }); await p.waitForTimeout(2000);
    ok(await p.evaluate(() => window.fois) === 0, qui + ' : aucun onFin après un arrêt pendant le panneau de fin');
    // Au clavier : la spatule bouge, A arme l'amorti.
    if (qui === 'ordi') {
      await p.evaluate(() => { const z = document.querySelector('#ja-zone'); let s; window.arr = PharmacoArcadeNiveaux.tennis.jouer(z, { niveau: 1, fiche: false, memoire: {}, espion: e => { s = e; }, onFin: () => { } }); window.etat = () => s; });
      await p.mouse.move(5, 5); const x0 = await p.evaluate(() => etat().pj.x); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(400); await p.keyboard.up('ArrowLeft'); await p.keyboard.press('a');
      const q = await p.evaluate(() => [etat().pj.x, etat().arme]); ok(q[0] < x0 - 40 && q[1] === 'amorti', 'clavier : flèche gauche et touche A (' + q + ')');
      await p.screenshot({ path: path.join(OUT, 'tennis-ordi-clavier.png') }); await p.evaluate(() => arr());
    }
    await p.close();
  }
  console.log('tennis', n - ko + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
