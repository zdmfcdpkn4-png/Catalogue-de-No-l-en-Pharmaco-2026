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
  const nav = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); // la chanson démarre seule, comme après un toucher
  const essai = async (identifie, largeur, epreuve) => {
    const depot = {};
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
        // Serveur simulé : série ballotin, guirlande, bûche ; dépôt unique ; verdict juste ou faux aussitôt, sans solution.
        const CH = ['ballotin', 'guirlande', 'buche'], i = CH.indexOf(b.grille);
        if (b.pose) {
          if (depot[b.grille]) return route.fulfill({ status: 409, body: '{"erreur":"deja"}' });
          if (i > 0 && !(depot[CH[i - 1]] && depot[CH[i - 1]].verdict.juste)) return route.fulfill({ status: 403, body: '{"erreur":"chaine"}' });
          const gr = CT.GRILLES.find(x => x.id === b.grille), juste = CT.controler(gr, b.pose).ok;
          depot[b.grille] = { pose: b.pose, verdict: juste ? { juste: true, coupable: CT.coupable(gr, b.pose) } : { juste: false } };
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ casse: depot[b.grille] || { pose: null, verdict: null } }) });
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
    ok(onglets.length === 4 && /^Essai/.test(onglets[0]) && /^Tentative 6 x 6/.test(onglets[1]) && /verrouillée/.test(onglets[2]) && /verrouillée/.test(onglets[3]) && /pion/.test(await page.textContent('#avPanel .ct-recit')), 'essai à volonté, tentative 6 x 6 ouverte, 7 x 7 et 8 x 8 verrouillées (' + onglets.join(' | ') + ')');
    // Musique : la chanson de la goutte continue pendant la partie (lecture, plein écran, retour).
    const son = () => page.evaluate(() => { const a = document.querySelector('#avPanel audio'); return a ? { lit: !a.paused, t: a.currentTime } : null; });
    const son0 = await son();
    await page.click('#avPanel [data-a="plein"]');
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.querySelectorAll('.ct').length === 1 && document.querySelector('body > .ct.ct-plein') !== null), 'plein écran : le jeu passe au premier plan, un seul exemplaire');
    await page.screenshot({ path: path.join(dossier, (identifie ? 'id' : 'anon') + '-' + largeur + '-plein.png') });
    const lg = await page.evaluate(() => { const l = document.querySelector('.ct-plein .ct-leg'), z = document.querySelector('.ct-plein .ct-zone'), r = l && l.getBoundingClientRect(), d = document.querySelector('.ct-plein'); return l ? { h: r.height, n: l.querySelectorAll('svg').length, zl: z.getBoundingClientRect().width, deb: d.scrollWidth > d.clientWidth + 1 } : null; });
    ok(lg && lg.h > 10 && lg.n > 0 && lg.zl >= 200 && !lg.deb, 'plein écran : la légende des meubles reste visible, sans débordement (' + JSON.stringify(lg) + ')');
    await page.click('.ct-plein [data-a="plein"]');
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => document.querySelectorAll('.ct').length === 1 && document.querySelector('#avPanel .ct-sapin.ct') !== null), 'sortie du plein écran : retour dans la goutte');
    await page.waitForTimeout(600);
    const son1 = await son();
    ok(son0 && son0.lit && son1 && son1.lit && son1.t > son0.t, 'musique : la chanson joue toujours après le plein écran (' + (son0 ? son0.t.toFixed(1) : '-') + ' s puis ' + (son1 ? son1.t.toFixed(1) : '-') + ' s)');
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
      ok(!!depot.ballotin && !(await page.$('#avPanel [data-a="clore"]')) && /suivant ouvert/.test(await page.textContent('#avPanel .ct-etat')), 'épreuve : dépôt unique, verdict juste aussitôt, dossier suivant ouvert');
      await page.click('#avPanel .ct-c[data-r="0"][data-c="0"]');
      ok(/scellé/.test(await page.textContent('#avPanel .ct-etat')), 'épreuve : plus rien ne bouge après le dépôt');
      await page.click('#avPanel [role="tab"][data-g="1"]'); await page.waitForTimeout(200); // réaffiche le verdict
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
    // Série : 7 x 7 ouvert par le 6 x 6 juste. En épreuve, on le dépose faux (la série s'arrête, 8 x 8 fermé) ;
    // sinon on le dépose juste, puis le 8 x 8.
    const deposer = async (gx, pose) => {
      for (const p of gx.persos) { await page.click('#avPanel .ct-perso[data-o="' + p.id + '"]'); await page.click('#avPanel .ct-c[data-r="' + pose[p.id][0] + '"][data-c="' + pose[p.id][1] + '"]'); }
      await page.click('#avPanel [data-a="clore"]'); await page.click('#avPanel [data-a="clore"]'); await page.waitForTimeout(700);
      return (await page.textContent('#avPanel .ct-etat')).trim();
    };
    await page.click('#avPanel [role="tab"][data-g="2"]'); await page.waitForTimeout(200);
    const g7 = CT.GRILLES[2], s7 = enumerer(g7, 1)[0];
    ok(!!(await page.$('#avPanel .ct-zone')) && (!epreuve || /2 points/.test(await page.textContent('#avPanel [data-a="clore"]'))), 'série : 7 x 7 ouvert' + (epreuve ? ', « Déposer le dossier (2 points) »' : ''));
    if (epreuve) {
      // Pose fausse : on échange les colonnes de deux personnages, sur deux cases libres.
      const P7 = CT.preparer(g7), ids = g7.persos.map(p => p.id); let faux = null;
      for (let i = 0; i < ids.length && !faux; i++) for (let j = i + 1; j < ids.length && !faux; j++) { const q = JSON.parse(JSON.stringify(s7)); [q[ids[i]][1], q[ids[j]][1]] = [q[ids[j]][1], q[ids[i]][1]]; if (P7.libre[q[ids[i]][0]][q[ids[i]][1]] && P7.libre[q[ids[j]][0]][q[ids[j]][1]]) faux = q; }
      const m = await deposer(g7, faux);
      ok(/Dossier faux : 0 point\. La bonne pose sera montrée à la clôture\. Dossier suivant ouvert/.test(m), 'série : 7 x 7 faux, verdict sans la solution, dossier suivant ouvert');
      await page.click('#avPanel [role="tab"][data-g="3"]'); await page.waitForTimeout(200);
      ok(Boolean(await page.$('#avPanel .ct-zone')) && !/sous scellé/.test(await page.textContent('#avPanel .ct-etat')) && !depot.buche, 'série : 8 x 8 ouvert après un 7 x 7 faux (une grille fausse n\'arrête plus la série)');
    } else {
      ok(/Dossier libéré/.test(await deposer(g7, s7)), 'série : 7 x 7 juste');
      await page.click('#avPanel [role="tab"][data-g="3"]'); await page.waitForTimeout(200);
      const g8 = CT.GRILLES[3], s8 = enumerer(g8, 1)[0];
      ok(/Dossier libéré/.test(await deposer(g8, s8)), 'série : 8 x 8 ouvert puis juste');
    }
    const son2 = await son();
    ok(son2 && son2.lit && son2.t > son1.t, 'musique : la chanson joue toujours après les dépôts (' + (son2 ? son2.t.toFixed(1) : '-') + ' s)');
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
