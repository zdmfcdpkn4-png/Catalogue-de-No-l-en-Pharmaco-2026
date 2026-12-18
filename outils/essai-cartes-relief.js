// Banc des cartes du sapin en grand (cartes-relief.js) : ouverture d'un booster, première carte en grand après le film,
// inclinaison à la souris et au doigt, reflet, tampon décalé, carte suivante, mouvement réduit. Cartes factices, serveur simulé.
// node outils/essai-cartes-relief.js "$PWD" <dossier>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'); const racine = process.argv[2], S = process.argv[3] || __dirname;
let ko = 0; const ok = (c, n, d) => { if (!c) ko++; console.log((c ? 'OK    ' : 'ÉCHEC ') + n + (c ? '' : ' -> ' + JSON.stringify(d))); };
(async () => { const nav = await chromium.launch(); const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
  for (const [nom, w, h, mob, rm] of [['tel', 390, 844, true, false], ['pc', 1280, 800, false, false], ['tel-calme', 390, 844, true, true]]) {
    const c = await nav.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, reducedMotion: rm ? 'reduce' : 'no-preference', deviceScaleFactor: 2 }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.clock.install({ time: new Date('2026-12-12T10:00:00+01:00') });
    await p.addInitScript(() => { try { localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'code-essai', prenom: 'Testeur', jour: '2026-12-12' })); } catch (e) {} });
    await p.route('http://x/**', r => { const u = new URL(r.request().url()); if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, ready: true, sapin: [12], classement: [], portes: [], profil: { a: [1, 1, 1, 0], b: 0 } }) }); const f = path.join(racine, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname)); fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ path: f, contentType: T[path.extname(f)] }) : r.fulfill({ status: 404, body: '' }); });
    await p.goto('http://x/?ouverture=non&rappel=non#sapin'); await p.clock.runFor(1500);
    await p.evaluate(() => { window.PharmacoBooster = { cartes: async () => ({ identifie: true, cartes: [{ type: 'revelation', elimine: { id: 'bureau', nom: 'Carte essai' } }, { type: 'enigme', k: 12, titre: 'Essai', texte: 'Texte de la carte pour essai.', options: ['Un', 'Deux'] }] }) }; avOpen(12); });
    await p.clock.runFor(1500);
    const b = p.locator('#avPanel [data-bo]'); ok(await b.count() === 1, nom + ' : bouton du booster présent');
    await b.scrollIntoViewIfNeeded(); await b.click(); await p.clock.runFor(1200);
    const film = await p.locator('.av-pl').count(); ok(rm ? film === 0 : film === 1, nom + ' : film d\'ouverture ' + (rm ? 'absent (mouvement réduit)' : 'lancé'), film);
    if (film) { await p.locator('.av-pl [data-pl="fin"]').click(); }
    await p.clock.runFor(3000);
    const z = await p.locator('.bdz').count();
    if (rm) { ok(z === 0, nom + ' : pas d\'ouverture automatique en mouvement réduit', z); await p.locator('.ap-bo .ap-ca .carte').first().click(); await p.clock.runFor(500); ok(await p.locator('.bdz .carte.cr').count() === 0 && await p.locator('.bdz .carte').count() === 1, nom + ' : carte en grand à plat'); }
    else {
      ok(z === 1, nom + ' : la première carte passe en grand après le film', z);
      const k = p.locator('.bdz .bdc > .carte'); ok(await k.evaluate(e => e.classList.contains('cr') && !!e.querySelector('.cr-gl') && !!e.querySelector('.tp')), nom + ' : carte tamponnée habillée (reflet, tampon)');
      const bx = await k.boundingBox();
      if (mob) { const cdp = await c.newCDPSession(p); const pt = (x, y) => [{ x, y }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(bx.x + bx.width / 2, bx.y + bx.height / 2) }); for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(bx.x + bx.width / 2 + i * 22, bx.y + bx.height / 2) }); await p.clock.runFor(200);
        const ry = await k.evaluate(e => parseFloat(e.style.getPropertyValue('--ry'))); ok(ry > 5, nom + ' : le doigt glissé de côté incline la carte', ry); await p.screenshot({ path: S + '/' + nom + '.png' });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await p.clock.runFor(700);
        ok(await p.locator('.bdz .bdc.zz').count() === 0, nom + ' : le doigt relevé ne double pas la carte'); }
      else { await p.mouse.move(bx.x + bx.width * .85, bx.y + bx.height * .2); await p.clock.runFor(300); await p.waitForTimeout(800); const v = await k.evaluate(e => [parseFloat(e.style.getPropertyValue('--ry')), parseFloat(e.style.getPropertyValue('--rx')), getComputedStyle(e.querySelector('.cr-gl')).opacity, getComputedStyle(e.querySelector('.tp')).translate]); ok(v[0] > 5 && v[1] > 5 && +v[2] > .5 && v[3] !== 'none', nom + ' : la souris incline, le reflet paraît, le tampon se décale', v); await p.screenshot({ path: S + '/' + nom + '.png' }); await p.mouse.move(5, 5); await p.clock.runFor(700); }
      ok(Math.abs(await k.evaluate(e => parseFloat(e.style.getPropertyValue('--ry')))) < .01, nom + ' : la carte revient à plat');
      await p.locator('.bdz [data-bn="1"]').click(); await p.clock.runFor(400);
      ok(await p.locator('.bdz .bdc > .carte.en.cr .cr-gl').count() === 1, nom + ' : la carte suivante (énigme) est habillée aussi');
      await p.locator('.bdz .bdc > .carte').click({ position: { x: 20, y: 20 } }); await p.clock.runFor(400); ok(await p.locator('.bdz .bdc.zz').count() === 1, nom + ' : un toucher simple double encore la carte');
      await p.locator('.bdz > button').click(); await p.clock.runFor(400); ok(await p.locator('.bdz').count() === 0, nom + ' : « Fermer » referme'); await p.clock.runFor(3000); ok(await p.locator('.bdz').count() === 0, nom + ' : pas de réouverture automatique'); }
    ok(errs.length === 0, nom + ' : aucune erreur de page', errs); await c.close(); }
  await nav.close(); console.log(ko ? ko + ' échec(s)' : 'Tout est bon.'); process.exit(ko ? 1 : 0); })();
