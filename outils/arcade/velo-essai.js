// Banc propre à l'échappée du préparatoire (salle d'arcade) : un coureur automatique dispute de vraies étapes dans Chromium par de vrais évènements
// (doigt, souris, clavier), avec captures, contrôle du résultat rendu à la salle, de l'arrêt, du passage au ralenti et du mouvement réduit.
// Complète outils/essai-arcade-jeu.js. Usage : node outils/arcade/velo-essai.js <dossier des captures> [tel|ordi] [étapes : 1,2,3]   (étapes jouées en parallèle)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), OUT = path.resolve(process.argv[2] || '.'), QUI = process.argv[3] === 'ordi' ? 'ordi' : 'tel', { chromium } = require('playwright');
const NIV = (process.argv[4] || (QUI === 'tel' ? '1,2,3,4,5' : '1,6,7,8,10')).split(',').map(x => x - 1);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', QUI, m); } };
// Dans la page : lance une étape et la court par de vrais évènements, d'après le bon conseil du cœur. type : touch, mouse, clavier ou rien.
const piloter = ([niveau, type, fiche, memoire]) => {
  const z = document.querySelector('#ja-zone'), J = PharmacoArcadeNiveaux.velo, K = J._coeur; window.fin = null; window.fois = 0; window.directs = []; window.mem = memoire || {}; let s, bas = false, att = false; const kb = {};
  window.arr = J.jouer(z, { niveau, fiche, memoire: window.mem, espion: e => { s = e; }, onScore: v => window.directs.push(v), onFin: r => { window.fois++; window.fin = r; } }); window.etat = () => s; const cv = z.querySelector('canvas');
  const ev = (t, x, y, id) => { const q = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { pointerId: id, pointerType: type, button: 0, buttons: 1, clientX: q.left + x / 360 * q.width, clientY: q.top + y / 600 * q.height, bubbles: true, cancelable: true })); };
  const touche = (k, on) => { if (!!kb[k] === on) return; kb[k] = on; window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { key: k, bubbles: true, cancelable: true })); }; if (type === 'rien') return;
  const depart = performance.now() + (fiche ? 1500 : 300); let parti = !fiche;
  const tic = () => {
    if (!s || s.fini) { if (att) type === 'clavier' ? touche(' ', false) : ev('pointerup', 312, 540, type === 'mouse' ? 1 : 2); return; } requestAnimationFrame(tic); if (performance.now() < depart) return;
    if (!parti) { parti = true; if (type === 'clavier') { touche('Enter', true); touche('Enter', false); } else { ev('pointerdown', 180, 460, 1); ev('pointerup', 180, 460, 1); } return; }
    const c = K.conseil(s, {}), x = 180 + 125 * c.x / (s.p.demi - .3), y = 588 - c.u * 250;
    if (type === 'touch') { if (!bas) { ev('pointerdown', x, y, 1); bas = true; } else ev('pointermove', x, y, 1); if (c.att !== att) { att = c.att; ev(att ? 'pointerdown' : 'pointerup', 312, 540, 2); } }
    else if (type === 'mouse') { ev('pointermove', x, y, 1); if (c.att !== att) { att = c.att; ev(att ? 'pointerdown' : 'pointerup', x, y, 1); } }
    else { touche('ArrowLeft', c.x < s.but - .12); touche('ArrowRight', c.x > s.but + .12); touche('ArrowDown', c.u < s.u - .03); touche('ArrowUp', c.u > s.u + .03); touche(' ', c.att); }
  }; requestAnimationFrame(tic);
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), url = 'http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=velo&muet=1';
  const page = async o => { const p = await b.newPage(Object.assign(QUI === 'tel' ? { viewport: { width: 390, height: 844 }, hasTouch: true } : { viewport: { width: 1280, height: 800 } }, o)); p.on('pageerror', e => ok(false, 'erreur : ' + e.message)); p.on('console', m => { if (m.type() === 'error') ok(false, 'console : ' + m.text()); }); await p.goto(url); await p.waitForFunction(() => window.pret, null, { timeout: 15000 }); return p; };
  const etape = async k => {
    const p = await page(), nom = 'étape ' + (k + 1), type = QUI === 'tel' ? 'touch' : k % 2 ? 'mouse' : 'clavier', photo = x => p.screenshot({ path: path.join(OUT, `velo-${QUI}-n${k + 1}-${x}.png`) }); let r;
    // Une étape peut se perdre au sprint, même bien courue : deux essais au plus, et c'est dit.
    for (let essai = 1; essai <= 2; essai++) {
      await p.evaluate(piloter, [k, type, k === 0 && essai === 1]); await p.waitForTimeout(700); if (essai === 1) await photo('depart'); await p.waitForFunction(() => etat().j.z > etat().p.L * .45, null, { timeout: 90000 }).then(() => essai === 1 && photo('milieu'), () => ok(false, nom + ' : mi-course jamais atteinte'));
      await p.waitForFunction(() => etat().fini, null, { timeout: 110000 }).catch(() => ok(false, nom + ' : étape pas finie')); await p.waitForTimeout(1300); await photo('fin'); await p.waitForFunction(() => window.fin, null, { timeout: 9000 }).catch(() => ok(false, nom + ' : onFin jamais appelé')); await p.waitForTimeout(500);
      r = await p.evaluate(() => ({ f: window.fin || {}, fois, directs, t: etat().t, mem: window.mem, cles: PharmacoArcadeNiveaux.velo.stats.map(x => x.cle) })); const f = r.f, plaf = 3000 * (1 + k / 2);
      ok(r.fois === 1, nom + ' : onFin appelé une fois (' + r.fois + ')'); ok(typeof f.reussi === 'boolean' && f.score % 10 === 0 && f.score > 0 && f.score <= plaf, nom + ' : score multiple de 10 sous le plafond (' + f.score + ')'); ok(!f.reussi || f.score >= 1000 * (1 + k / 2), nom + ' : une réussite vaut au moins la base du niveau');
      ok(r.directs.length > 5 && r.directs.every((v, i) => v % 10 === 0 && (!i || v >= r.directs[i - 1])) && r.directs[r.directs.length - 1] === f.score, nom + ' : onScore monte sans redescendre et finit sur le score rendu'); ok(f.detail && !/sur 10\b|\/ ?10\b|\u2014/.test(f.detail) && r.cles.every(c => Number.isInteger(f.stats[c])), nom + ' : détail et statistiques entières'); ok(r.mem.general && Object.keys(r.mem.general).length === 7, nom + ' : classement général tenu dans memoire');
      console.log(QUI, nom, type, f.reussi ? 'réussie' : 'perdue', f.score, 'en', Math.round(r.t) + ' s :', f.detail, JSON.stringify(f.stats)); if (f.reussi) break;
    } ok(r.f.reussi, nom + ' : un coureur avisé réussit en deux essais au plus'); await p.close();
  };
  const divers = async () => {
    const p = await page(); await p.evaluate(piloter, [0, 'touch', false]); await p.waitForFunction(() => etat().j.z > 60, null, { timeout: 20000 }); const enPlace = await p.evaluate(() => Math.abs(etat().j.x - etat().but) < 2.5 && etat().u > 0); ok(enPlace, 'le doigt commande la place et l\'allure'); await p.evaluate(() => arr()); await p.waitForTimeout(900); ok(await p.evaluate(() => fois) === 0, 'aucun onFin après un arrêt en pleine course');
    await p.evaluate(piloter, [0, 'rien', false]); await p.waitForFunction(() => etat().t > .1, null, { timeout: 8000 }); await p.evaluate(() => { const K = PharmacoArcadeNiveaux.velo._coeur, s = etat(); for (let i = 0; i < 20000 && !s.fini; i++) K.unPas(s); }); await p.waitForTimeout(300); const q = await p.evaluate(() => ({ r: etat().reussi, f: etat().fini })); ok(q.f && !q.r, 'sans rien toucher, l\'étape finit, sans réussite'); await p.evaluate(() => arr()); await p.waitForTimeout(5200); ok(await p.evaluate(() => fois) === 0, 'aucun onFin après un arrêt pendant le tableau d\'arrivée');
    // Appareil lent : dix images par seconde environ, la course garde son temps vrai.
    await p.evaluate(piloter, [0, 'rien', false]); await p.waitForFunction(() => etat().t > .1, null, { timeout: 8000 }); const v = await p.evaluate(() => new Promise(r => { const s = etat(), t0 = s.t, a = performance.now(); const f = () => { const d = performance.now(); while (performance.now() - d < 85); if (performance.now() - a < 3000) requestAnimationFrame(f); else r([(s.t - t0) / ((performance.now() - a) / 1000), arr.allege.cran]); }; requestAnimationFrame(f); })); ok(v[0] > .9 && v[0] < 1.1, 'appareil lent : temps vrai gardé (' + v[0].toFixed(2) + ')'); ok(v[1] >= 1, 'appareil lent : le décor s\'allège seul (cran ' + v[1] + ')'); await p.evaluate(() => arr()); await p.close();
    const c = await page({ reducedMotion: 'reduce' }); await c.evaluate(piloter, [0, 'touch', false]); await c.waitForTimeout(2500); await c.screenshot({ path: path.join(OUT, `velo-${QUI}-calme.png`) }); ok(await c.evaluate(() => etat().t > .5), 'mouvement réduit : l\'étape se court'); await c.evaluate(() => arr()); await c.close();
    // Les maillots portés : le doré sur le dos du joueur, le général repris d'une étape à l'autre.
    const m = await page(); await m.evaluate(piloter, [2, 'touch', false, { general: { moi: 0, Bicarbo: 3 }, maillots: { or: 1 } }]); await m.waitForTimeout(2600); await m.screenshot({ path: path.join(OUT, `velo-${QUI}-maillot.png`) }); ok(await m.evaluate(() => etat().bonus.or === true), 'le maillot doré est porté à l\'étape suivante'); await m.evaluate(() => arr()); await m.close();
  };
  await divers(); for (let i = 0; i < NIV.length; i += 5) await Promise.all(NIV.slice(i, i + 5).map(etape));
  console.log('velo', QUI, n - ko + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
