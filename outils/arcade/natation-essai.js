// Banc propre au meeting du bain-marie : un nageur automatique dispute de vraies courses dans Chromium par de vrais évènements (doigt, souris, clavier),
// avec captures, contrôle du résultat rendu à la salle et de l'arrêt. Complète outils/essai-arcade-jeu.js.
// Usage : node outils/arcade/natation-essai.js <dossier des captures> [tel|ordi] [niveaux : 1,2,3]   (les courses d'un appareil se jouent en parallèle)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), OUT = path.resolve(process.argv[2] || '.'), QUI = process.argv[3] === 'ordi' ? 'ordi' : 'tel', { chromium } = require('playwright');
const NIV = (process.argv[4] || (QUI === 'tel' ? '1,2,3,4,6,7' : '1,3,4,5,10')).split(',').map(x => x - 1);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', QUI, m); } };
// Dans la page : lance un niveau et le nage par de vrais évènements, d'après le repère que le jeu montre au joueur.
const piloter = ([niveau, type, fiche]) => {
  const z = document.querySelector('#ja-zone'), J = PharmacoArcadeNiveaux.natation, K = J._coeur; window.fin = null; window.fois = 0; window.directs = []; let s, bas = false, leve = 0, der = -9, haut = 0;
  window.arr = J.jouer(z, { niveau, fiche, memoire: {}, espion: e => { s = e; }, onScore: v => window.directs.push(v), onFin: r => { window.fois++; window.fin = r; } }); window.etat = () => s;
  const cv = z.querySelector('canvas'), ev = (t, x, y) => { const q = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: type, button: 0, buttons: 1, clientX: q.left + x / 360 * q.width, clientY: q.top + y / 600 * q.height, bubbles: true, cancelable: true })); };
  const touche = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true })), cl = type === 'clavier'; let kbas = null;
  const appuie = (c, garde) => { if (cl) { if (kbas) touche('keyup', kbas); kbas = c === 'h' ? 'ArrowUp' : c === undefined ? ' ' : c ? 'ArrowRight' : 'ArrowLeft'; touche('keydown', kbas); } else { if (bas) ev('pointerup', 180, 440); ev('pointerdown', c === undefined ? 180 : c ? 280 : 80, 440); } bas = true; leve = garde; der = s.t; };
  const lache = () => { if (cl) { if (kbas) touche('keyup', kbas); kbas = null; } else ev('pointerup', 180, 440); bas = false; leve = 0; }; const depart = performance.now() + (fiche ? 1800 : 900);
  const tic = () => {
    if (!s || s.fini) return; requestAnimationFrame(tic); if (performance.now() < depart) return; const a = K.attendu(s), m = 0.012;
    if (haut && s.t > haut) { haut = 0; ev('pointermove', 180, 400); } if (leve && s.t >= leve) lache();
    if (a.t === 'fiche') { if (!bas) appuie(undefined, s.t + 0.01); } else if (a.t === 'bip') { if (a.dans < -0.25 && s.t - der > 0.3) appuie(undefined, s.t + 0.05); }
    else if (a.t === 'coulee' || a.t === 'mur') { if (a.dans < m && s.t - der > 0.3 && (a.t === 'coulee' || s.LB - s.d < 2)) { if (K.NAGES[s.nages[s.L]].nom === 'dos' && a.t === 'mur' && bas && !cl) lache(), der = s.t; else appuie(undefined, s.t + 0.05); } }
    else if (a.t === 'relais') { if ((s.phase === 'attente' || a.dans < 0.05) && s.t - der > 0.3) appuie(undefined, s.t + 0.05); }
    else if (a.t === 'crawl') { if (a.dans < m) appuie(a.cote, s.t + (s.o2 < 60 ? 0.27 : 0.07)); }
    else if (a.t === 'glisse') { if (a.dans < m) appuie(undefined, 0); } else if (a.t === 'tenir') { if (a.dans < m) lache(); }
    else if (a.t === 'papillon') { if (a.dans < m) { appuie(cl && s.o2 < 60 ? 'h' : undefined, s.t + 0.12); if (!cl && s.o2 < 60) haut = s.t + 0.04; } }
    else if (a.t === 'dos' && cl) { const k = a.bulle > s.doigt + 0.08 ? 'ArrowRight' : a.bulle < s.doigt - 0.08 ? 'ArrowLeft' : null; if (k !== kbas) { if (kbas) touche('keyup', kbas); if (k) touche('keydown', k); kbas = k; } bas = false; }
    else if (a.t === 'dos') { if (!bas) { ev('pointerdown', 180 + a.bulle * 108, 440); bas = true; } ev('pointermove', 180 + a.bulle * 108, 440); }
    else if (a.t === 'libre') { if (!bas) { ev('pointerdown', 180, 440); bas = true; } let but = K.ligneIdeale(s, Math.min(s.LB, s.d + 3.2), 0.95); for (const q of s.meduses) if (q.z > s.d && q.z - s.d < 5 && Math.abs(q.x - but) < 0.95) but = q.x + (but >= q.x ? 1.05 : -1.05); const al = s.o2 < 20 ? 0.2 : Math.sqrt(Math.max(0, ((s.o2 - 6) / Math.max(1, (s.LB - s.d) / 2) + 5) / 18)); const flot = (s.courants.find(c => s.d > c.z0 && s.d < c.z1) || { p: 0 }).p; ev('pointermove', 180 + Math.max(-1, Math.min(1, (but - s.x) * 0.9 - flot / 1.35)) * 108, 520 - al * 210); }
  }; requestAnimationFrame(tic);
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), url = 'http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=natation&muet=1';
  const page = async () => { const p = await b.newPage(QUI === 'tel' ? { viewport: { width: 390, height: 844 }, hasTouch: true } : { viewport: { width: 1280, height: 800 } }); p.on('pageerror', e => ok(false, 'erreur : ' + e.message)); p.on('console', m => { if (m.type() === 'error') ok(false, 'console : ' + m.text()); }); await p.goto(url); await p.waitForFunction(() => window.pret, null, { timeout: 15000 }); return p; };
  const course = async k => {
    const p = await page(), nom = 'niveau ' + (k + 1), type = QUI === 'tel' ? 'touch' : k === 0 || k === 2 || k === 3 ? 'clavier' : 'mouse', photo = x => p.screenshot({ path: path.join(OUT, `natation-${QUI}-n${k + 1}-${x}.png`) }); await p.evaluate(piloter, [k, type, k === 0]); await p.waitForTimeout(600); await photo('fiche');
    const quand = async (f, x) => { await p.waitForFunction(f, null, { timeout: 60000 }).then(() => photo(x), () => ok(false, nom + ' : moment « ' + x + ' » jamais atteint')); };
    await quand(() => etat().phase === 'coulee' || etat().lib && etat().d > 3.5, 'plonge'); await quand(() => etat().phase === 'nage' && etat().d > 13, 'nage'); if (k !== 6 && k !== 9) { await quand(() => etat().phase === 'virage' && etat().minuteur < 0.3 || etat().L > 0, 'virage'); await quand(() => etat().L > 0 && etat().phase === 'nage' && etat().d > 11, 'retour'); }
    await p.waitForFunction(() => etat().fini, null, { timeout: 150000 }).catch(() => ok(false, nom + ' : course pas finie')); await p.waitForTimeout(500); await photo('fin'); await p.waitForFunction(() => window.fin, null, { timeout: 8000 }).catch(() => ok(false, nom + ' : onFin jamais appelé')); await p.waitForTimeout(600);
    const r = await p.evaluate(() => ({ f: window.fin || {}, fois, directs, t: etat().t, cles: PharmacoArcadeNiveaux.natation.stats.map(x => x.cle) })), f = r.f, plaf = 3000 * (1 + k / 2);
    ok(r.fois === 1, nom + ' : onFin appelé une fois (' + r.fois + ')'); ok(typeof f.reussi === 'boolean' && Number.isInteger(f.score) && f.score > 0 && f.score <= plaf, nom + ' : score entier sous le plafond (' + f.score + ')'); ok(!f.reussi || f.score >= 1000 * (1 + k / 2), nom + ' : une réussite vaut au moins la base du niveau');
    ok(r.directs.length > 5 && r.directs.every((v, i) => Number.isInteger(v) && (!i || v >= r.directs[i - 1])) && r.directs[r.directs.length - 1] === f.score, nom + ' : onScore monte sans redescendre et finit sur le score rendu'); ok(f.detail && !/sur 10\b|\/ ?10\b|\u2014/.test(f.detail) && r.cles.every(c => Number.isInteger(f.stats[c])), nom + ' : détail et statistiques');
    ok(f.reussi, nom + ' : un nageur régulier se qualifie (' + f.detail + ')'); console.log(QUI, nom, type, f.reussi ? 'qualifié' : 'éliminé', f.score, 'en', Math.round(r.t) + ' s :', f.detail, JSON.stringify(f.stats)); await p.close();
  };
  const arrets = async () => {
    const p = await page(); await p.evaluate(piloter, [0, 'touch', false]); await p.waitForFunction(() => etat().phase === 'nage', null, { timeout: 20000 }); await p.evaluate(() => arr()); await p.waitForTimeout(1200); ok(await p.evaluate(() => fois) === 0, 'aucun onFin après un arrêt en pleine course');
    await p.evaluate(piloter, [0, 'touch', false]); await p.evaluate(() => { const K = PharmacoArcadeNiveaux.natation._coeur, s = etat(); K.appui(s, 0); s.tp = 1; K.appui(s, 0); for (let i = 0; i < 9000 && !s.fini; i++) K.pas(s, 1 / 60); }); await p.waitForTimeout(400); const passif = await p.evaluate(() => ({ r: etat().reussi, f: etat().fini })); await p.evaluate(() => arr()); await p.waitForTimeout(2400); ok(await p.evaluate(() => fois) === 0, 'aucun onFin après un arrêt pendant le panneau de fin'); ok(passif.f && !passif.r, 'sans rien toucher, la course finit, sans qualification'); await p.close();
  };
  for (let i = 0; i < NIV.length; i += 3) await Promise.all(NIV.slice(i, i + 3).map(course).concat(i ? [] : [arrets()]));
  console.log('natation', QUI, n - ko + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
