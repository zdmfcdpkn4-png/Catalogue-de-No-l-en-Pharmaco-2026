// Banc du décor du lancer de seringue (bogue signalé le 21 décembre : traînées derrière tout ce qui bouge). Le décor mis en
// réserve dans un canevas hors page peut revenir vide (mémoire des canevas purgée sur iPhone et iPad) : le banc le simule en
// rendant sans effet tout dessin d'un canevas dans un autre, puis vérifie que la zone de jeu reste opaque et sans traînée.
// node outils/essai-seringue-decor.js <dossier de captures>
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const repo = path.join(__dirname, '..'), dir = path.resolve(process.argv[2] || '.'); fs.mkdirSync(dir, { recursive: true });
const html = '<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:12px;background:#EC7739}#z{width:366px}.pj-cv{display:block}</style><div id="z"></div><script src="/jeux.js"></script>';
const TYPES = { '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end(html); }
  const f = path.join(repo, u); if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch(), res = [], ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  for (const [nom, perdu] of [['décor en réserve intact', false], ['décor en réserve perdu', true]]) {
    const p = await b.newPage(), errs = []; p.on('pageerror', e => errs.push(String(e)));
    if (perdu) await p.addInitScript(() => { const d = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (src) { if (src instanceof HTMLCanvasElement) return; return d.apply(this, arguments); }; });
    await p.goto(base);
    await p.evaluate(() => { window.stop = PharmacoJeux.seringue(document.querySelector('#z'), { duree: 60, onFin() {} }); });
    await p.waitForSelector('.pj-cv'); await p.waitForTimeout(700);
    const lire = () => p.evaluate(() => { const c = document.querySelector('.pj-cv'), g = c.getContext('2d'), k = c.width / 360, P = []; for (let y = 60; y < 380; y += 20) for (const x of [6, 354]) P.push([...g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data].join()); return P; });
    const a = await lire(); await p.waitForTimeout(2500); const z = await lire();
    ok(a.every(x => x.endsWith(',255')) && z.every(x => x.endsWith(',255')), nom + ' : la zone de jeu est opaque');
    ok(a.join('|') === z.join('|') && !errs.length, nom + ' : aucune traînée sur les bords après 2,5 s ' + errs.join(' | '));
    await p.screenshot({ path: dir + '/seringue-decor-' + (perdu ? 'perdu' : 'intact') + '.png' }); await p.close();
  }
  await b.close(); srv.close();
  const n = res.filter(Boolean).length; console.log(n + ' / ' + res.length + ' contrôles'); process.exit(n === res.length ? 0 : 1);
})();
