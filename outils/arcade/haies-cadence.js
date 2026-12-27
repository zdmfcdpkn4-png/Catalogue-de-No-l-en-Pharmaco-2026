// Cadence et cadre du sprint du couloir dans Chromium, processeur bridé. Mesure de cette machine, sans carte graphique, pas d'un téléphone.
// node outils/arcade/haies-cadence.js [niveaux : 1,5,9,10] [formats : petit,tel,debout,couche] [bridage : 4] [autre version de haies.js, mesurée en alternance]
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), { chromium } = require('playwright');
const [, , NIV = '1,5,9,10', FOR = 'petit,tel,debout,couche', BR = '4', AUTRE = ''] = process.argv, ICI = path.join(R, 'arcade/jeux/haies.js');
const FORMATS = { petit: [390, 664, 2], tel: [390, 844, 2], debout: [820, 1180, 2], couche: [1180, 820, 2] };
let src = ICI; const srv = http.createServer((q, s) => { const u = q.url.split('?')[0], f = u.endsWith('jeux/haies.js') ? src : path.join(R, decodeURIComponent(u)); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(); let ko = 0;
  for (const fo of FOR.split(',')) for (const n of NIV.split(',')) { const L = []; for (const v of AUTRE ? [AUTRE, ICI, AUTRE, ICI] : [ICI]) {
    src = v; const [w, h, e] = FORMATS[fo], p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: e }); p.on('pageerror', x => { ko++; console.log('KO', x.message); });
    await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=haies&muet=1'); await p.waitForFunction(() => window.pret); const c = await p.context().newCDPSession(p);
    await p.evaluate(n => {                                                          // le coureur exact du cœur, sans passer par les évènements ; l'horaire est levé
      const A = PharmacoArcadeNiveaux.haies, K = A._coeur; window.arr = A.jouer(document.querySelector('#ja-zone'), { niveau: n, fiche: false, memoire: {}, onFin() {} }); const s = window.S = arr.partie; s.attente = Math.min(s.attente, .05); s.p.temps = 999; if (K.pilote) { const P = K.pilote(s); setInterval(P, 8); return; } let vu = null, fin = 0;
      setInterval(() => { if (s.fini) return; if (fin && s.t >= fin) { fin = 0; K.sauter(s, false); K.glisser(s, false); } const c = K.conseil(s, false); if (!c || c.o === vu || c.dans > .02 || s.arret > 0) return; vu = c.o; if (c.t === 'glisse') { K.glisser(s, true); fin = s.t + .3; } else { K.sauter(s, true); fin = s.t + (c.grand ? .4 : .06); } }, 8);
    }, n - 1);
    await p.waitForTimeout(3000); await c.send('Emulation.setCPUThrottlingRate', { rate: +BR }); await p.waitForTimeout(2500);                       // le jeu a le temps d'alléger son image, l'ancienne version aussi
    const r = await p.evaluate(() => new Promise(r => { let k = 0, t0 = performance.now(), av = t0, D = []; const f = t => { k++; D.push(t - av); av = t; if (performance.now() - t0 < 3500) requestAnimationFrame(f); else { D.sort((a, b) => a - b); r({ i: k / ((performance.now() - t0) / 1000), lent: D[Math.floor(D.length * .95)], m: arr.mesure && arr.mesure() }); } }; requestAnimationFrame(f); }));
    L.push((AUTRE ? (v === ICI ? 'après ' : 'avant ') : '') + r.i.toFixed(0) + ' images/s (95 % sous ' + r.lent.toFixed(0) + ' ms)' + (r.m ? ', coureur ' + (100 * r.m.taille).toFixed(1) + ' % de la hauteur, obstacle entier visible ' + r.m.vue.toFixed(2) + ' s avant à ' + Math.round(r.m.v) + ' px/s, palier ' + r.m.palier : '')); if (v === ICI && r.i < 25) ko++; await p.close();
  } console.log(fo.padEnd(7), 'niveau', n, '|', L.join(' | ')); }
  await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})();
