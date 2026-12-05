// Banc des vibrations (vibre.js) : node outils/essai-vibre.js "$PWD". Aucun serveur d'api : la page d'accueil suffit.
// Le banc remplace navigator.vibrate par un témoin ; il ne dit rien du ressenti sur un vrai téléphone.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const repo = process.argv[2];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) { res.statusCode = 404; return res.end('{}'); }
  const f = path.join(repo, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
});
const TEMOIN = sans => {
  window.__v = [];
  if (sans) { try { delete Navigator.prototype.vibrate; } catch (e) {} try { Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true }); } catch (e) {} }
  else Object.defineProperty(navigator, 'vibrate', { value: m => { window.__v.push(JSON.stringify(m)); return true; }, configurable: true });
};
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const br = await chromium.launch(), res = [];
  const ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  const ouvrir = async (opt, adresse, sans) => {
    const ctx = await br.newContext(opt); await ctx.addInitScript(TEMOIN, Boolean(sans));
    const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/' + (adresse || '?ouverture=non&rappel=non')); await page.waitForTimeout(1500);
    return { ctx, page, errs };
  };
  const v = page => page.evaluate(() => window.__v.slice());
  const pause = (page, ms) => page.waitForTimeout(ms || 80);

  // Téléphone Android : motifs, cadence, gestes de la page.
  let { ctx, page, errs } = await ouvrir(devices['Pixel 7']);
  ok(await page.evaluate(() => typeof window.PharmacoVibre === 'function'), 'téléphone : PharmacoVibre est en place');
  await page.evaluate(() => window.PharmacoVibre('ok')); ok((await v(page)).join() === '20', 'motif « ok » : 20 ms');
  await page.evaluate(() => { window.PharmacoVibre('tic'); window.PharmacoVibre('tic'); }); ok((await v(page)).length === 1, 'deux appels dans la même image : un seul battement de plus au maximum, ici aucun (cadence de 45 ms)');
  await pause(page); await page.evaluate(() => window.PharmacoVibre('bravo')); ok((await v(page)).pop() === '[25,45,25,45,70]', 'motif « bravo » : trois battements');
  await pause(page); await page.evaluate(() => window.PharmacoVibre('inconnu')); ok((await v(page)).pop() === '10', 'motif inconnu : un « tic »');
  const geste = async (html, sel, attendu, nom) => {
    await pause(page);
    const n = (await v(page)).length;
    await page.evaluate(([h, s]) => { const d = document.createElement('div'); d.id = '__essai'; d.innerHTML = h; document.body.appendChild(d); d.querySelector(s).click(); d.remove(); }, [html, sel]);
    const L = await v(page); ok(L.length === n + 1 && L.pop() === attendu, nom);
  };
  await geste('<div id="avTree"><button class="dp" data-d="3"><span>3</span></button></div>', '.dp span', '20', 'toucher une goutte du sapin : « ok »');
  await geste('<div class="enq-tpc"><button class="enq-act th">Hors de cause ?</button></div>', '.enq-act', '35', 'coup de tampon de l\'enquête : « coup »');
  await geste('<div class="ap-bo"><button>Ouvrir</button></div>', 'button', '35', 'booster de l\'enquête : « coup »');
  await geste('<button class="rp-plus">Tirer</button>', '.rp-plus', '10', 'tirette du rappel : « tic »');
  await geste('<button id="egSend">Sceller</button>', '#egSend', '35', 'réponse scellée : « coup »');
  await geste('<div class="eg-opts"><button class="eg-opt"><i>A</i></button></div>', '.eg-opt i', '10', 'proposition choisie : « tic »');
  await pause(page); let n = (await v(page)).length;
  await page.evaluate(() => { const d = document.createElement('p'); d.textContent = 'ailleurs'; document.body.appendChild(d); d.click(); d.remove(); });
  ok((await v(page)).length === n, 'un toucher ailleurs dans la page ne vibre pas');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('pm-rebours-ouvert', { detail: { id: 'x' } })));
  ok((await v(page)).pop() === '[40,30,100]', 'un minuteur du menu saute : « boum »');
  // Cérémonie : une médaille posée, un certificat tamponné.
  await pause(page); n = (await v(page)).length;
  await page.evaluate(() => { const d = document.createElement('div'); d.id = '__cer'; d.innerHTML = '<i class="vt-med"></i><i class="pl-tampon"></i>'; document.body.appendChild(d); d.querySelector('.vt-med').classList.add('pose'); });
  await pause(page, 120); ok((await v(page)).length === n, 'hors cérémonie, une classe « pose » ne vibre pas');
  await page.evaluate(() => { document.documentElement.classList.add('pl-cer-on'); const m = document.querySelector('#__cer .vt-med'); m.classList.remove('pose'); });
  await pause(page, 120); await page.evaluate(() => document.querySelector('#__cer .vt-med').classList.add('pose'));
  await pause(page, 120); ok((await v(page)).pop() === '[25,45,25,45,70]' && (await v(page)).length === n + 1, 'cérémonie : la médaille posée vibre « bravo », une fois');
  await page.evaluate(() => document.querySelector('#__cer .pl-tampon').classList.add('pose'));
  await pause(page, 120); ok((await v(page)).pop() === '[40,30,100]', 'remise des prix : le tampon du certificat vibre « boum »');
  await page.evaluate(() => { document.documentElement.classList.remove('pl-cer-on'); document.querySelector('#__cer').remove(); });
  ok(!errs.length, 'téléphone : aucune erreur de page ' + errs.join(' ; '));
  await ctx.close();

  // Coupures : mouvement réduit, adresse, ordinateur.
  ({ ctx, page } = await ouvrir({ ...devices['Pixel 7'], reducedMotion: 'reduce' }));
  await page.evaluate(() => window.PharmacoVibre('boum')); ok(!(await v(page)).length, 'mouvement réduit : aucune vibration'); await ctx.close();
  ({ ctx, page } = await ouvrir(devices['Pixel 7'], '?ouverture=non&rappel=non&vibre=non'));
  await page.evaluate(() => window.PharmacoVibre('boum')); ok(!(await v(page)).length, '« ?vibre=non » coupe tout'); await ctx.close();
  ({ ctx, page } = await ouvrir({ viewport: { width: 1280, height: 900 } }));
  await page.evaluate(() => window.PharmacoVibre('boum')); ok(!(await v(page)).length, 'ordinateur sans écran tactile : aucune vibration'); await ctx.close();

  // iPhone : pas de navigator.vibrate ; l'interrupteur caché est basculé (le retour haptique lui-même ne se mesure pas ici).
  ({ ctx, page, errs } = await ouvrir(devices['iPhone 13'], '', true));
  const etat = () => page.evaluate(() => { const i = document.querySelector('label[aria-hidden] > input[switch]'); return i ? String(i.checked) : 'absent'; });
  ok(await etat() === 'absent', 'iPhone : rien n\'est ajouté à la page avant la première vibration');
  await page.evaluate(() => window.PharmacoVibre('ok')); ok(await etat() === 'true', 'iPhone : l\'interrupteur caché bascule');
  await pause(page); await page.evaluate(() => window.PharmacoVibre('ok')); ok(await etat() === 'false', 'iPhone : il rebascule au battement suivant');
  ok(await page.evaluate(() => { const l = document.querySelector('label[aria-hidden]'), r = l.getBoundingClientRect(); return r.right <= 0 && document.documentElement.scrollWidth <= innerWidth; }), 'iPhone : l\'interrupteur reste hors de l\'écran, sans défilement');
  ok(!errs.length, 'iPhone : aucune erreur de page ' + errs.join(' ; '));
  await ctx.close();

  await br.close(); server.close();
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})();
