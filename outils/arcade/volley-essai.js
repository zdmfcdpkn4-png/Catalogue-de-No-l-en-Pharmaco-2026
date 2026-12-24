// Banc propre à la coupe des poches : un joueur automatique dispute de vrais matchs dans Chromium, au doigt, à la souris et au clavier, par de
// vrais évènements, avec captures à chaque temps de l'échange ; contrôle du résultat rendu à la salle et de l'arrêt. Complète outils/essai-arcade-jeu.js.
// Usage : node outils/arcade/volley-essai.js <dossier des captures> [tel|ordi|clavier|calme|lieux|lieuxb]   (sans second argument : tout, en parallèle)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), OUT = path.resolve(process.argv[2] || '.'), QUI = process.argv[3], { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', m); } };
// Dans la page : lance un niveau et le joue par des évènements de pointeur ou de clavier, d'après l'état que le jeu prête au banc.
const piloter = ([niveau, type, fiche, passif]) => {
  const z = document.querySelector('#ja-zone'), J = PharmacoArcadeNiveaux.volley, C = J._coeur; window.fin = null; window.fois = 0; window.directs = []; window.vus = {}; let s;
  window.arr = J.jouer(z, { niveau, fiche, memoire: {}, espion: e => { s = e; }, onScore: v => { window.directs.push(v); }, onFin: r => { window.fois++; window.fin = r; } }); window.etat = () => s; const cv = z.querySelector('canvas');
  const ev = (t, x, y) => { const q = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: type, buttons: 1, clientX: q.left + x / 360 * q.width, clientY: q.top + y / 640 * q.height, bubbles: true, cancelable: true })); }, taper = (x, y) => { ev('pointerdown', x, y); ev('pointerup', x, y); }, cle = (k, b) => window.dispatchEvent(new KeyboardEvent(b ? 'keydown' : 'keyup', { key: k, bubbles: true })), espace = () => { cle(' ', 1); cle(' ', 0); };
  let ph = '', vol = null, fait = false; const tenues = {}, tenir = (k, b) => { if (!!tenues[k] !== b) { tenues[k] = b; cle(k, b); } }; clearInterval(window.pilote);
  if (!passif) window.pilote = setInterval(() => {
    if (!s || s.fini || s.ph === 'fiche') return; if (s.ph !== ph || s.vol !== vol) { if (ph === 'recoit' && type !== 'cle') ev('pointerup', 180, 500); ph = s.ph; vol = s.vol; fait = false; for (const k in tenues) tenir(k, false); } window.vus[ph] = 1;
    const r = C.attend(s);
    if (ph === 'recoit') { const c = C.chuteVue(vol); if (Math.abs(vol.b[0]) > 4 || vol.b[2] < -8) return; if (type === 'cle') { tenir('ArrowLeft', s.R.x - c.x > 0.25); tenir('ArrowRight', c.x - s.R.x > 0.25); tenir('ArrowUp', c.z - s.R.z > 0.25); tenir('ArrowDown', s.R.z - c.z > 0.25); } else { const p = C.proj(c.x, 0, c.z); ev(fait || type === 'mouse' ? 'pointermove' : 'pointerdown', p[0], p[1]); fait = true; } }
    else if (r !== null && !fait && r < 0.03) {
      fait = true; const g = s.O[0].x > 0; if (type === 'cle') { if (ph === 'passe') { cle(g ? 'ArrowLeft' : 'ArrowRight', 1); cle(g ? 'ArrowLeft' : 'ArrowRight', 0); } return espace(); }
      if (ph === 'passe') return taper(g ? 70 : 290, 480); if (ph === 'passA') { if (!s.tipA) taper(vol.b[0] * 26 + 180, 260); return; }
      let m = -9, X = 0, Z = 6; for (let x = -3.4; x <= 3.4; x += 0.4) for (let z2 = 3.6; z2 < 7.4; z2 += 0.6) { let v = Math.min(...s.O.filter(o => o.z > 1.2 || ph === 'servN').map(o => Math.hypot(o.x - x, o.z - z2))); if (ph === 'smash' && C.couvert(s, s.b[0] + (x - s.b[0]) * 1.9 / (z2 + 1.9))) v -= 5; if (Math.hypot(x - s.or.x, z2 - s.or.z) < 0.5) v += 1; if (v > m) { m = v; X = x; Z = z2; } }
      const p = C.proj(X, 0, Z); taper(p[0], p[1]);
    }
  }, 8);
};
const LIEUX = { lieux: [0, 2, 3, 4], lieuxb: [5, 6, 7, 8] };
(async () => {
  if (!QUI) { const L = await Promise.all(['tel', 'ordi', 'clavier', 'calme', 'lieux', 'lieuxb'].map(q => new Promise(r => { const p = require('child_process').spawn(process.execPath, [__filename, OUT, q], { stdio: 'inherit' }); p.on('exit', c => r(c)); }))); process.exit(L.some(c => c) ? 1 : 0); }
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), tel = !/ordi|clavier/.test(QUI);
  const p = await b.newPage(tel ? { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2, reducedMotion: QUI === 'calme' ? 'reduce' : 'no-preference' } : { viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => ok(false, QUI + ' erreur : ' + e.message)); p.on('console', m => { if (m.type() === 'error') ok(false, QUI + ' console : ' + m.text()); });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=volley&muet=1'); await p.waitForFunction(() => window.pret, null, { timeout: 10000 });
  const cap = nom => p.screenshot({ path: path.join(OUT, `volley-${QUI}-${nom}.png`) }), quand = (f, a, t) => p.waitForFunction(f, a, { timeout: t || 60000, polling: 'raf' }).then(() => true, () => false), net = () => p.evaluate(() => { arr(); clearInterval(window.pilote); document.querySelector('#ja-zone').innerHTML = ''; });
  if (LIEUX[QUI]) {
    // Chaque lieu en pleine action : réception, puis smash face au contre.
    for (const k of LIEUX[QUI]) { await p.evaluate(piloter, [k, 'touch', false]); ok(await quand(() => etat().ph === 'recoit' && etat().vol.t > etat().vol.T * 0.6), 'lieu ' + (k + 1) + ' : pas de réception'); await cap('n' + (k + 1) + '-reception'); ok(await quand(() => etat().ph === 'smash' && etat().vol.t > etat().vol.T - 0.16), 'lieu ' + (k + 1) + ' : pas de smash'); await cap('n' + (k + 1) + '-smash');
      // Au premier lieu de chaque lot : la hauteur du service et le contre, s'ils se présentent.
      if (k === 3 || k === 6) { if (await quand(() => etat().ph === 'servN' && etat().vol.t > etat().vol.T - 0.3, null, 25000)) await cap('n' + (k + 1) + '-service'); if (await quand(() => etat().saute, null, 25000)) { await p.waitForTimeout(60); await cap('n' + (k + 1) + '-contre'); } }
      await net(); }
  } else {
    // La fiche : rien ne bouge tant qu'on n'a pas touché, puis le match part.
    await p.evaluate(piloter, [0, 'touch', true, true]); await p.waitForTimeout(900); ok(await p.evaluate(() => etat().ph === 'fiche' && etat().t === 0), QUI + ' : la fiche retient le match'); await cap('fiche'); await (tel ? p.touchscreen.tap(195, 500) : p.keyboard.press(' ')); await p.waitForTimeout(300); ok(await p.evaluate(() => etat().ph !== 'fiche'), QUI + ' : un toucher lance le match'); await net();
    for (const [k, type] of QUI === 'tel' ? [[3, 'touch']] : QUI === 'ordi' ? [[1, 'mouse']] : QUI === 'clavier' ? [[0, 'cle']] : [[7, 'touch']]) {
      await p.evaluate(piloter, [k, type, false]); const nom = 'n' + (k + 1) + '-' + type; if (await quand(() => etat().ph === 'passe' && etat().vol.t > etat().vol.T - 0.25)) await cap(nom + '-passe'); if (await quand(() => etat().ph === 'point' && etat().gagnant > 0 && etat().tp > 0.12)) await cap(nom + '-point');
      ok(await quand(() => window.fin || etat().fini, null, 240000), QUI + ' niveau ' + (k + 1) + ' : match pas fini en 4 min'); await p.waitForTimeout(500); await cap(nom + '-fin'); await quand(() => window.fin); const r = await p.evaluate(() => ({ fin: window.fin, fois: window.fois, t: etat().t, directs: window.directs, vus: window.vus, pour: etat().pour, contre: etat().contre })), f = r.fin || {}, plafond = 3000 * (1 + k / 2);
      ok(r.fois === 1, QUI + ' niveau ' + (k + 1) + ' : onFin une seule fois (' + r.fois + ')'); ok(typeof f.reussi === 'boolean' && Number.isInteger(f.score) && f.score % 10 === 0 && f.score <= plafond && (!f.reussi || f.score >= 1000 * (1 + k / 2)), QUI + ' niveau ' + (k + 1) + ' : score (' + f.score + ')'); ok(r.directs.every((v, i) => v % 10 === 0 && (!i || v >= r.directs[i - 1])) && r.directs[r.directs.length - 1] === f.score, QUI + ' niveau ' + (k + 1) + ' : onScore monte et finit sur le score (' + r.directs + ')');
      ok(f.detail && !/\/ ?10|sur 10|\u2014/.test(f.detail) && ['points', 'smashs', 'feintes', 'contres', 'parfaits', 'serie'].every(c => Number.isInteger(f.stats[c])), QUI + ' niveau ' + (k + 1) + ' : détail et statistiques'); ok(r.vus.recoit && r.vus.passe && r.vus.smash, QUI + ' niveau ' + (k + 1) + ' : les trois temps joués (' + type + ')'); console.log(QUI, 'niveau', k + 1, type, f.reussi ? 'gagné' : 'perdu', f.score, 'points en', Math.round(r.t) + ' s :', f.detail); await p.evaluate(() => { clearInterval(window.pilote); document.querySelector('#ja-zone').innerHTML = ''; });
    }
    // Le décor gardé en mémoire est vidé en pleine partie, comme par un navigateur à court de mémoire : il est repeint en moins de deux secondes.
    if (QUI === 'calme') { await p.evaluate(piloter, [0, 'touch', false, true]); await p.waitForTimeout(600); await p.evaluate(() => { const c = PharmacoArcadeNiveaux.volley._coeur.PEINTS.gymnase.fond; c.width = c.width; }); await p.waitForTimeout(2100); ok(await p.evaluate(() => { const c = PharmacoArcadeNiveaux.volley._coeur.PEINTS.gymnase.fond; return c.getContext('2d').getImageData(300, 900, 1, 1).data[3] > 200; }), 'décor perdu : repeint'); await net(); }
    // Sans rien toucher : le match se perd tout seul, rien ne se bloque. Puis l'arrêt en plein échange.
    if (/tel|ordi/.test(QUI)) { await p.evaluate(piloter, [0, 'touch', false, true]); ok(await quand(() => window.fin, null, 90000) && await p.evaluate(() => !fin.reussi), QUI + ' : un joueur absent perd le match, sans blocage'); }
    await p.evaluate(piloter, [0, 'touch', false]); await quand(() => etat().ph === 'smash'); await p.evaluate(() => { arr(); clearInterval(pilote); }); const t0 = await p.evaluate(() => etat().t); await p.waitForTimeout(900); ok(await p.evaluate(t => window.fois === 0 && etat().t === t, t0), QUI + ' : arrêt net en plein échange, sans onFin');
  }
  console.log('volley', QUI, n - ko + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
