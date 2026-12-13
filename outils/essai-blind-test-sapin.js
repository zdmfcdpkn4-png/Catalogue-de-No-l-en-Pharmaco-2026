// Banc d'essai du blind test de la goutte du 24 décembre (blind-test-sapin.js), sur la vraie page index.html.
//   node outils/essai-blind-test-sapin.js [dossier des captures]
// Plein écran, bal des meeples et révélation sur la scène compris (demande du pharmacien, 12 décembre).
// Serveur local de fichiers, action « blind » de /api/enigme simulée selon le contrat de l'orchestration, horloge
// fixée au 24 décembre à 10 h. Les airs du faux serveur sont des gammes et des arpèges inventés, sous des titres de
// démonstration : aucun vrai titre, aucune vraie mélodie, aucun code réel.
// Deux serveurs simulés : « jugé » (la vue porte `detail` après chaque air : verdict immédiat, 2 points par air,
// décision du pharmacien du 9 décembre) et « scellé » (`detail` à la clôture seulement : réponse scellée sans verdict).
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require('playwright');
const racine = path.join(__dirname, '..');
const dossier = process.argv[2] || path.join(require('os').tmpdir(), 'essai-blind-test-sapin');
fs.mkdirSync(dossier, { recursive: true });
let echecs = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? 'OK    ' : 'ÉCHEC ') + t); if (!c) echecs++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };

// Douze airs de démonstration : gammes et arpèges décalés, rien de reconnaissable.
const AIRS = Array.from({ length: 12 }, (x, i) => ({
  t: 'Air de démonstration ' + (i + 1), bpm: 200,
  n: (i % 2 ? [0, 4, 7, 12, 7, 4, 0] : [0, 2, 4, 5, 7, 9, 11, 12]).map(d => [60 + i + d, 0.5])
}));

// Le faux serveur d'un joueur : même contrat que api/enigme.js (lecture, lancer, rep ; refus delai, fini, close).
function fauxServeur(o) {
  const S = { t: null, opts: null, r: [], etat: o.etat || 'ouverte', appels: [], pannes: o.pannes || 0 };
  const tirer = () => { S.t = AIRS.map((x, i) => i).sort((a, b) => ((a * 7 + 3) % 12) - ((b * 7 + 3) % 12)).slice(0, 10); S.opts = S.t.map((a, k) => { const l = [a, (a + 3) % 12, (a + 6) % 12, (a + 9) % 12]; return l.slice(k % 4).concat(l.slice(0, k % 4)); }); };
  const dureeDe = k => (o.court === k + 1 ? 3 : 30);
  const echoir = () => { const c = S.r[S.r.length - 1]; if (c && c.c === undefined && (Date.now() - c.d) / 1000 > dureeDe(S.r.length - 1) + 1) c.c = -1; };
  const juste = i => S.r[i].c >= 0 && S.opts[i][S.r[i].c] === S.t[i];
  const vue = () => {
    const v = { etat: S.etat, jour: 24, ferme: '2026-12-29', nb: 10, i: 0, fini: false };
    if (!S.t) return v;
    echoir();
    const faits = S.r.filter(r => r.c !== undefined);
    v.i = faits.length; v.fini = v.i >= 10;
    const c = S.r[S.r.length - 1], k = S.r.length - 1;
    if (S.etat === 'ouverte' && c && c.c === undefined) { const a = AIRS[S.t[k]], d = dureeDe(k); v.q = { k: k + 1, notes: a.n, tempo: a.bpm, options: S.opts[k].map(i => AIRS[i].t), duree: d, reste: Math.max(0, Math.round(d - (Date.now() - c.d) / 1000)) }; }
    if (o.juge || S.etat === 'close') {
      v.detail = faits.map((r, i) => ({ titre: AIRS[S.t[i]].t, choix: r.c >= 0 ? AIRS[S.opts[i][r.c]].t : null, juste: juste(i), pts: juste(i) ? 2 : 0 }));
      v.bonnes = v.detail.filter(d => d.juste).length; v.pts = v.bonnes * 2; v.max = 20;
    }
    return v;
  };
  const traiter = b => {
    S.appels.push(b);
    if (o.muet) return [404, { error: 'blind' }];
    if (b.code !== 'code-essai') return [401, { error: 'code' }];
    if (!b.lancer && b.rep === undefined) return [200, { blind: vue() }];
    if (S.etat !== 'ouverte') return [403, { error: S.etat === 'avenir' ? 'avenir' : 'close', blind: vue() }];
    if (!S.t) tirer();
    echoir();
    const c = S.r[S.r.length - 1], cours = c && c.c === undefined;
    if (b.lancer) {
      if (!cours) { if (S.r.length >= 10) return [409, { error: 'fini', blind: vue() }]; S.r.push({ d: Date.now() }); }
      return [200, { ok: true, blind: vue() }];
    }
    if (!cours) return [S.r.length >= 10 ? 409 : 403, { error: S.r.length >= 10 ? 'fini' : 'delai', blind: vue() }];
    c.c = Number.isInteger(b.rep) && b.rep >= 0 && b.rep <= 3 ? b.rep : -1;
    return [200, { ok: true, blind: vue() }];
  };
  return { S, traiter, bonne: () => S.opts[S.r.length - 1].indexOf(S.t[S.r.length - 1]) };
}

(async () => {
  const serveur = http.createServer((q, r) => {
    const f = path.join(racine, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!f.startsWith(racine) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(r);
  }).listen(0);
  const base = 'http://127.0.0.1:' + serveur.address().port + '/';
  const nav = await chromium.launch();

  // Ouvre le sapin au jour donné, joueur identifié ou non, et la goutte demandée.
  const ouvrir = async (F, o) => {
    o = o || {};
    const ctx = await nav.newContext(Object.assign({ viewport: { width: o.largeur || 390, height: o.hauteur || 844 }, deviceScaleFactor: 2 }, o.largeur > 900 ? {} : { isMobile: true, hasTouch: true }, o.calme ? { reducedMotion: 'reduce' } : {}));
    const page = await ctx.newPage(), erreurs = [];
    page.on('pageerror', e => erreurs.push(e.message));
    await page.clock.install({ time: new Date('2026-12-24T10:00:00+01:00') });
    let coupe = 0;
    await page.route('**/api/**', (route, q) => {
      if (!q.url().includes('/api/enigme')) return route.fulfill({ status: 404, body: '{}' });
      if (q.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ready: false }) });
      const b = JSON.parse(q.postData() || '{}');
      if (b.action === 'blind') {
        if (b.rep !== undefined && F.S.pannes > 0) { F.S.pannes--; coupe++; return route.abort(); } // réseau coupé sur une réponse
        const [code, corps] = F.traiter(b);
        return route.fulfill({ status: code, contentType: 'application/json', body: JSON.stringify(corps) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, classement: [{ p: 'Testeur', a: [1, 1, 1, 0], b: 0 }, { p: 'Essai deux', a: [2, 2, 0, 0], b: 1 }, { p: 'Essai trois', a: [3, 0, 2, 0], b: 2 }], sapin: Array.from({ length: 24 }, (x, i) => i + 1), profil: b.prenom ? { a: [1, 1, 1, 0], b: 0 } : undefined }) });
    });
    await page.addInitScript(anonyme => {
      try { if (!anonyme) localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'code-essai', prenom: 'Testeur', jour: '2026-12-24' })); } catch (e) {}
      // Témoin des lectures : chaque oscillateur lancé par le xylophone est compté.
      const A = window.AudioContext; if (A) { const f = A.prototype.createOscillator; window.__osc = 0; A.prototype.createOscillator = function () { window.__osc++; return f.call(this); }; }
    }, Boolean(o.anonyme));
    await page.goto(base + 'index.html' + (o.requete || '') + '#sapin');
    await page.waitForTimeout(800);
    await page.evaluate(j => avOpen(j), o.goutte || 24);
    await page.waitForTimeout(o.attente || 1200);
    return { ctx, page, erreurs, coupes: () => coupe };
  };
  const texte = (page, s) => page.evaluate(x => { const e = document.querySelector(x); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, s);
  const vuePage = page => page.evaluate(() => { const z = document.querySelector('#avPanel .bt-sapin'); return z ? z.textContent.replace(/\s+/g, ' ').trim() : null; });

  /* ---------- Parcours complet, serveur « jugé », téléphone ---------- */
  let F = fauxServeur({ juge: true, court: 4, pannes: 1 });
  let { ctx, page, erreurs, coupes } = await ouvrir(F);
  const ordre = await page.evaluate(() => { const p = document.querySelector('#avPanel'), k = [...p.children]; const i = s => k.findIndex(e => e.matches(s) || e.querySelector(s)); return { bo: i('.ap-bo'), bt: i('.bt-sapin'), n: k.length, xy: Boolean(window.PharmacoXylophone), jour: (document.querySelector('.bt-sapin') || {}).dataset && document.querySelector('.bt-sapin').dataset.jour }; });
  ok(ordre.bt === ordre.n - 1 && ordre.bo >= 0 && ordre.bo < ordre.bt && ordre.jour === '24', 'goutte du 24 : le blind test en dernier, après le booster de l\'enquête (' + JSON.stringify(ordre) + ')');
  ok(ordre.xy, 'xylophone.js chargé à la demande, avant le premier geste');
  let touchable = false; try { await page.click('#avPanel [data-bo]', { trial: true, timeout: 3000 }); touchable = true; } catch (e) {}
  ok(touchable, 'booster de l\'enquête toujours touchable');
  ok(/Lancer le blind test/.test(await vuePage(page)) && /Montez le son/.test(await vuePage(page)) && await page.locator('.bt-regles li').count() === 3 && F.S.appels.every(a => !a.lancer), 'accueil : trois règles, rappel du son, rien de lancé');
  await page.$eval('.bt-sapin', e => e.scrollIntoView());
  await page.screenshot({ path: path.join(dossier, 'tel-accueil.png') });
  await page.locator('.bt-rideau').screenshot({ path: path.join(dossier, 'tel-rideau.png') });
  await page.click('.bt-go'); await page.waitForTimeout(150);
  ok(/Je confirme, je lance/.test(await vuePage(page)) && /en tant que Testeur/.test(await vuePage(page)) && F.S.appels.every(a => !a.lancer), 'validation avant le premier lancement : pseudo rappelé, toujours rien de lancé');
  await page.click('.bt-non'); await page.waitForTimeout(100);
  ok(/Lancer le blind test/.test(await vuePage(page)) && !/Je confirme/.test(await vuePage(page)), '« Pas maintenant » revient à l\'accueil');
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(900);
  const m1 = await page.evaluate(() => ({ t: document.querySelector('.bt-tete').textContent, opts: [...document.querySelectorAll('.bt-opt span')].map(e => e.textContent), sc: Boolean(document.querySelector('.bt-sapin .xy-sc')), joue: document.querySelector('.bt-sapin .xy').classList.contains('joue'), osc: window.__osc, son: window.PharmacoBlindSon, temps: document.querySelector('.bt-temps').textContent, sw: document.documentElement.scrollWidth }));
  ok(/Air 1 sur 10/.test(m1.t) && m1.opts.length === 4 && m1.opts.every(t => /^Air de démonstration \d+$/.test(t)), 'air 1 : progression « Air 1 sur 10 », quatre titres proposés');
  ok(m1.sc && m1.joue && m1.osc > 5, 'l\'air part seul après le lancement (éveil dans le geste), xylophone en ambiance de soirée');
  ok(m1.son === true && /^(29|30) s pour répondre$/.test(m1.temps), 'pendant l\'air : témoin PharmacoBlindSon posé, chrono visible (' + m1.temps + ')');
  ok(m1.sw <= 390, 'pas de défilement horizontal à 390 px');
  const ma = await page.evaluate(() => { const m = document.querySelector('.bt-sapin .xy-m'); if (!m) return {}; const n = x => getComputedStyle(m.querySelector(x)).animationName; return { parts: ['b', 'i', 's', 'em'].every(x => m.querySelector(x)), tete: m.querySelector('em').offsetWidth, bras: n('i'), manche: n('s') }; });
  ok(ma.parts && ma.tete === 15 && /xy-bras|none/.test(ma.bras) && /xy-manche|none/.test(ma.manche), 'mailloche réaliste dans le jeu : bras, manche, tête dure du xylophone (' + ma.tete + ' px), ombre');
  const pl = await page.evaluate(() => { const z = document.querySelector('.bt-sapin'), r = z.getBoundingClientRect(), o = [...document.querySelectorAll('.bt-opt')].map(b => b.getBoundingClientRect().bottom); return { plein: z.classList.contains('bt-plein'), l: r.width, h: r.height, bas: Math.max(...o), ih: innerHeight, decor: Boolean(z.querySelector('.xy.d-meeples')), dans: z.querySelectorAll('.xy-mp .mp').length, av: z.querySelectorAll('.xy-mp svg.pp-av').length, rid: z.querySelectorAll('.bt-ouv').length, dessus: document.elementFromPoint(195, 300) && Boolean(document.elementFromPoint(195, 300).closest('.bt-sapin')) }; });
  ok(pl.plein && pl.l === 390 && pl.h === pl.ih && pl.bas <= pl.ih && pl.dessus, 'air en plein écran : le bloc couvre la fenêtre, par-dessus la page, propositions à l\'écran (bas à ' + Math.round(pl.bas) + ' px sur ' + pl.ih + ')');
  ok(pl.decor && pl.dans === 6 && pl.av === 3 && pl.rid === 2, 'bal des meeples : six danseurs, dont les ' + pl.av + ' joueurs connus du serveur, rideau qui s\'ouvre');
  const cibles = await page.$$eval('.bt-sapin button', l => Math.min(...l.filter(b => b.offsetParent).map(b => { const r = b.getBoundingClientRect(); return Math.min(r.width, r.height); })));
  ok(cibles >= 44, 'zones de toucher de 44 px au moins (plus petite : ' + cibles.toFixed(0) + ' px)');
  await page.$eval('.bt-sapin', e => e.scrollIntoView());
  await page.screenshot({ path: path.join(dossier, 'tel-air.png') });
  // Bonne réponse, avec une coupure de réseau sur le premier envoi : la réponse est gardée puis renvoyée.
  await page.click('.bt-opt[data-k="' + F.bonne() + '"]'); await page.waitForTimeout(2600);
  ok(coupes() === 1 && F.S.r[0].c === F.S.opts[0].indexOf(F.S.t[0]), 'réseau coupé sur la réponse : gardée et renvoyée, scellée une seule fois côté serveur');
  ok(/Bien entendu : \+2 points/.test(await vuePage(page)) && /C'était « Air de démonstration \d+ »/.test(await vuePage(page)) && /Score 2/.test(await texte(page, '.bt-tete')) && await page.evaluate(() => window.PharmacoBlindSon === false), 'verdict immédiat : juste, bon titre, +2 points, score 2, témoin du son rendu');
  const rv = await page.evaluate(() => { const z = document.querySelector('.bt-sapin'); return { plein: z.classList.contains('bt-plein'), gagne: Boolean(z.querySelector('.xy.gagne')), pan: (z.querySelector('.xy-rv b') || {}).textContent, bon: z.querySelectorAll('.bt-opt.bon').length, faux: z.querySelectorAll('.bt-opt.faux').length, go: (z.querySelector('.bt-go') || {}).textContent, cf: z.querySelectorAll('.xy-cf').length }; });
  ok(rv.plein && rv.gagne && /^Air de démonstration \d+$/.test(rv.pan || '') && rv.bon === 1 && rv.faux === 0 && rv.go === 'Air suivant' && rv.cf > 0, 'révélation sur la scène : panneau au bon titre, proposition allumée, confettis, « Air suivant », toujours en plein écran');
  await page.screenshot({ path: path.join(dossier, 'tel-verdict.png') });
  // Air 2 : mauvaise réponse.
  await page.click('.bt-go'); await page.waitForTimeout(500);
  await page.click('.bt-opt[data-k="' + ((F.bonne() + 1) % 4) + '"]'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => { const z = document.querySelector('.bt-sapin'); return Boolean(z.querySelector('.xy.perdu')) && z.querySelectorAll('.bt-opt.bon').length === 1 && z.querySelectorAll('.bt-opt.faux').length === 1 && !z.querySelector('.xy-cf'); }), 'air 2 faux : scène éteinte, la bonne proposition allumée, la mauvaise barrée, pas de confettis');
  await page.screenshot({ path: path.join(dossier, 'tel-rate.png') });
  ok(/Raté/.test(await vuePage(page)) && /Vous aviez répondu « Air de démonstration/.test(await vuePage(page)) && /Score 2/.test(await texte(page, '.bt-tete')), 'air 2 faux : « Raté », bon titre et réponse donnée, score inchangé');
  // Air 3 : page rechargée pendant l'air, il reprend avec le temps restant du serveur.
  await page.click('.bt-go'); await page.waitForTimeout(1500);
  await page.reload(); await page.waitForTimeout(800); await page.evaluate(() => avOpen(24)); await page.waitForTimeout(1200);
  const rep = await page.evaluate(() => ({ t: (document.querySelector('.bt-tete') || {}).textContent, temps: (document.querySelector('.bt-temps') || {}).textContent, btn: (document.querySelector('.bt-sapin .xy-btn') || {}).textContent, n: document.querySelectorAll('.bt-opt').length }));
  ok(/Air 3 sur 10/.test(rep.t || '') && rep.n === 4 && /Écouter/.test(rep.btn || '') && +/^\d+/.exec(rep.temps || '0')[0] <= 28 && +/^\d+/.exec(rep.temps || '0')[0] >= 20, 'page rechargée pendant l\'air 3 : reprise au même air, temps restant du serveur (' + rep.temps + '), bouton « Écouter »');
  await page.click('.bt-opt[data-k="' + F.bonne() + '"]'); await page.waitForTimeout(500);
  ok(/Score 4/.test(await texte(page, '.bt-tete')), 'air 3 juste après reprise : score 4');
  // Air 4 : chrono court (3 s), aucune réponse.
  await page.click('.bt-go'); await page.waitForTimeout(4200);
  ok(/Temps écoulé/.test(await vuePage(page)) && F.S.r[3].c === -1 && /Air 4 sur 10/.test(await texte(page, '.bt-tete')), 'air 4 sans réponse : « Temps écoulé », scellé vide côté serveur');
  for (let k = 5; k <= 10; k++) { await page.click('.bt-go'); await page.waitForTimeout(350); await page.click('.bt-opt[data-k="' + (k % 2 ? F.bonne() : (F.bonne() + 2) % 4) + '"]'); await page.waitForTimeout(350); }
  await page.waitForTimeout(600);
  ok(/Voir mon score/.test(await texte(page, '.bt-plein .bt-go') || ''), 'dixième air : verdict sur la scène, bouton « Voir mon score »');
  await page.click('.bt-go'); await page.waitForTimeout(1600);
  ok(await page.evaluate(() => !document.querySelector('.bt-plein') && !document.documentElement.classList.contains('bt-plein-on')), 'fin : le plein écran est rendu');
  const fin = await page.evaluate(() => ({ note: (document.querySelector('.bt-sapin .xy-fin-note') || {}).textContent, pastilles: document.querySelectorAll('.bt-sapin .xy-fin-airs li').length, lignes: document.querySelectorAll('.bt-detail li').length, go: document.querySelectorAll('.bt-sapin .bt-go').length, sw: document.documentElement.scrollWidth }));
  const attendu = F.S.r.filter((r, i) => r.c >= 0 && F.S.opts[i][r.c] === F.S.t[i]).length * 2;
  ok(fin.note === attendu + '/20' && attendu === 10 && fin.pastilles === 10 && fin.lignes === 10 && fin.go === 0, 'fin : tableau au logo, ' + fin.note + ', dix pastilles, détail des dix airs, plus rien à lancer');
  ok(fin.sw <= 390 && erreurs.length === 0, 'fin : pas de débordement, aucune erreur JavaScript (' + erreurs.join(' | ') + ')');
  await page.$eval('.bt-sapin', e => e.scrollIntoView());
  await page.screenshot({ path: path.join(dossier, 'tel-fin.png') });
  await page.$eval('.bt-detail', e => e.scrollIntoView());
  await page.screenshot({ path: path.join(dossier, 'tel-fin-detail.png') });
  ok(F.S.appels.filter(a => a.lancer).length === 10 && F.S.appels.every(a => a.code === 'code-essai' && a.prenom === 'Testeur' && a.action === 'blind'), 'dix lancements, tous avec le code et le pseudo gardés sur l\'appareil');
  // Retour dans la goutte : la série est finie, rien ne se relance.
  await page.evaluate(() => avOpen(23)); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !document.querySelector('#avPanel .bt-sapin')), 'goutte du 23 : pas de blind test');
  await page.evaluate(() => avOpen(24)); await page.waitForTimeout(1200);
  ok(/10\/20/.test(await texte(page, '.bt-sapin .xy-fin-note') || '') && await page.locator('.bt-sapin .bt-go').count() === 0, 'retour dans la goutte du 24 : tableau de fin, série non rejouable');
  await ctx.close();

  /* ---------- Serveur « scellé » : aucun verdict avant la clôture ---------- */
  F = fauxServeur({ juge: false });
  ({ ctx, page, erreurs } = await ouvrir(F));
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(500);
  await page.click('.bt-opt[data-k="0"]'); await page.waitForTimeout(500);
  const sc = await vuePage(page);
  ok(/Réponse scellée/.test(sc) && !/C'était/.test(sc) && !/Score/.test(sc) && !/Bien entendu|Raté/.test(sc), 'serveur sans verdict : « Réponse scellée », ni titre ni score');
  for (let k = 2; k <= 10; k++) { await page.click('.bt-go'); await page.waitForTimeout(300); await page.click('.bt-opt[data-k="1"]'); await page.waitForTimeout(300); }
  ok(/Dix réponses scellées, résultats le 30 décembre\./.test(await vuePage(page)) && await page.locator('.bt-sapin .xy-fin').count() === 0 && erreurs.length === 0, 'fin sans verdict : « Dix réponses scellées, résultats le 30 décembre. »');
  // Clôture : le détail et les points sortent.
  F.S.etat = 'close';
  await page.evaluate(() => avOpen(23)); await page.waitForTimeout(300); await page.evaluate(() => avOpen(24)); await page.waitForTimeout(2200);
  ok(/Résultats/.test(await texte(page, '.bt-tete') || '') && await page.locator('.bt-detail li').count() === 10 && /\/20$/.test(await texte(page, '.bt-sapin .xy-fin-note') || ''), 'à la clôture : résultats, tableau au logo, détail des dix airs');
  await ctx.close();

  /* ---------- Cas limites ---------- */
  F = fauxServeur({ juge: true });
  ({ ctx, page, erreurs } = await ouvrir(F, { anonyme: true }));
  // Sans joueur identifié, le sapin lui-même reste sous scellé : la goutte ne s'ouvre pas, donc pas de blind test.
  ok(await page.evaluate(() => avVerr() && !document.querySelector('#avPanel .bt-sapin')) && F.S.appels.length === 0 && erreurs.length === 0, 'sans joueur identifié : sapin sous scellé, pas de blind test, aucun appel');
  await ctx.close();
  F = fauxServeur({ muet: true });
  ({ ctx, page, erreurs } = await ouvrir(F));
  ok(await page.evaluate(() => !document.querySelector('#avPanel .bt-sapin') && Boolean(document.querySelector('#avPanel .ap-h'))) && erreurs.length === 0, 'serveur qui ne connaît pas l\'action : la goutte reste telle quelle, aucune erreur');
  await ctx.close();
  F = fauxServeur({ juge: true, etat: 'avenir' });
  ({ ctx, page, erreurs } = await ouvrir(F));
  ok(await page.evaluate(() => !document.querySelector('#avPanel .bt-sapin')), 'blind test « à venir » côté serveur : rien dans la goutte');
  await ctx.close();
  F = fauxServeur({ juge: true });
  ({ ctx, page, erreurs } = await ouvrir(F, { requete: '?blind=non' }));
  ok(await page.evaluate(() => !document.querySelector('#avPanel .bt-sapin')) && F.S.appels.length === 0, '?blind=non : rien, aucun appel');
  await ctx.close();
  F = fauxServeur({ juge: true });
  ({ ctx, page, erreurs } = await ouvrir(F, { requete: '?blind=12', goutte: 12 }));
  ok(await page.evaluate(() => Boolean(document.querySelector('#avPanel .bt-sapin'))), '?blind=12 : adresse d\'essai, le blind test se monte dans la goutte du 12');
  await ctx.close();

  /* ---------- Mouvement réduit, 320 px, ordinateur ---------- */
  F = fauxServeur({ juge: true });
  ({ ctx, page, erreurs } = await ouvrir(F, { calme: true, largeur: 320, hauteur: 568 }));
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(700);
  const pt = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, calme: document.querySelector('.bt-sapin .xy').classList.contains('calme'), pj: getComputedStyle(document.querySelector('.bt-sapin .xy-pj')).animationName, n: document.querySelectorAll('.bt-opt').length }));
  ok(pt.sw <= 320 && pt.n === 4, '320 px : pas de débordement, quatre propositions');
  ok(pt.calme && pt.pj === 'none' && erreurs.length === 0, 'mouvement réduit : xylophone calme, projecteurs fixes, aucune erreur');
  await page.$eval('.bt-sapin', e => e.scrollIntoView());
  await page.screenshot({ path: path.join(dossier, 'petit-air.png') });
  await ctx.close();
  F = fauxServeur({ juge: true });
  ({ ctx, page, erreurs } = await ouvrir(F, { largeur: 1280, hauteur: 900 }));
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(900);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelectorAll('.bt-opt').length === 4) && erreurs.length === 0, 'ordinateur 1280 px : air affiché, pas de débordement, aucune erreur');
  await page.$eval('.bt-sapin', e => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: path.join(dossier, 'ordi-air.png') });
  await page.click('.bt-opt[data-k="' + F.bonne() + '"]'); await page.waitForTimeout(500);
  await page.$eval('.bt-sapin', e => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: path.join(dossier, 'ordi-verdict.png') });
  await ctx.close();

  /* ---------- Le dépôt ne contient ni titre ni mélodie ---------- */
  const src = fs.readFileSync(path.join(racine, 'blind-test-sapin.js'), 'utf8');
  ok(!/\[\s*\d{2}\s*,\s*[\d.]+\s*\]/.test(src) && !/titre\s*:\s*["']/.test(src), 'blind-test-sapin.js : ni note ni titre en clair');

  await nav.close(); serveur.close();
  console.log('\n' + (total - echecs) + ' / ' + total + ' contrôles passés. Captures : ' + dossier);
  process.exit(echecs ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
