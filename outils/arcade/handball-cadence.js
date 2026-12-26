// Cadence de l'attaque placée dans Chromium : images par seconde pendant que le pilote du jeu attend, passe et saute. Mesure de cette machine, pas d'un téléphone.
// La vitesse d'une machine partagée varie d'une minute à l'autre : avec AUTRE=<fichier>, les deux versions passent en alternance et seule leur médiane se compare.
// Usage : [AUTRE=ancien.js] node outils/arcade/handball-cadence.js [niveaux, dès 1 : 8,12] [bridage : 1,4] [profil|passes : 3]   (profil : fonctions les plus coûteuses)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), NV = (process.argv[2] || '8,12').split(',').map(Number), BR = (process.argv[3] || '1,4').split(',').map(Number), PROF = process.argv[4] === 'profil', PASSES = PROF ? 1 : +process.argv[4] || 1, AUTRE = process.env.AUTRE, { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
let version = 0; const BILAN = {};
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(AUTRE && version && /jeux.handball\.js$/.test(f) ? AUTRE : f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  for (let passe = 0; passe < PASSES; passe++) for (const k of NV) for (const br of BR) for (version of AUTRE ? [1, 0] : [0]) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 }), c = await p.context().newCDPSession(p); p.on('pageerror', e => { console.log('KO', e.message); process.exitCode = 1; });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=handball&muet=1'); await p.waitForFunction(() => window.pret);
    await c.send('Emulation.setCPUThrottlingRate', { rate: br }); if (PROF) { await c.send('Profiler.enable'); }
    const lancer = () => p.evaluate(k => { const C = PharmacoArcadeNiveaux.handball._coeur; let s; window.arr = PharmacoArcadeNiveaux.handball.jouer(document.querySelector('#ja-zone'), { niveau: k - 1, fiche: false, memoire: {}, espion: e => { s = e; }, onScore() {}, onFin() {} }); window.pil = setInterval(() => { if (!s || s.fini) return; if (s.ph === 'saut' && s.tp > C.justes(s)[0][0]) C.lacher(s); else if (s.ph === 'sept' && s.tp > 0.6) C.appuyer(s); else if (s.ph === 'jeu' && !s.vol) { if (s.duree > 2.4) C.appuyer(s); else if (s.garde > 0.6) C.passer(s, (s.por + 1) % s.A.length); } }, 30); }, k);
    await lancer(); await p.waitForTimeout(br > 1 ? 6000 : 1500); if (PROF) await c.send('Profiler.start');
    const [ips, pire, js] = await p.evaluate(async () => { const L = []; let a = performance.now(); const d = a; await new Promise(r => { const f = () => { const t = performance.now(); L.push(t - a); a = t; t - d < 4000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); L.sort((x, y) => x - y); return [L.length / 4, L[Math.floor(L.length * 0.95)], 0]; }); void js;
    const px = await p.evaluate(() => document.querySelector('.pj-cv').width); (BILAN[(version ? 'autre version, ' : '') + 'niveau ' + k + ', bridage x' + br] ??= []).push(ips); if (PASSES < 2) console.log('niveau', k, 'bridage x' + br, ':', ips.toFixed(0), 'images/s, 95 % des images sous', pire.toFixed(0), 'ms, dessin large de', px, 'pixels');
    if (PROF) { const { profile } = await c.send('Profiler.stop'), T = {}, dt = profile.timeDeltas, N = {}; profile.nodes.forEach(n => { N[n.id] = n; }); profile.samples.forEach((id, i) => { const n = N[id], q = (n.callFrame.functionName || '(anonyme)') + ':' + n.callFrame.lineNumber; T[q] = (T[q] || 0) + dt[i]; }); const tot = Object.values(T).reduce((x, y) => x + y, 0); console.log(Object.entries(T).sort((x, y) => y[1] - x[1]).slice(0, 16).map(([q, t]) => '   ' + (100 * t / tot).toFixed(1) + ' % ' + q).join('\n')); }
    await p.evaluate(() => { clearInterval(pil); arr(); document.querySelector('#ja-zone').innerHTML = ''; }); await p.close();
  }
  if (PASSES > 1) for (const q in BILAN) { const L = BILAN[q].sort((x, y) => x - y); console.log(q, ': médiane', L[L.length >> 1].toFixed(0), 'images/s (de', L[0].toFixed(0), 'à', L[L.length - 1].toFixed(0) + ')'); }
  await b.close(); srv.close();
})().catch(e => { console.log('KO', String(e).slice(0, 400)); process.exit(1); });
