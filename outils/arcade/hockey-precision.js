// Précision du tir du hockey d'arcade, au doigt simulé dans Chromium : 40 points de la cage visés par de vrais évènements de pointeur (poser, glisser, lever), à deux moments (sur l'anneau et en dehors).
// Mesure, en centimètres dans la cage : l'écart entre le viseur dessiné et le palet à son arrivée, puis entre le point voulu par le doigt et le palet (l'aide à la visée y compte).
// node outils/arcade/hockey-precision.js [niveaux : 1,6,9]
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), { chromium } = require('playwright'), NIV = (process.argv[2] || '1,6,9').split(',').map(Number);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(); let ko = 0;
  await Promise.all(NIV.map(async n => {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true }); p.on('pageerror', e => { ko++; console.log('ERREUR', e.message); }); await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=hockey&muet=1'); await p.waitForFunction(() => window.pret);
    const m = await p.evaluate(async n => {
      const J = PharmacoArcadeNiveaux.hockey, K = J._coeur, z = document.querySelector('#ja-zone'); let S; J.jouer(z, { niveau: n - 1, fiche: false, memoire: {}, graine: 4, espion: s => { S = s; }, onScore() { }, onFin() { } }); const cv = z.querySelector('canvas'), im = () => new Promise(requestAnimationFrame);
      const pt = (t, x, y) => { const r = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 3, pointerType: 'touch', clientX: r.left + x / 360 * r.width, clientY: r.top + y / 640 * r.height })); };
      const A = [], B = [], att = async f => { let i = 0; while (!f() && i++ < 900) await im(); };
      for (let k = 0; k < 40; k++) {
        const X = -1.26 + 2.52 * (k % 8) / 7, Y = 0.18 + 1.1 * Math.floor(k / 8) / 4, x0 = 60 + (k * 53) % 240, y0 = 380 + (k * 37) % 220; S.T.temps = 0; S.reste = 30; S.serie = 0; S.mem = { c: 0, k: 0 }; await att(() => S.ph === 'vise');
        pt('pointerdown', x0, y0); const dx = X / K.GAIN, dy = -(Y - 0.72) / K.GAIN; await im(); const cx = dx < 0 ? Math.max(1, (K.xmax(S) / K.GAIN + 2) / Math.max(24, x0 - 6)) : Math.max(1, (K.xmax(S) / K.GAIN + 2) / Math.max(24, 354 - x0)), cy = dy > 0 ? Math.max(1, 0.62 / K.GAIN / Math.max(16, 635 - y0)) : 1;
        for (let i = 1; i <= 8; i++) { pt('pointermove', x0 + dx / cx * i / 8, y0 + dy / cy * i / 8); await im(); } await att(() => k % 2 ? Math.abs(S.bt) < S.T.fen * 0.7 : S.bt > S.T.fen + 0.1); await im(); const vx = S.v.X, vy = S.v.Y; pt('pointerup', x0 + dx / cx, y0 + dy / cy); if (S.ph !== 'vol') { A.push(9); continue; }
        const r = S.tir; await att(() => S.ph !== 'vol'); const u = r.j.r === 'bloc' ? 0 : 1; if (!u) continue; const fx = S.b.x, fy = S.b.y; A.push(Math.hypot(fx - vx, fy - vy)); B.push(Math.hypot(fx - X, fy - Y)); // place réelle du palet à son arrivée
      } const q = (L, v) => { L.sort((a, b) => a - b); return (L[Math.floor((L.length - 1) * v)] * 100).toFixed(1); }; return { n: A.length, a: [q(A, 0.5), q(A, 0.9), q(A, 1)], b: [q(B, 0.5), q(B, 0.9), q(B, 1)] };
    }, n); if (+m.a[2] > 0.5) ko++; console.log('niveau ' + n + ', ' + m.n + ' tirs. Viseur vers palet (cm) : médiane ' + m.a[0] + ', 9e décile ' + m.a[1] + ', pire ' + m.a[2] + '. Doigt vers palet : médiane ' + m.b[0] + ', 9e décile ' + m.b[1] + ', pire ' + m.b[2]);
  })); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})();
