// Planche du quai des caisses : six instants choisis d'une vraie partie menée par le pilote, horloge tenue à la main (rendu exact, quelle que soit la machine).
// Usage : node outils/arcade/caisses-planche.js <dossier> [niveaux, 3 par défaut] [tel|ipad|paysage|petit|ordi] [calme]
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), [, , OUT = '.', NIV = '3', QUI = 'tel', CALME = ''] = process.argv, { chromium } = require('playwright');
const FORMATS = { tel: [390, 844], petit: [375, 667], ipad: [820, 1180], paysage: [1180, 820], ordi: [1280, 800] }, TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
// Les instants : [nom, condition lue à chaque pas, secondes à laisser passer avant le cliché].
const INSTANTS = [['depart', 's.t > 0.25', 0], ['rayon', 'e.some(x => x.k === "rayon" && x.v.n === 1 && !x.v.k)', 0.2], ['cascade', 'e.some(x => x.k === "rayon" && x.v.k)', 0.24], ['quatre', 'e.some(x => x.k === "rayon" && x.v.n >= 4)', 0.24], ['commande', 'e.some(x => x.k === "commande")', 0.3], ['combo', 's.mult >= 3.5 && s.main && s.main.y > 2', 0]];
(async () => {
  await new Promise(r => srv.listen(0, r)); fs.mkdirSync(OUT, { recursive: true }); const b = await chromium.launch(), [w, h] = FORMATS[QUI];
  await Promise.all(NIV.split(',').map(async k => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, reducedMotion: CALME ? 'reduce' : 'no-preference' }); p.on('pageerror', e => console.log('KO', k, String(e.stack).slice(0, 400)));
    await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=caisses&muet=1'); await p.waitForFunction(() => window.pret); await p.waitForTimeout(500);
    const vus = await p.evaluate(async ([k, I]) => {
      let T = performance.now(); const F = []; performance.now = () => T; window.requestAnimationFrame = f => F.push(f); const A = PharmacoArcadeNiveaux.caisses, J = A._coeur, avant = s => ({ y: s.main }), E = [];
      window.PharmacoArcadeSon = { evt() {}, etat() {} }; window.arr = A.jouer(document.querySelector('#ja-zone'), { niveau: k, memoire: {}, graine: 4211 + k, onScore() {}, onFin() {} }); const s = window.S = arr.partie, un = () => { T += 1000 / 60; F.splice(0).forEach(f => f(T)); };
      const pousse = s.evts.push.bind(s.evts); s.evts.push = x => { E.push(x); return pousse(x); }; arr.lance = true; window.images = []; const cv = document.querySelector('.pj-cv'), reste = new Map(I.map(x => [x[0], x])), vus = [];
      const val = e => -1.35 * e.trous - 0.14 * e.haut - 0.3 * e.bosse + (e.rayons >= 3 ? 20 : e.rayons && s.R - Math.min(...Array.from({ length: s.C }, (_, c) => J.surface(s, c))) < 7 && reste.has('quatre') && !reste.has('cascade') ? -9 : 1.6 * e.rayons) + (e.zone || 0) * 0.4 - (e.deborde ? 40 : 0) + e.gagne * 1.6; let l = null, q = 0;
      for (let i = 0; i < 60 * 118 && reste.size && !s.fini; i++) {
        E.length = 0; if (s.main && s.main !== l) { l = s.main; q = 0; const e = J.coups(s, l).sort((a, b) => val(b) - val(a))[0]; let j = 0; while (l.rot !== e.rot && j++ < 5) J.pivoter(s, 1); J.viser(s, e.x); } else if (s.main && ++q > 26) J.lacher(s);
        un(); for (const [nom, cond, att] of [...reste.values()]) if (Function('s', 'e', 'return ' + cond)(s, E)) { reste.delete(nom); for (let j = 0; j < att * 60; j++) un(); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); images.push(c); vus.push(nom); break; }
      }
      arr(); document.body.innerHTML = ''; document.body.style.cssText = 'margin:0;background:#1A0550;overflow:visible;width:max-content'; for (const c of images) { c.style.cssText = 'width:330px;margin:6px;border-radius:12px'; document.body.append(c); } return vus.join(', ') + ' | ' + s.t.toFixed(0) + ' s, ' + s.fait + ' rayons';
    }, [+k - 1, INSTANTS]);
    await p.setViewportSize({ width: 6 * 342 + 8, height: 610 }); await p.screenshot({ path: path.join(OUT, 'caisses-planche-' + k + (QUI === 'tel' ? '' : '-' + QUI) + (CALME ? '-calme' : '') + '.png') }); console.log('niveau', k, vus); await p.close();
  })); await b.close(); srv.close();
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
