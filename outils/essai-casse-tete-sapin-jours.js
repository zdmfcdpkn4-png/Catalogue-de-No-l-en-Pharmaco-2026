// Banc d'essai des séances du 6, du 11, du 15, du 20 et du 25 décembre (casse-tete-sapin.js), sur la vraie page index.html.
//   node outils/essai-casse-tete-sapin-jours.js [dossier des captures]      (JOURS=11 pour un seul jour ; par défaut 6, 11, 15, 20 et 25)
// Serveur local de fichiers, API simulée (faux participants, aucun vrai nom), horloge fixée au jour de la goutte à 10 h.
// Pour chaque jour (6, 11, 15 et 20), trois profils : joueur identifié, joueur du groupe restreint, serveur muet ;
// à 390 et 1280 px. Contrôles : le ticket du jour reste en tête, le casse-tête se glisse après le booster sans le gêner
// (booster toujours visible et touchable, groupe restreint compris) ; onglets de la séance du jour (essai, puis
// 6 x 6, 7 x 7 et 8 x 8 verrouillées) ; essai libre ; série : 6 x 6 juste (5 points), 7 x 7 faux, 8 x 8 fermé
// (épreuve simulée) ou série jouée juste (serveur muet) ; zones de toucher de 44 px ; pas de défilement horizontal ;
// la goutte du 1er garde sa séance, la goutte du 12 n'a pas de casse-tête ; aucune erreur JavaScript.
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require('playwright');
const CT = require('../casse-tete.js');
const { enumerer } = require('./casse-tete-solveur.js');
const racine = path.join(__dirname, '..');
const dossier = process.argv[2] || path.join(require('os').tmpdir(), 'essai-casse-tete-sapin-jours');
fs.mkdirSync(dossier, { recursive: true });
let echecs = 0;
const ok = (c, t) => { console.log((c ? 'OK   ' : 'ECHEC ') + t); if (!c) echecs++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };
const FAUX = ['Testeur', 'Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel'];
const grille = id => CT.GRILLES.find(g => g.id === id);

(async () => {
  const serveur = http.createServer((q, r) => {
    const f = path.join(racine, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!f.startsWith(racine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  }).listen(0);
  const base = 'http://127.0.0.1:' + serveur.address().port + '/';
  const nav = await chromium.launch();
  const essai = async (jour, profil, largeur) => {
    const S = CT.SEANCES[jour], muet = profil === 'muet', groupe = profil === 'groupe';
    const nom = jour + ' déc., ' + profil + ', ' + largeur + ' px';
    const depot = {};
    // Le 25, la goutte lance son film puis le booster tout seuls (contrôle de l'enchaînement : session Sapin) ; ici, mouvement réduit.
    const ctx = await nav.newContext({ viewport: { width: largeur, height: 900 }, deviceScaleFactor: 1, reducedMotion: jour === 25 ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    const erreurs = [];
    page.on('pageerror', e => erreurs.push(e.message));
    await page.clock.install({ time: new Date('2026-12-' + String(jour).padStart(2, '0') + 'T10:00:00+01:00') });
    await page.route('**/api/**', (route, q) => {
      if (!q.url().includes('/api/enigme')) return route.fulfill({ status: 404, body: '{}' });
      if (q.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ready: false }) });
      if (muet) return route.fulfill({ status: 500, body: '{}' });
      const b = JSON.parse(q.postData() || '{}');
      if (b.action === 'casse') {
        // Serveur simulé : la série du jour ; dépôt unique ; verdict juste ou faux aussitôt, sans solution ; 400 hors série.
        const CH = S.serie, i = CH.indexOf(b.grille);
        if (i < 0) return route.fulfill({ status: 400, body: '{"erreur":"grille"}' });
        if (b.pose) {
          if (depot[b.grille]) return route.fulfill({ status: 409, body: '{"erreur":"deja"}' });
          if (i > 0 && !(depot[CH[i - 1]] && depot[CH[i - 1]].verdict.juste)) return route.fulfill({ status: 403, body: '{"erreur":"chaine"}' });
          const gr = grille(b.grille), juste = CT.controler(gr, b.pose).ok;
          depot[b.grille] = { pose: b.pose, verdict: juste ? { juste: true, coupable: CT.coupable(gr, b.pose) } : { juste: false } };
        }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ casse: depot[b.grille] || { pose: null, verdict: null } }) });
      }
      const classement = FAUX.map((p, i) => ({ p, a: [i * 3 % 30, i % 5, i % 7, 0], b: i % 5 }));
      const sapin = Array.from({ length: jour }, (x, i) => i + 1);
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(Object.assign({ ok: true, classement, sapin, profil: b.prenom ? { a: [1, 1, 1, 0], b: 0 } : undefined }, groupe ? { groupe: true } : {})) });
    });
    if (!muet) await page.addInitScript(([g, j]) => { try { localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify(Object.assign({ code: 'code-essai', prenom: 'Testeur', jour: '2026-12-' + String(j).padStart(2, '0') }, g ? { gr: 1 } : {}))); } catch (e) {} }, [groupe, jour]);
    await page.goto(base + 'index.html#sapin');
    await page.waitForTimeout(800);
    if (muet) { await page.fill('#avent input', 'code-essai'); await page.click('#avent form button, #avent button[type="submit"]'); await page.waitForTimeout(800); }
    await page.evaluate(j => avOpen(j), jour);
    await page.waitForSelector('#avPanel .ct-sapin .ct-zone', { timeout: 8000 }).catch(() => {});
    const z = await page.$('#avPanel .ct-sapin .ct-zone');
    ok(!!z, nom + ' : la goutte reçoit le casse-tête');
    if (!z) { await page.screenshot({ path: path.join(dossier, 'echec-' + jour + '-' + profil + '-' + largeur + '.png'), fullPage: true }); console.log(erreurs); await ctx.close(); return; }
    // Ticket en tête, casse-tête en fin de goutte, après le booster.
    const ordre = await page.evaluate(m => { const p = document.querySelector('#avPanel'), k = [...p.children]; const i = s => k.findIndex(e => e.matches(s) || e.querySelector(s)); return { tk: i(m), bo: i('.ap-bo'), ct: i('.ct-sapin'), n: k.length }; }, jour === 25 ? '.ap-vx' : '.ap-tk');
    ok(ordre.tk >= 0 && ordre.ct === ordre.n - 1 && (ordre.bo < 0 || ordre.bo < ordre.ct), (jour === 25 ? 'certificat' : 'ticket') + ' en tête, casse-tête en dernier, après le booster (' + JSON.stringify(ordre) + ')');
    const bo = await page.evaluate(() => { const b = document.querySelector('#avPanel [data-bo]'); if (!b) return null; const r = b.getBoundingClientRect(); b.scrollIntoView({ block: 'center' }); const q = b.getBoundingClientRect(); const e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return { visible: r.width > 0 && r.height > 0, dessus: !!e && b.contains(e), quoi: e ? e.tagName + '.' + e.className : null, r: [Math.round(q.top), Math.round(q.height)] }; });
    { // groupe restreint compris : depuis son enquête individuelle (30 novembre), le booster lui est ouvert aussi
      // Playwright fait défiler jusqu'au bouton et vérifie qu'il recevrait le toucher (visible, stable, non recouvert), sans cliquer.
      let touchable = false; try { await page.click('#avPanel [data-bo]', { trial: true, timeout: 3000 }); touchable = true; } catch (e) {}
      ok(bo && bo.visible && touchable, 'booster visible et touchable, rien ne le recouvre'); }
    ok(await page.$eval('#avPanel .ct-regles', e => !e.open && /Règles/.test(e.querySelector('summary').textContent)), 'règles repliées par défaut');
    ok(await page.$eval('#avPanel .ct-sapin', (e, j) => e.dataset.jour === String(j) && e.getAttribute('aria-label').includes(j + ' décembre'), jour), 'séance étiquetée au ' + jour + ' décembre');
    const onglets = await page.$$eval('#avPanel .ct-onglets [role="tab"]', l => l.map(x => x.textContent));
    const ge = grille(S.essai);
    ok(onglets.length === 1 + S.serie.length && /^Essai/.test(onglets[0]) && /^Tentative 6 x 6/.test(onglets[1]) && onglets.slice(2).every(o => /verrouillée/.test(o)) && (await page.textContent('#avPanel .ct-recit')).replace(/\s+/g, ' ').trim() === ge.recit.replace(/\s+/g, ' '), 'onglets de la séance (' + onglets.join(' | ') + '), essai « ' + ge.titre + ' »');
    const noms = await page.$$eval('#avPanel .ct-perso .ct-nm', l => l.map(x => x.textContent));
    if (muet) ok(noms[0] === ge.persos[0].nom, 'serveur muet : personnages-objets de la séance (' + noms.slice(0, 3).join(', ') + ')');
    else ok(noms.filter((n, i) => ge.persos[i] && ge.persos[i].role === 'suspect').every(n => FAUX.includes(n) && n !== 'Testeur'), 'suspects = pseudos de participants, sans le joueur : ' + noms.slice(0, 5).join(', '));
    const poser = async (gx, pose) => { for (const p of gx.persos) { await page.click('#avPanel .ct-perso[data-o="' + p.id + '"]'); await page.click('#avPanel .ct-c[data-r="' + pose[p.id][0] + '"][data-c="' + pose[p.id][1] + '"]'); } };
    // Essai : libre, sans dépôt.
    await poser(ge, enumerer(ge, 1)[0]);
    ok(/^Clore le dossier$/.test(await page.textContent('#avPanel [data-a="clore"]')), 'essai : clôture libre, sans dépôt');
    await page.click('#avPanel [data-a="clore"]'); await page.waitForTimeout(400);
    ok(/Dossier libéré/.test(await page.textContent('#avPanel .ct-etat')), 'essai résolu');
    // Série.
    const deposer = async (gx, pose) => { await poser(gx, pose); await page.click('#avPanel [data-a="clore"]'); await page.click('#avPanel [data-a="clore"]'); await page.waitForTimeout(700); return (await page.textContent('#avPanel .ct-etat')).trim(); };
    const [g6, g7, g8, g9] = S.serie.map(grille);
    await page.click('#avPanel [role="tab"][data-g="1"]'); await page.waitForTimeout(200);
    if (!muet) ok(/5 points/.test(await page.textContent('#avPanel [data-a="clore"]')), 'épreuve : « Déposer le dossier (5 points) »');
    const m6 = await deposer(g6, enumerer(g6, 1)[0]);
    ok(/Dossier libéré/.test(m6) && (muet || (/\+5 points/.test(m6) && depot[g6.id])), '6 x 6 juste : ' + m6);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pas de défilement horizontal');
    const t = await page.$$eval('#avPanel .ct button', l => l.map(b => { const r = b.getBoundingClientRect(); return [Math.min(r.width, r.height), b.className]; }));
    const mini = t.reduce((a, x) => (x[0] < a[0] ? x : a), [1e9, '']);
    ok(mini[0] >= 44, 'zones de toucher de 44 px au moins (plus petite : ' + mini[0].toFixed(1) + ' px, ' + mini[1] + ')');
    await page.$eval('#avPanel .ct-sapin', e => e.scrollIntoView());
    await page.screenshot({ path: path.join(dossier, jour + '-' + profil + '-' + largeur + '.png') });
    await page.click('#avPanel [role="tab"][data-g="2"]'); await page.waitForTimeout(200);
    const s7 = enumerer(g7, 1)[0];
    if (!muet) {
      ok(/2 points/.test(await page.textContent('#avPanel [data-a="clore"]')), 'série : 7 x 7 ouvert, « Déposer le dossier (2 points) »');
      const P7 = CT.preparer(g7), ids = g7.persos.map(p => p.id); let faux = null;
      for (let i = 0; i < ids.length && !faux; i++) for (let j = i + 1; j < ids.length && !faux; j++) { const q = JSON.parse(JSON.stringify(s7)); [q[ids[i]][1], q[ids[j]][1]] = [q[ids[j]][1], q[ids[i]][1]]; if (P7.libre[q[ids[i]][0]][q[ids[i]][1]] && P7.libre[q[ids[j]][0]][q[ids[j]][1]]) faux = q; }
      ok(/Dossier faux : 0 point\./.test(await deposer(g7, faux)), 'série : 7 x 7 faux, 0 point, sans la solution');
      await page.click('#avPanel [role="tab"][data-g="3"]'); await page.waitForTimeout(200);
      ok(Boolean(await page.$('#avPanel .ct-zone')) && !/sous scellé/.test(await page.textContent('#avPanel .ct-etat')) && !depot[g8.id], 'série : 8 x 8 ouvert après un 7 x 7 faux (une grille fausse n\'arrête plus la série)');
    } else {
      ok(/Dossier libéré/.test(await deposer(g7, s7)), 'série : 7 x 7 juste');
      await page.click('#avPanel [role="tab"][data-g="3"]'); await page.waitForTimeout(200);
      ok(/Dossier libéré/.test(await deposer(g8, enumerer(g8, 1)[0])), 'série : 8 x 8 ouvert puis juste');
      if (g9) { await page.click('#avPanel [role="tab"][data-g="4"]'); await page.waitForTimeout(200);
        // Plan au contour irrégulier (grille experte du 25, 23 décembre) : cases hors plan marquées, refusées au toucher, contour seul dessiné.
        const nh = g9.plan.join('').split('').filter(x => x === '-').length;
        if (nh) {
          ok(await page.$$eval('#avPanel .ct-c.ct-hors', l => l.length) === nh, 'contour irrégulier : ' + nh + ' cases hors du plan marquées');
          await page.click('#avPanel .ct-c.ct-hors'); await page.waitForTimeout(150);
          ok(/Hors du plan/.test(await page.textContent('#avPanel .ct-etat')), 'contour irrégulier : case hors du plan refusée au toucher');
          ok(/hors du plan/.test(await page.textContent('#avPanel .ct-leg')), 'contour irrégulier : légende « hors du plan »');
          await page.$eval('#avPanel .ct-zone', e => e.scrollIntoView());
          await page.screenshot({ path: path.join(dossier, jour + '-' + profil + '-' + largeur + '-forme.png') });
        }
        ok(/Dossier libéré/.test(await deposer(g9, enumerer(g9, 1)[0])), 'série : quatrième niveau (' + g9.n + ' x ' + g9.n + ') ouvert puis juste'); }
    }
    // Les autres gouttes : le 1er garde sa séance, le 12 n'a rien.
    await page.evaluate(() => avOpen(1));
    await page.waitForSelector('#avPanel .ct-sapin .ct-zone', { timeout: 8000 }).catch(() => {});
    ok(await page.evaluate(() => { const s = document.querySelector('#avPanel .ct-sapin'); return !!s && s.dataset.jour === '1' && !!document.querySelector('#avPanel .ap-song'); }) && /pion/.test(await page.textContent('#avPanel .ct-recit')), 'la goutte du 1er garde sa séance (essai du pion jaune)');
    if (jour > 12) { await page.evaluate(() => avOpen(12)); await page.waitForTimeout(400); ok(!(await page.$('#avPanel .ct-sapin')), 'la goutte du 12 n\'a pas de casse-tête'); }
    ok(!erreurs.length, 'aucune erreur JavaScript' + (erreurs.length ? ' : ' + erreurs.join(' | ') : ''));
    await ctx.close();
  };
  for (const jour of (process.env.JOURS || '6,11,15,20,25').split(',').map(Number)) for (const profil of ['identifie', 'groupe', 'muet']) for (const l of [390, 1280]) await essai(jour, profil, l);
  await nav.close(); serveur.close();
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon. Captures : ' + dossier);
  process.exit(echecs ? 1 : 0);
})();
