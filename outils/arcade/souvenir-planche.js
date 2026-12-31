// Planche de la borne souvenir : les dix niveaux d'un jeu côte à côte, pour comparer les décors et les terrains.
// node outils/arcade/souvenir-planche.js <dossier> <jeu[,jeu…]> [secondes avant la capture, 2.5] [tel|ordi] [sans : pas de toucher pour passer la fiche propre au jeu]
// Page d'essai sans la salle : vrais fichiers de la borne, partie lancée sans fiche de départ, rien d'écrit nulle part. Une image par niveau, puis la planche
// (python3 et Pillow), <dossier>/planche-<jeu>.png.
const path = require('path'), fs = require('fs'), http = require('http'), R = path.join(__dirname, '../..'), OUT = process.argv[2], JEUX = (process.argv[3] || '').split(',').filter(Boolean);
const ATTENTE = +(process.argv[4] || 2.5) * 1000, QUI = process.argv[5] || 'tel', TOUCHE = process.argv[6] !== 'sans', { chromium } = require('playwright'), { execFileSync } = require('child_process');
if (!OUT || !JEUX.length) { console.log('usage : souvenir-planche.js <dossier> <jeu[,jeu…]> [secondes] [tel|ordi]'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const COPIES = ['flipper', 'velo', 'biathlon', 'tir', 'basket', 'haies', 'tour', 'twirling', 'seringue', 'volley', 'penalty', 'badminton', 'handball', 'natation', 'halterophilie'];
const SCRIPTS = ['jeux.js', 'arcade/donnees.js', 'arcade/niveaux.js', 'arcade/socle.js', 'arcade/souvenir.js', 'arcade/souvenir-mondes.js', 'arcade/souvenir-terrains.js', 'arcade/souvenir-variantes.js', 'arcade/souvenir-adversaires.js', 'arcade/souvenir-epreuves.js', 'arcade/souvenir-jeux.js', 'arcade/souvenir-bowling.js'].concat(COPIES.map(k => 'arcade/souvenir-' + k + '.js'));
const PAGE = '<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:#FFFBF2;font-family:sans-serif}#z{display:none}#zone{width:100%}</style></head><body><div id="z"></div><div id="zone"></div>'
  + SCRIPTS.map(s => '<script src="/' + s + '"></script>').join('') + '</body></html>';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
const srv = http.createServer((q, s) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/__planche') { s.writeHead(200, { 'content-type': 'text/html' }); return s.end(PAGE); }
  const f = path.join(R, u); if (!f.startsWith(R) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://127.0.0.1:' + srv.address().port, b = await chromium.launch();
  const ctx = await b.newContext({ viewport: QUI === 'ordi' ? { width: 1280, height: 900 } : { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: QUI !== 'ordi', isMobile: QUI !== 'ordi' });
  for (const j of JEUX) {
    const images = [];
    for (let n = 0; n < 10; n++) {
      const p = await ctx.newPage(), err = []; p.on('pageerror', e => err.push(e.message)); await p.goto(base + '/__planche'); await p.waitForFunction(() => window.PharmacoSouvenir && window.PharmacoJeux && window.PharmacoSouvenir_handball);
      await p.evaluate(([j, n]) => {
        const z = document.getElementById('z'), zone = document.getElementById('zone');
        PharmacoSouvenir.ouvrir({ z, jeux: PharmacoArcadeJeux, h: s => String(s), prudent: (b, f) => (b.onclick = f), clavier() {}, fermer() {}, viser: (j, c) => String(c), libre: true,
          lancer: (nom, titre, fin, niv) => { const C = PharmacoJeux._coeur[niv.cle]; Object.assign(C, niv.regles); window.NIV = niv; window.ARRET = niv.partir(zone, plus => (plus && plus.jeu || PharmacoJeux[nom])(zone, Object.assign({ fiche: false, titre, duree: niv.duree, onFin() {} }, plus, { fiche: false }))); } });
        z.querySelector('[data-sv="' + j + '"]').click(); z.querySelector('[data-niv="' + n + '"]').click();
      }, [j, n]);
      // Une annonce de niveau (souvenir-jeux.js) se passe d'un toucher.
      await p.waitForTimeout(500); const an = await p.$('#zone .sj-an, #zone [data-sj-go], #zone button'); if (an && !(await p.$('#zone canvas'))) await an.click().catch(() => {});
      await p.waitForSelector('#zone canvas', { timeout: 8000 }).catch(() => err.push('pas de toile'));
      // Fiche propre au jeu (haltérophilie, natation…) : un toucher la passe.
      if (TOUCHE) { await p.waitForTimeout(700); const bx = await p.$eval('#zone canvas', c => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.55]; }).catch(() => null); if (bx) await p.mouse.click(bx[0], bx[1]); }
      await p.waitForTimeout(ATTENTE); const f = path.join(OUT, j + '-' + (n + 1) + '.png'), c = await p.$('#zone canvas');
      if (c) { await c.screenshot({ path: f }); images.push(f); } console.log(j, 'niveau', n + 1, (await p.evaluate(() => window.NIV && window.NIV.lieu)) || '', err.length ? 'ERREUR ' + err.join(' | ') : '');
      await p.close();
    }
    const sortie = path.join(OUT, 'planche-' + j + '.png');
    execFileSync('python3', ['-I', '-c', `
import sys
from PIL import Image, ImageDraw
f = sys.argv[2:]; im = [Image.open(x).convert('RGB') for x in f]; w = 220; im = [i.resize((w, round(i.height * w / i.width))) for i in im]; h = max(i.height for i in im)
P = Image.new('RGB', (5 * (w + 8) + 8, 2 * (h + 30) + 8), (255, 251, 242)); d = ImageDraw.Draw(P)
for k, i in enumerate(im):
  x, y = 8 + (k % 5) * (w + 8), 8 + (k // 5) * (h + 30); P.paste(i, (x, y + 22)); d.text((x + 2, y + 4), 'Niveau %d' % (k + 1), fill=(38, 7, 109))
P.save(sys.argv[1])`, sortie, ...images]);
    console.log('planche :', sortie);
  }
  await b.close(); srv.close();
})().catch(e => { console.log('KO', String(e).slice(0, 600)); process.exit(1); });
