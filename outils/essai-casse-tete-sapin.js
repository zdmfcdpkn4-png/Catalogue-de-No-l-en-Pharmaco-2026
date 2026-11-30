// Banc d'essai du casse-tête dans la goutte du 1er décembre (casse-tete-sapin.js), sur la vraie page index.html.
//   node outils/essai-casse-tete-sapin.js [dossier des captures]
// Serveur local de fichiers, API simulée (faux participants, aucun vrai nom), horloge fixée au 1er décembre 2026 à 10 h.
// Contrôles : rien n'est chargé avant l'ouverture de la goutte ; la goutte 1 garde sa chanson et reçoit le casse-tête
// (grille facile seule) ; les suspects portent les pseudos et avatars des participants, le joueur lui-même exclu ;
// les indices reprennent les pseudos ; partie jouée jusqu'au coupable, avec projecteur de fin ; la goutte 2 n'a pas
// de casse-tête ; serveur muet (sapin ouvert sans identification), les personnages-objets reviennent ; aucune erreur JavaScript.
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require('playwright');
const CT = require('../casse-tete.js');
const { enumerer } = require('./casse-tete-solveur.js');
const racine = path.join(__dirname, '..');
const dossier = process.argv[2] || path.join(require('os').tmpdir(), 'essai-casse-tete-sapin');
fs.mkdirSync(dossier, { recursive: true });
let echecs = 0;
const ok = (c, t) => { console.log((c ? 'OK   ' : 'ECHEC ') + t); if (!c) echecs++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };
const FAUX = ['Testeur', 'Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf'];

(async () => {
  const serveur = http.createServer((q, r) => {
    const f = path.join(racine, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!f.startsWith(racine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  }).listen(0);
  const base = 'http://127.0.0.1:' + serveur.address().port + '/';
  const nav = await chromium.launch();
  const essai = async (identifie, largeur, epreuve) => {
    const depot = { pose: null, verdict: null };
    const nomEssai = (identifie ? 'identifié' : 'anonyme') + ' ' + largeur + ' px';
    const ctx = await nav.newContext({ viewport: { width: largeur, height: 900 }, deviceScaleFactor: largeur < 500 ? 2 : 1 });
    const page = await ctx.newPage();
    const erreurs = [], charges = [];
    page.on('pageerror', e => erreurs.push(e.message));
    page.on('request', q => charges.push(q.url()));
    await page.clock.install({ time: new Date('2026-12-01T10:00:00+01:00') });
    await page.route('**/api/**', (route, q) => {
      if (!q.url().includes('/api/enigme')) return route.fulfill({ status: 404, body: '{}' });
      if (q.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ready: false }) });
      if (!identifie) return route.fulfill({ status: 500, body: '{}' }); // serveur muet : le sapin s'ouvre sans identification
      const b = JSON.parse(q.postData() || '{}');
      if (epreuve && b.action === 'casse') {
        if (b.pose) { if (depot.pose) return route.fulfill({ status: 409, body: '{}' }); depot.pose = b.pose; }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ casse: depot }) });
      }
      const classement = FAUX.map((p, i) => ({ p, a: [i * 3 % 30, i % 5, i % 7, 0], b: i % 5 }));
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, classement, sapin: [1], profil: b.prenom ? { a: [1, 1, 1, 0], b: 0 } : undefined }) });
    });
    if (identifie) await page.addInitScript(() => { try { localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'code-essai', prenom: 'Testeur', jour: '2026-12-01' })); } catch (e) {} });
    await page.goto(base + 'index.html#sapin');
    await page.waitForTimeout(800);
    if (!identifie) { // code d'équipe saisi, serveur muet : le sapin s'ouvre sans identification
      await page.fill('#avent input', 'code-essai'); await page.click('#avent form button, #avent button[type="submit"]');
      await page.waitForTimeout(800);
    }
    ok(!charges.some(u => /casse-tete\.js/.test(u)), nomEssai + ' : casse-tete.js pas chargé avant la goutte');
    await page.evaluate(() => { if (typeof avOpen === 'function') avOpen(1); });
    await page.waitForSelector('#avPanel .ct-sapin .ct-zone', { timeout: 8000 }).catch(() => {});
    const z = await page.$('#avPanel .ct-sapin .ct-zone');
    ok(!!z, nomEssai + ' : la goutte 1 reçoit le casse-tête');
    if (!z) { await page.screenshot({ path: path.join(dossier, 'echec.png'), fullPage: true }); console.log(erreurs); await ctx.close(); return; }
    ok(!!(await page.$('#avPanel .ap-song')), 'la chanson reste en tête de la goutte');
    const onglets = await page.$$eval('#avPanel .ct-onglets [role="tab"]', l => l.map(x => x.textContent));
    ok(onglets.length === 2 && /^Essai/.test(onglets[0]) && /^Tentative/.test(onglets[1]) && /pion/.test(await page.textContent('#avPanel .ct-recit')), 'deux grilles 6 x 6 : essai à volonté puis tentative unique (' + onglets.join(' | ') + ')');
    await page.click('#avPanel [data-a="plein"]');
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.querySelectorAll('.ct').length === 1 && document.querySelector('body > .ct.ct-plein') !== null), 'plein écran : le jeu passe au premier plan, un seul exemplaire');
    await page.screenshot({ path: path.join(dossier, (identifie ? 'id' : 'anon') + '-' + largeur + '-plein.png') });
    await page.click('.ct-plein [data-a="plein"]');
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.querySelectorAll('.ct').length === 1 && document.querySelector('#avPanel .ct-sapin.ct') !== null), 'sortie du plein écran : retour dans la goutte');
    const noms = await page.$$eval('#avPanel .ct-perso .ct-nm', l => l.map(x => x.textContent));
    // Essai : joué et clos librement, sans dépôt.
    const ge = CT.GRILLES[0], se = enumerer(ge, 1)[0];
    for (const p of ge.persos) { await page.click('#avPanel .ct-perso[data-o="' + p.id + '"]'); await page.click('#avPanel .ct-c[data-r="' + se[p.id][0] + '"][data-c="' + se[p.id][1] + '"]'); }
    ok(/^Clore le dossier$/.test(await page.textContent('#avPanel [data-a="clore"]')), 'essai : clôture libre, sans dépôt');
    await page.click('#avPanel [data-a="clore"]'); await page.waitForTimeout(400);
    ok(/Dossier libéré/.test(await page.textContent('#avPanel .ct-etat')), 'essai résolu : ' + (await page.textContent('#avPanel .ct-etat')).trim());
    await page.click('#avPanel [role="tab"][data-g="1"]'); await page.waitForTimeout(200);
    const g = CT.GRILLES[1], sol = enumerer(g, 1)[0];
    if (identifie) {
      const suspects = noms.slice(0, 5);
      ok(suspects.every(n => FAUX.includes(n)) && !suspects.includes('Testeur') && new Set(suspects).size === 5, 'suspects = pseudos de participants, sans le joueur : ' + suspects.join(', '));
      ok((await page.$$('#avPanel .ct-perso .ct-av-m svg')).length === 5, 'avatars des participants dessinés');
      const ind = await page.$$eval('#avPanel .ct-indices b', l => l.map(x => x.textContent));
      ok(ind.slice(0, 5).join() === suspects.join(), 'indices au nom des participants');
    } else ok(noms[0] === 'Mme Pipette', 'sans joueur identifié : personnages-objets (' + noms.slice(0, 5).join(', ') + ')');
    await page.evaluate(() => document.querySelector('#avPanel .ct-sapin').scrollIntoView());
    for (const p of g.persos) {
      await page.click('#avPanel .ct-perso[data-o="' + p.id + '"]');
      await page.click('#avPanel .ct-c[data-r="' + sol[p.id][0] + '"][data-c="' + sol[p.id][1] + '"]');
      if (p.id === 'ampoule') { await page.waitForTimeout(250); await page.screenshot({ path: path.join(dossier, (identifie ? 'id' : 'anon') + '-' + largeur + '-entree.png') }); }
    }
    await page.waitForTimeout(700);
    if (epreuve) {
      ok(/5 points/.test(await page.textContent('#avPanel [data-a="clore"]')), 'épreuve : bouton « Déposer le dossier (5 points) »');
      await page.click('#avPanel [data-a="clore"]');
      ok(!depot.pose && /Confirmer/.test(await page.textContent('#avPanel [data-a="clore"]')), 'épreuve : confirmation demandée avant le dépôt');
      await page.click('#avPanel [data-a="clore"]');
      await page.waitForTimeout(600);
      ok(!!depot.pose && /Dossier scellé/.test(await page.textContent('#avPanel .ct-etat')) && !(await page.$('#avPanel [data-a="clore"]')), 'épreuve : dépôt unique enregistré, dossier scellé, verdict à la clôture');
      await page.click('#avPanel .ct-c[data-r="0"][data-c="0"]');
      ok(/scellé/.test(await page.textContent('#avPanel .ct-etat')), 'épreuve : plus rien ne bouge après le dépôt');
      depot.verdict = { juste: true, coupable: CT.coupable(g, sol), solution: sol }; // clôture simulée
      await page.evaluate(() => avOpen(2)); await page.waitForTimeout(200); await page.evaluate(() => avOpen(1));
      await page.waitForSelector('#avPanel .ct-zone.ct-fin', { timeout: 5000 }).catch(() => {});
    } else {
      ok(/définitif/.test(await page.textContent('#avPanel [data-a="clore"]')), 'tentative sans serveur : « Déposer le dossier (définitif) », une seule tentative');
      await page.click('#avPanel [data-a="clore"]'); await page.click('#avPanel [data-a="clore"]');
    }
    await page.waitForTimeout(900);
    const fin = await page.textContent('#avPanel .ct-etat');
    const coup = noms[g.persos.findIndex(p => p.id === CT.coupable(g, sol))];
    ok(/Dossier libéré/.test(fin) && fin.includes(coup) && (!epreuve || /\+5 points/.test(fin)), 'coupable désigné : ' + fin.trim());
    ok(await page.$eval('#avPanel .ct-zone', e => e.classList.contains('ct-fin')), 'projecteur de fin d\'enquête');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pas de défilement horizontal à ' + largeur + ' px');
    const t = await page.$$eval('#avPanel .ct button', l => l.map(b => { const r = b.getBoundingClientRect(); return [Math.min(r.width, r.height), b.className]; }));
    const mini = t.reduce((a, x) => (x[0] < a[0] ? x : a), [1e9, '']);
    ok(mini[0] >= 44, 'zones de toucher de 44 px au moins (plus petite : ' + mini[0].toFixed(1) + ' px, ' + mini[1] + ')');
    await page.$eval('#avPanel .ct-sapin', e => e.scrollIntoView());
    await page.screenshot({ path: path.join(dossier, (identifie ? 'id' : 'anon') + '-' + largeur + '-fin.png') });
    await page.evaluate(() => avOpen(2));
    await page.waitForTimeout(300);
    ok(!(await page.$('#avPanel .ct-sapin')), 'la goutte 2 n\'a pas de casse-tête');
    ok(!erreurs.length, 'aucune erreur JavaScript' + (erreurs.length ? ' : ' + erreurs.join(' | ') : ''));
    await ctx.close();
  };
  await essai(true, 390);
  await essai(true, 1280);
  await essai(false, 390);
  await essai(true, 390, true);
  await nav.close(); serveur.close();
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon. Captures : ' + dossier);
  process.exit(echecs ? 1 : 0);
})();
