// Teaser de la salle d'arcade (arcade-teaser.js) : vraie page, serveur statique, horloge de l'appareil réglée par le banc.
// Usage : node outils/essai-arcade-teaser.js <dépôt> <dossier des captures>.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const [, , repo, out] = process.argv; fs.mkdirSync(out, { recursive: true });
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'); if (u.pathname.startsWith('/api/')) { r.statusCode = 404; return r.end('{}'); }
  const f = path.join(repo, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(''); }
  r.setHeader('Content-Type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r);
});
let ok = 0, ko = 0; const dit = (c, t) => { c ? ok++ : ko++; console.log((c ? 'ok  ' : 'KO  ') + t); };
const HORLOGE = t => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + srv.address().port, br = await chromium.launch();
  const ouvrir = async (o, adresse, t) => { const c = await br.newContext(o), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); if (t) await p.addInitScript(HORLOGE, t); await p.goto(base + adresse); await p.waitForTimeout(1500); return { c, p, errs }; };
  const tel = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
  // 1. Sans rien demander : rien avant l'annonce.
  let v = await ouvrir(tel, '/?noel=non'); dit(await v.p.locator('.jc-une').count() === 0, 'sans essai, aucune affiche à l\'accueil'); await v.c.close();
  // 2. Essai, le 2 janvier à midi (heure de Paris).
  v = await ouvrir(tel, '/?teaser=essai&noel=non', Date.UTC(2027, 0, 2, 11)); let e = v.p.locator('.jc-une.at');
  dit(await e.count() === 1 && await e.isVisible(), 'essai : l\'affiche est habillée et visible');
  const txt = await e.innerText();
  dit(/Salle d'arcade/.test(txt) && /6 janvier/.test(txt) && /48\s*bornes/.test(txt) && /13\s*coupes/.test(txt), 'titre, date, 48 bornes et 13 coupes');
  dit(await e.locator('a').count() === 0 && await e.evaluate(x => x.tagName) === 'DIV', 'aucun lien : simple annonce');
  dit(/5 bornes le 6 janvier/.test(txt) && /tous les deux jours/.test(txt) && /24/.test(txt), 'calendrier annoncé : 5 bornes le 6, puis 5 tous les deux jours jusqu\'au 24');
  const h = async () => v.p.evaluate(() => [...document.querySelectorAll('.at-h b')].map(b => b.textContent).join(':'));
  const h1 = await h(); dit(/^03:11:59:5\d$/.test(h1), 'décompte du 2 janvier à midi : 3 j 11 h 59 min (' + h1 + ')');
  await v.p.waitForTimeout(2100); dit(await h() !== h1, 'le décompte avance');
  dit(await v.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'téléphone : rien ne dépasse en largeur');
  const b = await e.boundingBox(); dit(b.x >= 0 && b.x + b.width <= 390, 'téléphone : affiche dans l\'écran');
  await e.scrollIntoViewIfNeeded(); await e.screenshot({ path: path.join(out, 'teaser-tel.png') });
  await v.p.evaluate(() => { location.hash = '#vote'; }); await v.p.waitForTimeout(300); dit(await e.isHidden(), 'hors de l\'accueil : masquée');
  dit(!v.errs.length, 'aucune erreur de page ' + v.errs.join(' | ')); await v.c.close();
  // 3. Après l'heure : décompte à zéro.
  v = await ouvrir(tel, '/?teaser=essai&noel=non', Date.UTC(2027, 0, 5, 23, 0, 5));
  dit(await v.p.evaluate(() => [...document.querySelectorAll('.at-h b')].map(b => b.textContent).join(':')) === '00:00:00:00' && /Ouverture imminente/i.test(await v.p.locator('.at-p').innerText()), 'le 6 à minuit : zéro et « Ouverture imminente »'); await v.c.close();
  // 4. Affiche « ouverte » (lien) : pas touchée.
  v = await ouvrir(tel, '/?noel=non'); await v.p.evaluate(() => { const a = document.createElement('a'); a.className = 'jc-une'; a.dataset.etat = 'ouverte'; a.textContent = 'x'; document.querySelector('.hero .pensee').insertAdjacentElement('afterend', a); }); await v.p.waitForTimeout(300);
  dit(await v.p.locator('.jc-une.at').count() === 0, 'affiche « ouverte » du 6 laissée telle quelle');
  await v.p.evaluate(() => { document.querySelector('.jc-une').remove(); const a = document.createElement('div'); a.className = 'jc-une'; a.dataset.etat = 'annonce'; document.querySelector('.hero .pensee').insertAdjacentElement('afterend', a); }); await v.p.waitForTimeout(300);
  dit(await v.p.locator('div.jc-une.at .at-h').count() === 1, 'affiche d\'annonce posée par la salle : habillée'); await v.c.close();
  // 5. Coupures et mouvement réduit.
  v = await ouvrir(tel, '/?teaser=essai&arcade=non&noel=non'); dit(await v.p.locator('.jc-une').count() === 0, '?arcade=non coupe tout'); await v.c.close();
  v = await ouvrir({ ...tel, reducedMotion: 'reduce' }, '/?teaser=essai&noel=non');
  dit(await v.p.evaluate(() => getComputedStyle(document.querySelector('.at-t b')).animationName === 'none' && document.querySelector('[data-n="48"]').textContent === '48'), 'mouvement réduit : néon fixe, chiffres posés'); await v.c.close();
  v = await ouvrir({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }, '/?teaser=essai&noel=non', Date.UTC(2027, 0, 2, 11)); await v.p.waitForTimeout(1200);
  await v.p.locator('.jc-une.at').screenshot({ path: path.join(out, 'teaser-ordi.png') }); await v.p.screenshot({ path: path.join(out, 'page-ordi.png') }); await v.c.close();
  await br.close(); srv.close(); console.log(ok + ' / ' + (ok + ko) + ' contrôles réussis'); process.exit(ko ? 1 : 0);
})();
