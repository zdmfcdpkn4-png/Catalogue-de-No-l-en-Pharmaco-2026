// Banc des filtres du catalogue en une ligne (filtres.js) : node outils/essai-filtres.js "$PWD" <dossier de captures>.
// Vraie page servie à Playwright sans serveur, téléphone (390 px) puis ordinateur (1280 px).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const racine = process.argv[2], out = process.argv[3];
(async () => { const nav = await chromium.launch(); let ko = 0; const ok = (c, t, d) => { if (!c) ko++; console.log((c ? 'OK    ' : 'ÉCHEC ') + t + (c || d === undefined ? '' : ' -> ' + JSON.stringify(d).slice(0, 300))); };
  const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
  for (const [nom, vp, touch] of [['tel', { width: 390, height: 844 }, true], ['pc', { width: 1280, height: 900 }, false]]) {
    const ctx = await nav.newContext({ viewport: vp, hasTouch: touch, isMobile: touch }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('http://x/**', r => { const u = new URL(r.request().url()); if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 404, body: '{}' }); const f = path.join(racine, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname)); fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path: f, contentType: T[path.extname(f)] }) : r.fulfill({ status: 404, body: '' }); });
    await p.goto('http://x/?ouverture=non&rappel=non'); await p.waitForTimeout(2500);
    const n0 = await p.locator('#count').innerText();
    if (nom === 'pc') {
      const g = await p.evaluate(() => ({ btn: getComputedStyle(document.querySelector('.fl-btn')).display, y: [...document.querySelectorAll('.filters select,#q')].map(e => Math.round(e.getBoundingClientRect().top)), pos: getComputedStyle(document.querySelector('.filters')).position }));
      ok(g.btn === 'none' && new Set(g.y).size === 1 && g.pos !== 'sticky', nom + ' : rien ne change, recherche et cinq listes sur une ligne, pas de bouton', g);
      await p.selectOption('#budget', '15'); await p.waitForTimeout(300); ok((await p.locator('#count').innerText()) !== n0, nom + ' : une liste filtre toujours');
      await p.locator('.ind').scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(out, 'pc.png') });
    } else {
      const g = await p.evaluate(() => { const z = document.querySelector('.filters').getBoundingClientRect(), q = document.querySelector('#q').getBoundingClientRect(), b = document.querySelector('.fl-btn').getBoundingClientRect(); return { h: Math.round(z.height), memeLigne: Math.abs(q.top - b.top) < 3, vis: getComputedStyle(document.querySelector('.fl-pan')).visibility, deb: document.documentElement.scrollWidth - innerWidth, bw: Math.round(b.width), bh: Math.round(b.height) }; });
      ok(g.h <= 70 && g.memeLigne && g.vis === 'hidden' && g.deb === 0 && g.bh >= 44, nom + ' : une seule ligne (recherche et bouton Filtres), panneau fermé, pas de débordement', g);
      await p.locator('.fl-btn').scrollIntoViewIfNeeded(); await p.locator('.ind').scrollIntoViewIfNeeded(); await p.waitForTimeout(600); await p.screenshot({ path: path.join(out, 'tel-1.png') });
      await p.locator('.fl-btn').tap(); await p.waitForTimeout(500);
      const o = await p.evaluate(() => { const r = document.querySelector('.fl-pan').getBoundingClientRect(); return { ouv: document.documentElement.classList.contains('fl-ouvert'), bas: Math.round(r.bottom), haut: Math.round(r.top), ih: innerHeight, lg: Math.round(r.width), exp: document.querySelector('.fl-btn').getAttribute('aria-expanded'), sel: [...document.querySelectorAll('.fl-pan select')].map(s => Math.round(s.getBoundingClientRect().height)) }; });
      ok(o.ouv && o.exp === 'true' && Math.abs(o.bas - o.ih) <= 1 && o.haut > 100 && o.lg === 390 && o.sel.length === 5 && o.sel.every(h => h >= 44), nom + ' : le panneau monte du bas avec les cinq listes', o);
      await p.screenshot({ path: path.join(out, 'tel-2.png') });
      await p.selectOption('#budget', '15'); await p.selectOption('#players', '2'); await p.waitForTimeout(400);
      const n1 = await p.locator('#count').innerText();
      ok(n1 !== n0 && /^Voir \d+ jeux?$/.test(await p.locator('.fl-ok').innerText()), nom + ' : les listes du panneau filtrent, le bouton annonce le nombre de jeux', [n0, n1, await p.locator('.fl-ok').innerText()]);
      await p.locator('.fl-ok').tap(); await p.waitForTimeout(500);
      const e = await p.evaluate(() => ({ ouv: document.documentElement.classList.contains('fl-ouvert'), et: [...document.querySelectorAll('.fl-et')].map(x => x.firstChild.textContent), n: document.querySelector('.fl-btn b').textContent, cache: document.querySelector('.fl-btn b').hidden }));
      ok(!e.ouv && e.et.length === 2 && e.n === '2' && !e.cache, nom + ' : panneau refermé, deux étiquettes et la pastille « 2 »', e);
      await p.screenshot({ path: path.join(out, 'tel-3.png') });
      await p.locator('.fl-et button').first().tap(); await p.waitForTimeout(400);
      ok((await p.locator('.fl-et').count()) === 1 && (await p.inputValue('#budget')) === '0' && (await p.locator('#count').innerText()) !== n1, nom + ' : la croix d une étiquette retire le filtre et la liste se met à jour');
      await p.locator('#reset').tap(); await p.waitForTimeout(400);
      ok((await p.locator('.fl-et').count()) === 0 && await p.evaluate(() => document.querySelector('.fl-btn b').hidden), nom + ' : « Tout réafficher » de la page vide aussi les étiquettes');
      await p.locator('.fl-btn').tap(); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      ok(!(await p.evaluate(() => document.documentElement.classList.contains('fl-ouvert'))), nom + ' : Échap referme le panneau');
      await p.locator('.fl-btn').tap(); await p.waitForTimeout(400); await p.selectOption('#sort', 'pa'); await p.locator('[data-fl="raz"]').tap(); await p.waitForTimeout(300);
      ok((await p.inputValue('#sort')) === 'cat', nom + ' : « Tout effacer » remet les listes'); await p.locator('.fl-voile').tap({ position: { x: 20, y: 40 } }); await p.waitForTimeout(400);
      ok(!(await p.evaluate(() => document.documentElement.classList.contains('fl-ouvert'))), nom + ' : toucher le voile referme');
      await p.fill('#q', 'a'); await p.waitForTimeout(300); ok((await p.locator('#count').innerText()) !== n0, nom + ' : la recherche filtre toujours'); await p.fill('#q', ''); await p.waitForTimeout(200);
      await p.evaluate(() => window.scrollBy(0, document.querySelector('#list').getBoundingClientRect().top + 500)); await p.waitForTimeout(500);
      const c = await p.evaluate(() => { const z = document.querySelector('.filters').getBoundingClientRect(), b = document.querySelector('.bar').getBoundingClientRect(); return { colle: document.querySelector('.filters').classList.contains('fl-colle'), ecart: Math.round(z.top - b.bottom) }; });
      ok(c.colle && Math.abs(c.ecart) <= 1, nom + ' : la ligne reste collée sous la barre des formes galéniques, voilée', c);
      await p.screenshot({ path: path.join(out, 'tel-4.png') });
    }
    const r = await p.evaluate(() => ({ ombre: getComputedStyle(document.querySelector('.bd-o')).boxShadow !== 'none', tab: getComputedStyle(document.querySelector('.tab[aria-pressed="true"]')).transform, pc: getComputedStyle(document.querySelector('.pc') || document.body).backgroundImage.slice(0, 15) }));
    ok(r.ombre && r.tab !== 'none', nom + ' : reliefs posés (ombre des badges, forme choisie soulevée)', r);
    ok(!errs.length, nom + ' : aucune erreur de page', errs); await ctx.close(); }
  console.log(ko ? ko + ' échec(s)' : 'Tout est bon.'); await nav.close(); })();
