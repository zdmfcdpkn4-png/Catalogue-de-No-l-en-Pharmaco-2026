// Captures des pictogrammes en pleine partie : le pilote du banc propre au jeu (const piloter de <jeu>-essai.js) joue par de vrais gestes, hasard fixé.
// Usage : node outils/arcade/pictos-partie.js <dossier> <jeu:niveaux,...> [LxH, 390x844 par défaut] [racine d'une autre copie] [instants en s, 4,7,11 par défaut]
//   -> <dossier>/<jeu>-n<niveau>-<instant>.png     Le pilote suit l'horloge de la page : deux prises se ressemblent sans être identiques.
const path = require('path'), http = require('http'), fs = require('fs'), [, , OUT = '.', QUI, TAILLE = '390x844', RAC, QUAND = '4,7,11'] = process.argv, R = path.resolve(RAC || path.join(__dirname, '../..')), { chromium } = require('playwright');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' }, [jeu, N] = QUI.split(':'), src = fs.readFileSync(path.join(__dirname, jeu + '-essai.js'), 'utf8'), i = src.indexOf('const piloter = '), code = i < 0 ? '' : src.slice(i + 16, src.indexOf('\n};', i) + 2);
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const ARGS = { duel: n => [n, 'touch', 0, 5, 1], bobsleigh: n => [n, 'touch', false, 5], tennis: n => [n, 'touch', false, 0, 1], halterophilie: n => [n, 'touch', false, 5], athletisme: n => [n, 'touch', false, 5] };
(async () => {
  if (!code) { console.log('KO', jeu, 'sans pilote'); process.exit(1); } await new Promise(r => srv.listen(0, r)); fs.mkdirSync(OUT, { recursive: true }); const [w, h] = TAILLE.split('x').map(Number), b = await chromium.launch(); let ko = 0;
  await Promise.all((N || '1').split(',').map(Number).map(async n => {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: true, deviceScaleFactor: 2 }); p.on('pageerror', e => { ko++; console.log('KO', jeu, n, e.message); });
    await p.addInitScript(() => { let a = 12345; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
    await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=' + jeu + '&muet=1'); await p.waitForFunction(() => window.pret);
    await p.evaluate(([c, a]) => { document.querySelector('#i').textContent = 'Niveau ' + (a[0] + 1); window.t0 = performance.now(); window.piloter = (0, eval)('(' + c + ')'); piloter(a); }, [code, ARGS[jeu] ? ARGS[jeu](n - 1) : [n - 1, 'touch', false, false, 5]]);
    for (const t of QUAND.split(',').map(Number)) { const u = await p.evaluate(() => performance.now() - t0); if (t * 1000 > u) await p.waitForTimeout(t * 1000 - u); await p.screenshot({ path: path.join(OUT, jeu + '-n' + n + '-' + t + '.png') }); }
    await p.close();
  }));
  await b.close(); srv.close(); console.log(jeu, ko ? ko + ' erreur(s)' : 'captures faites'); process.exit(ko ? 1 : 0);
})();
