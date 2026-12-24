// Banc propre au badminton des bouchons : un joueur automatique dispute de vrais niveaux dans Chromium, au doigt, à la souris et au clavier, par de
// vrais évènements, avec captures ; contrôle du résultat rendu à la salle, des gestes, de l'arrêt et du décor perdu. Complète outils/essai-arcade-jeu.js.
// Usage : node outils/arcade/badminton-essai.js <dossier des captures> [tel|ordi|clavier|calme|lent|lieuxa|lieuxb|lieuxc]   (sans second argument : tout, en parallèle)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), OUT = path.resolve(process.argv[2] || '.'), QUI = process.argv[3], { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', QUI, m); } };
// Dans la page : lance un niveau et le joue par des évènements de pointeur ou de clavier, d'après l'état que le jeu prête au banc.
const piloter = ([niveau, type, fiche, passif]) => {
  const z = document.querySelector('#ja-zone'), J = PharmacoArcadeNiveaux.badminton, C = J._coeur; window.fin = null; window.fois = 0; window.directs = []; window.coups = {}; let s;
  window.arr = J.jouer(z, { niveau, fiche, memoire: {}, graine: 11 + niveau, espion: e => { s = e; }, onScore: v => { window.directs.push(v); }, onFin: r => { window.fois++; window.fin = r; } }); window.etat = () => s; const cv = z.querySelector('canvas');
  const ev = (t, x, y) => { const q = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: type, buttons: 1, clientX: q.left + x / 360 * q.width, clientY: q.top + y / 640 * q.height, bubbles: true, cancelable: true })); }, cle = (k, b) => window.dispatchEvent(new KeyboardEvent(b ? 'keydown' : 'keyup', { key: k, bubbles: true }));
  let cote = 0; window.geste = (g, u) => {
    window.coups[g] = (window.coups[g] || 0) + 1;
    if (type === 'cle') { const but = u < -0.3 ? -1 : u > 0.3 ? 1 : 0; for (let i = 0; i < 3 && cote !== but; i++) { const k = cote < but ? 'ArrowRight' : 'ArrowLeft'; cle(k, 1); cle(k, 0); cote += cote < but ? 1 : -1; } const k = { degage: 'ArrowUp', smash: 'ArrowDown', tendu: 't', amorti: ' ' }[g]; cle(k, 1); cle(k, 0); return; }
    const x = 180, y = 430; if (g === 'amorti') { ev('pointerdown', x + u * 90, y); ev('pointerup', x + u * 90, y); return; }
    const dy = g === 'degage' ? -40 : g === 'smash' ? 40 : 0, dx = g === 'tendu' ? (u < 0 ? -50 : 50) : u * 36; ev('pointerdown', x, y); ev('pointermove', x + dx * 0.4, y + dy * 0.4); ev('pointermove', x + dx, y + dy); ev('pointerup', x + dx, y + dy);
  };
  let vu = null, plan = null; clearInterval(window.pilote);
  if (!passif) window.pilote = setInterval(() => {
    if (!s || s.fini || s.ph === 'fiche') return; if (s.ph === 'servN') { if (s.tp > 0.6) window.geste('degage', 0.4); return; } if (!C.enVol(s) || s.pend) return;
    if (vu !== s.v) { vu = s.v; const r = s.pr, T = s.T, alt = s.balles % 3; let g, u; if (!r.bas) { plan = null; return; }
      if (T.mode === 'bacs') { const c = s.cible; g = c.z > 5 ? 'degage' : c.z < 2 ? 'amorti' : r.or ? 'smash' : 'tendu'; u = c.x / (T.largeA - 0.24); } else if (T.mode === 'dictee') { g = s.ordre.type; u = s.ordre.cote * 0.8; } else if (T.mode === 'patron') { g = r.or ? 'smash' : 'tendu'; u = (s.robot.x + s.robot.sens * 0.45) / 2.35; }
      else { g = r.or && r.haut.z > -5 && alt ? 'smash' : ['degage', 'amorti', 'tendu'][alt]; u = (s.O.length > 1 ? 0.05 : s.O[0].x > 0 ? -0.8 : 0.8) - (s.vent || 0) * 0.35; }
      plan = r.dedans ? { g, u, t: (r.or ? r.haut : r.bas).t } : null; }
    if (plan && s.v.t >= plan.t - 0.03) { const p = plan; plan = null; window.geste(p.g, p.u); }
  }, 6);
};
const LIEUX = { lieuxa: [0, 1, 2, 3], lieuxb: [4, 5, 6], lieuxc: [7, 8, 9] };
(async () => {
  if (!QUI) { const L = await Promise.all(['tel', 'ordi', 'clavier', 'calme', 'lent', 'lieuxa', 'lieuxb', 'lieuxc'].map(q => new Promise(r => { const p = require('child_process').spawn(process.execPath, [__filename, OUT, q], { stdio: 'inherit' }); p.on('exit', c => r(c)); }))); process.exit(L.some(c => c) ? 1 : 0); }
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), tel = !/ordi|clavier/.test(QUI);
  const p = await b.newPage(tel ? { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2, reducedMotion: QUI === 'calme' ? 'reduce' : 'no-preference' } : { viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => ok(false, 'erreur : ' + e.message)); p.on('console', m => { if (m.type() === 'error') ok(false, 'console : ' + m.text()); });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=badminton&muet=1'); await p.waitForFunction(() => window.pret, null, { timeout: 10000 });
  const cap = nom => p.screenshot({ path: path.join(OUT, `badminton-${QUI}-${nom}.png`) }), quand = (f, a, t) => p.waitForFunction(f, a, { timeout: t || 30000, polling: 'raf' }).then(() => true, () => false), net = () => p.evaluate(() => { arr(); clearInterval(window.pilote); document.querySelector('#ja-zone').innerHTML = ''; });
  if (LIEUX[QUI]) {
    for (const k of LIEUX[QUI]) { await p.evaluate(piloter, [k, 'touch', false]); const m = 'n' + (k + 1);
      ok(await quand(() => { const s = etat(), C = PharmacoArcadeNiveaux.badminton._coeur; return C.enVol(s) && s.pr.or && !s.pend && s.pr.haut.t - s.v.t < 0.3 * s.T.tv; }), 'lieu ' + (k + 1) + ' : aucun volant haut'); await cap(m + '-anneau');
      ok(await quand(() => { const s = etat(), v = s.v && s.v.de === 0 ? s.v : s.files[s.files.length - 1]; return v && v.t > 0.1 && v.t < 0.4 && v.z > -2; }), 'lieu ' + (k + 1) + ' : aucune frappe'); await cap(m + '-frappe'); if (k === 8) { ok(await quand(() => etat().robot.coup > 0), 'lance-volants jamais touché'); await cap(m + '-touche'); }
      await net(); }
  } else if (QUI === 'lent') {
    // Appareil lent : le temps de jeu suit le temps réel, le décor s'allège seul.
    const c = await p.context().newCDPSession(p); await p.evaluate(piloter, [7, 'touch', false, true]); await p.waitForTimeout(1500); await c.send('Emulation.setCPUThrottlingRate', { rate: 6 }); await p.waitForTimeout(800); const r = await p.evaluate(async () => { const t = performance.now(), a = etat().t; let i = 0; await new Promise(r => { const f = () => { i++; performance.now() - t < 5000 ? requestAnimationFrame(f) : r(); }; f(); }); return [(etat().t - a) / ((performance.now() - t) / 1000), i / 5]; });
    ok(r[0] > 0.93 && r[0] < 1.07, 'temps de jeu : ' + r[0].toFixed(2) + ' fois le temps réel'); console.log('appareil bridé six fois :', r[1].toFixed(0), 'images/s, temps de jeu', r[0].toFixed(2), 'fois le temps réel'); await net();
  } else {
    // La fiche : rien ne bouge tant qu'on n'a pas touché, puis la partie commence.
    await p.evaluate(piloter, [0, 'touch', true, true]); await p.waitForTimeout(900); ok(await p.evaluate(() => etat().ph === 'fiche' && etat().t === 0), 'la fiche retient la partie'); await cap('fiche'); await (tel ? p.touchscreen.tap(195, 560) : p.keyboard.press(' ')); await p.waitForTimeout(300); ok(await p.evaluate(() => etat().ph !== 'fiche'), 'un toucher lance la partie'); await net();
    // Chaque geste est lu pour ce qu'il est, avec son côté.
    if (QUI !== 'clavier') ok(await p.evaluate(() => { const l = PharmacoArcadeNiveaux.badminton._coeur.lire, a = l(2, -40, 180), b = l(-30, 40, 180), c = l(40, 6, 180), d = l(2, 3, 300); return a.type === 'degage' && a.u === 0 && b.type === 'smash' && b.u < -0.5 && c.type === 'tendu' && c.u === 1 && d.type === 'amorti' && d.u > 0.8; }), 'lecture des gestes');
    const [k, type] = QUI === 'tel' ? [2, 'touch'] : QUI === 'ordi' ? [1, 'mouse'] : QUI === 'clavier' ? [3, 'cle'] : [8, 'touch']; await p.evaluate(piloter, [k, type, false]); if (await quand(() => { const s = etat(); return s.pour > 0 && (s.ph === 'point' || (s.T.mode !== 'match' && s.t - s.msgT < 0.4 && s.msgC === 3)); }, null, 70000)) { await p.waitForTimeout(150); await cap('point'); }
    ok(await quand(() => window.fin || etat().fini || etat().ph === 'fin', null, 200000), 'niveau ' + (k + 1) + ' : pas fini en 200 s'); await p.waitForTimeout(500); await cap('fin'); await quand(() => window.fin); const r = await p.evaluate(() => ({ fin: window.fin, fois: window.fois, t: etat().t, directs: window.directs, coups: window.coups })), f = r.fin || {}, coef = 1 + k / 2;
    ok(r.fois === 1, 'onFin une seule fois (' + r.fois + ')'); ok(typeof f.reussi === 'boolean' && Number.isInteger(f.score) && f.score % 10 === 0 && f.score <= 3000 * coef && (!f.reussi || f.score >= 1000 * coef), 'score (' + f.score + ')'); ok(r.directs.every((v, i) => v % 10 === 0 && (!i || v >= r.directs[i - 1])) && r.directs[r.directs.length - 1] === f.score, 'onScore monte et finit sur le score');
    ok(f.detail && !/\/ ?10|sur 10\b|\u2014/.test(f.detail) && ['points', 'smashs', 'amortis', 'parfaits', 'feintes', 'echange'].every(c => Number.isInteger(f.stats[c])), 'détail et statistiques'); ok(Object.keys(r.coups).length >= (k === 8 ? 1 : 2), 'gestes joués : ' + Object.keys(r.coups)); console.log(QUI, 'niveau', k + 1, type, f.reussi ? 'réussi' : 'manqué', f.score, 'points en', Math.round(r.t) + ' s :', f.detail); await net();
    if (QUI === 'calme') { await p.evaluate(piloter, [0, 'touch', false, true]); await p.waitForTimeout(600); await p.evaluate(() => { const c = Object.values(PharmacoArcadeNiveaux.badminton._coeur.PEINTS)[0].fond; c.width = c.width; }); await p.waitForTimeout(2200); ok(await p.evaluate(() => { const c = Object.values(PharmacoArcadeNiveaux.badminton._coeur.PEINTS)[0].fond; return c.getContext('2d').getImageData(300, 900, 1, 1).data[3] > 200; }), 'décor perdu : repeint'); await net(); }
    // Sans rien toucher : la partie se perd toute seule, rien ne se bloque. Puis l'arrêt en plein échange.
    if (QUI === 'tel') { await p.evaluate(piloter, [0, 'touch', false, true]); ok(await quand(() => window.fin, null, 90000) && await p.evaluate(() => !fin.reussi), 'un joueur absent perd, sans blocage'); await net(); }
    await p.evaluate(piloter, [0, 'touch', false]); await quand(() => etat().ph === 'jeu' && etat().ech > 1); await p.evaluate(() => { arr(); clearInterval(pilote); }); const t0 = await p.evaluate(() => etat().t); await p.waitForTimeout(700); ok(await p.evaluate(t => window.fois === 0 && etat().t === t, t0), 'arrêt net en plein échange, sans onFin');
  }
  console.log('badminton', QUI, n - ko + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
