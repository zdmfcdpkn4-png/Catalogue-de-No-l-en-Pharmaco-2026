// Cadence du biathlon dans Chromium : images par seconde pendant qu'un pilote patine (la boucle recommence sans fin) ou tire. Mesure de cette machine, pas d'un téléphone.
// La vitesse d'une machine partagée varie d'une minute à l'autre : avec AUTRE=<fichier>, les deux versions passent en alternance et seule leur médiane se compare.
// AUTRE doit avoir la même commande que la version courante (attendu).
// Usage : [AUTRE=ancien.js] node outils/arcade/biathlon-cadence.js [niveaux, dès 1, suivis de t pour le tir : 1,5,1t] [bridage : 1,4] [profil|passes : 3]
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), NV = (process.argv[2] || "1,3,5,7,1t,2t").split(','), BR = (process.argv[3] || '4').split(',').map(Number), PROF = process.argv[4] === 'profil', PASSES = PROF ? 1 : +process.argv[4] || 1, AUTRE = process.env.AUTRE, { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
let version = 0; const BILAN = {};
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(AUTRE && version && /jeux.biathlon\.js$/.test(f) ? AUTRE : f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch();
  for (let passe = 0; passe < PASSES; passe++) for (const k of NV) for (const br of BR) for (version of AUTRE ? [1, 0] : [0]) {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 }), c = await p.context().newCDPSession(p); p.on('pageerror', e => { console.log('KO', e.message); process.exitCode = 1; });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=biathlon&muet=1'); await p.waitForFunction(() => window.pret);
    await c.send('Emulation.setCPUThrottlingRate', { rate: br }); if (PROF) { await c.send('Profiler.enable'); }
    const lancer = () => p.evaluate(([k, tir]) => {
      const J = PharmacoArcadeNiveaux.biathlon, C = J._coeur; let s, g = 0; window.arr = J.jouer(document.querySelector('#ja-zone'), { niveau: k - 1, fiche: false, memoire: {}, graine: 7, espion: e => { s = e; }, onScore() {}, onFin() {} });
      // Le pilote fait ce que le jeu attend, sans écran ; la boucle recommence avant le pas de tir.
      const ski = () => { const T = C.ici(s), a = C.attendu(s); if (a.t === 'virage' || a.t === 'tenirV') { if (!s.tenu) C.presser(s, 0); s.tenu = true; s.doigt = C.lire(T, T.tr, s.d + 1.5) / C.REG.doigt; } else if (a.t === 'lacher' || a.t === 'sortir') { if (a.dans < 0.03) C.relacher(s); } else if (a.t === 'poser' || a.t === 'entrer') { if (a.dans < 0.03 && !s.oeuf) C.presser(s, 0); } else if (a.dans < 0.02) { C.presser(s, a.cote || 0); C.relacher(s); } }; s.tp = 1; C.presser(s); while (g++ < 30000 && (tir ? s.phase !== 'tir' : s.phase !== 'ski' || s.d < 14)) { if (s.phase === 'ski') ski(); C.pas(s, 1 / 60); }
      window.pil = setInterval(() => { if (tir) { const q = s.st; q.tt = Math.min(q.tt, 5); q.tirs = 2; if (q.apnee ? q.ta > 0.7 : false) C.relacher(s); else if (!q.apnee) C.presser(s); C.viser(s, 9 * Math.sin(performance.now() / 400), 0); q.res = [{ e: 0.2 }, 0, 0, 0, 0]; } else { if (s.d > C.ici(s).L - 32) { C.reprendre(s, 0); s.d = 14; } s.pouls = Math.min(s.pouls, 150); s.t = Math.min(s.t, 30); ski(); } }, 20);
    }, [parseInt(k), /t/.test(k)]);
    await lancer(); await p.waitForTimeout(br > 1 ? 6000 : 1500); if (PROF) await c.send('Profiler.start');
    const [ips, pire, js] = await p.evaluate(async () => { const L = []; let a = performance.now(); const d = a; await new Promise(r => { const f = () => { const t = performance.now(); L.push(t - a); a = t; t - d < 4000 ? requestAnimationFrame(f) : r(); }; requestAnimationFrame(f); }); L.sort((x, y) => x - y); return [L.length / 4, L[Math.floor(L.length * 0.95)], 0]; }); void js;
    const px = await p.evaluate(() => document.querySelector('.pj-cv').width); (BILAN[(version ? 'autre version, ' : '') + 'niveau ' + k + ', bridage x' + br] ??= []).push(ips); if (PASSES < 2) console.log('niveau', k, 'bridage x' + br, ':', ips.toFixed(0), 'images/s, 95 % des images sous', pire.toFixed(0), 'ms, dessin large de', px, 'pixels');
    if (PROF) { const { profile } = await c.send('Profiler.stop'), T = {}, dt = profile.timeDeltas, N = {}; profile.nodes.forEach(n => { N[n.id] = n; }); profile.samples.forEach((id, i) => { const n = N[id], q = (n.callFrame.functionName || '(anonyme)') + ':' + n.callFrame.lineNumber; T[q] = (T[q] || 0) + dt[i]; }); const tot = Object.values(T).reduce((x, y) => x + y, 0); console.log(Object.entries(T).sort((x, y) => y[1] - x[1]).slice(0, 16).map(([q, t]) => '   ' + (100 * t / tot).toFixed(1) + ' % ' + q).join('\n')); }
    await p.evaluate(() => { clearInterval(pil); arr(); document.querySelector('#ja-zone').innerHTML = ''; }); await p.close();
  }
  if (PASSES > 1) for (const q in BILAN) { const L = BILAN[q].sort((x, y) => x - y); console.log(q, ': médiane', L[L.length >> 1].toFixed(0), 'images/s (de', L[0].toFixed(0), 'à', L[L.length - 1].toFixed(0) + ')'); }
  await b.close(); srv.close();
})().catch(e => { console.log('KO', String(e).slice(0, 400)); process.exit(1); });
