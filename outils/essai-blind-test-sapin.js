// Banc d'essai du blind test de la goutte du 24 décembre (blind-test-sapin.js), sur la vraie page index.html.
//   node outils/essai-blind-test-sapin.js [dossier des captures]
// Plein écran, bal des meeples et révélation sur la scène compris (demande du pharmacien, 12 décembre).
// Serveur local de fichiers, action « blind » de /api/enigme simulée selon le contrat de l'orchestration, horloge
// fixée au 24 décembre à 10 h. Les airs du faux serveur sont des gammes et des arpèges inventés, sous des titres de
// démonstration : aucun vrai titre, aucune vraie mélodie, aucun code réel.
// Deux serveurs simulés : « jugé » (la vue porte `detail` après chaque air : verdict immédiat, décision du pharmacien du
// 9 décembre) et « scellé » (`detail` à la clôture seulement : réponse scellée sans verdict). Contrat du 13 décembre :
// deux séances (seance 1 le 24, dix airs, 20 points au plus ; seance 2 le 25, vingt airs, 40 au plus), paliers de vitesse
// (3 points jusqu'à 5 s, 2 jusqu'à 10 s, 1 ensuite, une seconde de marge réseau), brut et points ramenés au plafond.
// `paliers: false` simule l'ancien serveur (2 points par air, ni séance ni palier).
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require('playwright');
const racine = path.join(__dirname, '..');
const dossier = process.argv[2] || path.join(require('os').tmpdir(), 'essai-blind-test-sapin');
fs.mkdirSync(dossier, { recursive: true });
let echecs = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? 'OK    ' : 'ÉCHEC ') + t); if (!c) echecs++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };

// Trente airs de démonstration : gammes et arpèges décalés, rien de reconnaissable.
const AIRS = Array.from({ length: 30 }, (x, i) => ({
  t: 'Air de démonstration ' + (i + 1), bpm: 200,
  n: (i % 2 ? [0, 4, 7, 12, 7, 4, 0] : [0, 2, 4, 5, 7, 9, 11, 12]).map(d => [60 + i + d, 0.5])
}));

// Le faux serveur d'un joueur : même contrat que api/enigme.js (lecture, lancer, rep ; refus delai, fini, close, seance).
// F.S : la séance 1 ; F.S2 : la séance 2 ; F.bonne(s) : rang de la bonne proposition de l'air en cours.
const PALIERS = [[5, 3], [10, 2]], MARGE = 1;
function fauxServeur(o) {
  const ancien = o.paliers === false, appels = [];
  const CONF = { 1: { n: 24, nb: 10, max: 20, ferme: '2026-12-29', base: 0 }, 2: { n: 25, nb: 20, max: 40, ferme: '2026-12-30', base: 10 } };
  const seance = n => ({ n, conf: CONF[n], t: null, opts: null, r: [], etat: (o.etats && o.etats[n]) || o.etat || 'ouverte', appels, pannes: n === (o.panneS || 1) ? o.pannes || 0 : 0 });
  const SS = { 1: seance(1), 2: seance(2) };
  const tirer = S => { const { base, nb } = S.conf; S.t = Array.from({ length: nb }, (x, k) => base + (k * 7 + 3) % nb); S.opts = S.t.map((a, k) => { const l = [0, 3, 6, 9].map(d => base + (a - base + d) % nb); return l.slice(k % 4).concat(l.slice(0, k % 4)); }); };
  const dureeDe = (S, k) => (S.n === 1 && o.court === k + 1 ? 3 : 30);
  const echoir = S => { const c = S.r[S.r.length - 1]; if (c && c.c === undefined && (Date.now() - c.d) / 1000 > dureeDe(S, S.r.length - 1) + 1) { c.c = -1; c.v = Date.now(); } };
  const juste = (S, i) => S.r[i].c >= 0 && S.opts[i][S.r[i].c] === S.t[i];
  const temps = r => Math.max(0, (r.v - r.d) / 1000 - MARGE);
  const palier = r => { if (ancien) return 2; const t = temps(r); for (const [seuil, p] of PALIERS) if (t <= seuil) return o.cap ? Math.min(p, o.cap) : p; return 1; }; // o.cap : handicap du joueur
  const brut = S => S.r.reduce((t, r, i) => t + (r.c !== undefined && juste(S, i) ? palier(r) : 0), 0);
  const vue = S => {
    const { n, nb, max, ferme } = S.conf;
    const v = ancien ? { etat: S.etat, jour: 24, ferme, nb, i: 0, fini: false } : { etat: S.etat, jour: n, seance: S.n, ferme, nb, i: 0, fini: false, max, paliers: PALIERS.concat([[null, 1]]) };
    if (o.cap && !ancien) v.cap = o.cap;
    if (!S.t) return v;
    echoir(S);
    const faits = S.r.filter(r => r.c !== undefined);
    v.i = faits.length; v.fini = v.i >= nb;
    const c = S.r[S.r.length - 1], k = S.r.length - 1;
    if (S.etat === 'ouverte' && c && c.c === undefined) { const a = AIRS[S.t[k]], d = dureeDe(S, k); v.q = { k: k + 1, notes: a.n, tempo: a.bpm, options: S.opts[k].map(i => AIRS[i].t), duree: d, reste: Math.max(0, Math.round((d - (Date.now() - c.d) / 1000) * 10) / 10) }; }
    if (o.juge || S.etat === 'close') {
      v.detail = faits.map((r, i) => ({ titre: AIRS[S.t[i]].t, choix: r.c >= 0 ? AIRS[S.opts[i][r.c]].t : null, juste: juste(S, i), pts: juste(S, i) ? palier(r) : 0, t: !ancien && r.c >= 0 ? Math.round(temps(r) * 10) / 10 : undefined }));
      v.bonnes = v.detail.filter(d => d.juste).length;
      if (ancien) { v.pts = v.bonnes * 2; v.max = 20; } else { v.brut = brut(S); v.pts = Math.round(v.brut * max / (nb * 3)); }
    }
    return v;
  };
  const traiter = b => {
    appels.push(b);
    if (o.muet) return [404, { error: 'blind' }];
    if (b.code !== 'code-essai') return [401, { error: 'code' }];
    const S = ancien ? SS[1] : SS[b.seance === undefined ? 1 : b.seance];
    if (!S) return [400, { error: 'seance' }];
    if (!b.lancer && b.rep === undefined) return [200, { blind: vue(S) }];
    if (S.etat !== 'ouverte') return [403, { error: S.etat === 'avenir' ? 'avenir' : 'close', blind: vue(S) }];
    if (!S.t) tirer(S);
    echoir(S);
    const c = S.r[S.r.length - 1], cours = c && c.c === undefined, nb = S.conf.nb;
    if (b.lancer) {
      if (!cours) { if (S.r.length >= nb) return [409, { error: 'fini', blind: vue(S) }]; S.r.push({ d: Date.now() }); }
      return [200, { ok: true, blind: vue(S) }];
    }
    if (!cours) return [S.r.length >= nb ? 409 : 403, { error: S.r.length >= nb ? 'fini' : 'delai', blind: vue(S) }];
    c.c = Number.isInteger(b.rep) && b.rep >= 0 && b.rep <= 3 ? b.rep : -1; c.v = Date.now();
    return [200, { ok: true, blind: vue(S) }];
  };
  const bonne = (n = 1) => { const S = SS[n]; return S.opts[S.r.length - 1].indexOf(S.t[S.r.length - 1]); };
  return { S: SS[1], S2: SS[2], SS, traiter, bonne, brut: (n = 1) => brut(SS[n]), seanceDe: b => SS[b.seance === undefined || ancien ? 1 : b.seance] };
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
    await page.clock.install({ time: new Date(o.date || '2026-12-24T10:00:00+01:00') });
    let coupe = 0;
    await page.route('**/api/**', (route, q) => {
      if (!q.url().includes('/api/enigme')) return route.fulfill({ status: 404, body: '{}' });
      if (q.method() === 'GET') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ready: false }) });
      const b = JSON.parse(q.postData() || '{}');
      if (b.action === 'blind') {
        const SP = F.seanceDe(b);
        if (b.rep !== undefined && SP && SP.pannes > 0) { SP.pannes--; coupe++; return route.abort(); } // réseau coupé sur une réponse
        const [code, corps] = F.traiter(b);
        return route.fulfill({ status: code, contentType: 'application/json', body: JSON.stringify(corps) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, classement: [{ p: 'Testeur', a: [1, 1, 1, 0], b: 0 }, { p: 'Essai deux', a: [2, 2, 0, 0], b: 1 }, { p: 'Essai trois', a: [3, 0, 2, 0], b: 2 }], sapin: Array.from({ length: 24 }, (x, i) => i + 1), profil: b.prenom ? { a: [1, 1, 1, 0], b: 0 } : undefined }) });
    });
    await page.addInitScript(anonyme => {
      try { if (!anonyme[0]) localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'code-essai', prenom: 'Testeur', jour: anonyme[1] })); } catch (e) {}
      // Témoin des lectures : chaque oscillateur lancé par le xylophone est compté.
      const A = window.AudioContext; if (A) { const f = A.prototype.createOscillator; window.__osc = 0; A.prototype.createOscillator = function () { window.__osc++; return f.call(this); }; }
      // Panne de Safari simulée (option « fige ») : l'horloge des contextes ouverts tant que __fige est posé ne tourne
      // pas, alors que leur état reste « running ».
      window.__fige = anonyme[2]; window.__ctxs = 0;
      if (A && anonyme[2]) window.AudioContext = class extends A {
        constructor(x) { super(x); window.__ctxs++; this.__f = window.__fige; }
        get currentTime() { return this.__f ? 0 : super.currentTime; }
      };
    }, [Boolean(o.anonyme), (o.date || '2026-12-24').slice(0, 10), Boolean(o.fige)]);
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
  const regles = await page.$$eval('.bt-regles li', l => l.map(e => (e.querySelector('svg') ? '' : '[sans dessin] ') + e.querySelector('span').textContent.replace(/\s+/g, ' ').trim()));
  ok(/Lancer le blind test/.test(await vuePage(page)) && /Montez le son/.test(await vuePage(page)) && regles.length === 5 && F.S.appels.every(a => !a.lancer), 'accueil : notice en cinq cartes illustrées, rappel du son, rien de lancé');
  ok(/^Écouter ?Chaque air/.test(regles[0]) && /^Répondre ?Quatre titres/.test(regles[1]) && /^Aller vite ?Bonne réponse : 3 points dans les 5 premières secondes, 2 dans les 10, 1 ensuite\. Le chrono part au lancement de l'air\.$/.test(regles[2]) && /^Le score ?Vos points de la série ramenés sur 20, arrondis/.test(regles[3]) && /^Le son ?Montez le son/.test(regles[4]) && /Dix airs, 20 points au plus/.test(await vuePage(page)), 'règles lues dans la vue : paliers 3, 2, 1, plafond de 20 (' + regles.slice(2).join(' | ') + ')');
  ok(F.S.appels.length > 0 && F.S.appels.every(a => a.seance === 1), 'goutte du 24 : chaque appel porte « seance » 1, lecture comprise');
  await page.$eval('.bt-sapin', e => e.scrollIntoView());
  await page.screenshot({ path: path.join(dossier, 'tel-accueil.png') });
  await page.locator('.bt-rideau').screenshot({ path: path.join(dossier, 'tel-rideau.png') });
  await page.locator('.bt-notice').screenshot({ path: path.join(dossier, 'tel-notice.png') });
  await page.click('.bt-go'); await page.waitForTimeout(150);
  ok(/Je confirme, je lance/.test(await vuePage(page)) && /en tant que Testeur/.test(await vuePage(page)) && F.S.appels.every(a => !a.lancer), 'validation avant le premier lancement : pseudo rappelé, toujours rien de lancé');
  await page.click('.bt-non'); await page.waitForTimeout(100);
  ok(/Lancer le blind test/.test(await vuePage(page)) && !/Je confirme/.test(await vuePage(page)), '« Pas maintenant » revient à l\'accueil');
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(900);
  const m1 = await page.evaluate(() => ({ traits: document.querySelector('.bt-chrono').style.getPropertyValue('--traits'), t: document.querySelector('.bt-tete').textContent, opts: [...document.querySelectorAll('.bt-opt span')].map(e => e.textContent), sc: Boolean(document.querySelector('.bt-sapin .xy-sc')), joue: document.querySelector('.bt-sapin .xy').classList.contains('joue'), osc: window.__osc, son: window.PharmacoBlindSon, temps: document.querySelector('.bt-temps').textContent, sw: document.documentElement.scrollWidth }));
  ok(/Air 1 sur 10/.test(m1.t) && m1.opts.length === 4 && m1.opts.every(t => /^Air de démonstration \d+$/.test(t)), 'air 1 : progression « Air 1 sur 10 », quatre titres proposés');
  ok(m1.sc && m1.joue && m1.osc > 5, 'l\'air part seul après le lancement (éveil dans le geste), xylophone en ambiance de soirée');
  ok(m1.son === true && /^(29|30) s pour répondre · 3 points en jeu$/.test(m1.temps), 'pendant l\'air : témoin PharmacoBlindSon posé, chrono visible, palier en jeu (' + m1.temps + ')');
  ok((m1.traits.match(/linear-gradient/g) || []).length === 2 && /83\.33% 0/.test(m1.traits) && /66\.67% 0/.test(m1.traits), 'chrono : deux traits aux paliers de 5 et 10 s (' + m1.traits.replace(/linear-gradient\([^)]*\) /g, '') + ')');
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
  const p1 = F.brut();
  ok(p1 === 3 && /Bien entendu : \+3 points \(\d+(,\d)? s\)/.test(await vuePage(page)) && /C'était « Air de démonstration \d+ »/.test(await vuePage(page)) && (await texte(page, '.bt-tete')).endsWith('Score 3/30') && await page.evaluate(() => window.PharmacoBlindSon === false), 'verdict immédiat : juste, bon titre, +3 points et temps retenu, score 3/30 au barème, témoin du son rendu');
  const rv = await page.evaluate(() => { const z = document.querySelector('.bt-sapin'); return { plein: z.classList.contains('bt-plein'), gagne: Boolean(z.querySelector('.xy.gagne')), pan: (z.querySelector('.xy-rv b') || {}).textContent, bon: z.querySelectorAll('.bt-opt.bon').length, faux: z.querySelectorAll('.bt-opt.faux').length, go: (z.querySelector('.bt-go') || {}).textContent, cf: z.querySelectorAll('.xy-cf').length }; });
  ok(rv.plein && rv.gagne && /^Air de démonstration \d+$/.test(rv.pan || '') && rv.bon === 1 && rv.faux === 0 && rv.go === 'Air suivant' && rv.cf > 0, 'révélation sur la scène : panneau au bon titre, proposition allumée, confettis, « Air suivant », toujours en plein écran');
  await page.screenshot({ path: path.join(dossier, 'tel-verdict.png') });
  // Air 2 : mauvaise réponse.
  await page.click('.bt-go'); await page.waitForTimeout(500);
  await page.click('.bt-opt[data-k="' + ((F.bonne() + 1) % 4) + '"]'); await page.waitForTimeout(500);
  ok(await page.evaluate(() => { const z = document.querySelector('.bt-sapin'); return Boolean(z.querySelector('.xy.perdu')) && z.querySelectorAll('.bt-opt.bon').length === 1 && z.querySelectorAll('.bt-opt.faux').length === 1 && !z.querySelector('.xy-cf'); }), 'air 2 faux : scène éteinte, la bonne proposition allumée, la mauvaise barrée, pas de confettis');
  await page.screenshot({ path: path.join(dossier, 'tel-rate.png') });
  ok(/Raté/.test(await vuePage(page)) && /Vous aviez répondu « Air de démonstration/.test(await vuePage(page)) && (await texte(page, '.bt-tete')).endsWith('Score 3/30'), 'air 2 faux : « Raté », bon titre et réponse donnée, score inchangé');
  // Air 3 : page rechargée pendant l'air, il reprend avec le temps restant du serveur.
  await page.click('.bt-go'); await page.waitForTimeout(1500);
  await page.reload(); await page.waitForTimeout(800); await page.evaluate(() => avOpen(24)); await page.waitForTimeout(1200);
  const rep = await page.evaluate(() => ({ t: (document.querySelector('.bt-tete') || {}).textContent, temps: (document.querySelector('.bt-temps') || {}).textContent, btn: (document.querySelector('.bt-sapin .xy-btn') || {}).textContent, n: document.querySelectorAll('.bt-opt').length }));
  ok(/Air 3 sur 10/.test(rep.t || '') && rep.n === 4 && /Écouter/.test(rep.btn || '') && +/^\d+/.exec(rep.temps || '0')[0] <= 28 && +/^\d+/.exec(rep.temps || '0')[0] >= 20, 'page rechargée pendant l\'air 3 : reprise au même air, temps restant du serveur (' + rep.temps + '), bouton « Écouter »');
  await page.click('.bt-opt[data-k="' + F.bonne() + '"]'); await page.waitForTimeout(500);
  ok((await texte(page, '.bt-tete')).endsWith('Score ' + F.brut() + '/30') && F.brut() >= 4, 'air 3 juste après reprise : score ' + F.brut() + '/30, palier du serveur');
  // Air 4 : chrono court (3 s), aucune réponse.
  await page.click('.bt-go'); await page.waitForTimeout(4200);
  ok(/Temps écoulé/.test(await vuePage(page)) && F.S.r[3].c === -1 && /Air 4 sur 10/.test(await texte(page, '.bt-tete')), 'air 4 sans réponse : « Temps écoulé », scellé vide côté serveur');
  for (let k = 5; k <= 10; k++) { await page.click('.bt-go'); await page.waitForTimeout(350); await page.click('.bt-opt[data-k="' + (k % 2 ? F.bonne() : (F.bonne() + 2) % 4) + '"]'); await page.waitForTimeout(350); }
  await page.waitForTimeout(600);
  ok(/Voir mon score/.test(await texte(page, '.bt-plein .bt-go') || ''), 'dixième air : verdict sur la scène, bouton « Voir mon score »');
  await page.click('.bt-go'); await page.waitForTimeout(1600);
  ok(await page.evaluate(() => !document.querySelector('.bt-plein') && !document.documentElement.classList.contains('bt-plein-on')), 'fin : le plein écran est rendu');
  const fin = await page.evaluate(() => ({ note: (document.querySelector('.bt-sapin .xy-fin-note') || {}).textContent, pastilles: document.querySelectorAll('.bt-sapin .xy-fin-airs li').length, lignes: document.querySelectorAll('.bt-detail li').length, go: document.querySelectorAll('.bt-sapin .bt-go').length, sw: document.documentElement.scrollWidth }));
  const bonnes = F.S.r.filter((r, i) => r.c >= 0 && F.S.opts[i][r.c] === F.S.t[i]).length, attendu = Math.round(F.brut() * 20 / 30);
  ok(fin.note === attendu + '/20' && bonnes === 5 && fin.pastilles === 10 && fin.lignes === 10 && fin.go === 0, 'fin : tableau au logo, ' + fin.note + ' (barème ' + F.brut() + '/30 ramené sur 20), dix pastilles, détail des dix airs, plus rien à lancer');
  const ch = await page.$$eval('.bt-sapin .xy-fin-ch span', l => l.map(e => e.textContent));
  ok(ch.length === 4 && ch[0] === '5/10airs reconnus' && /^\d+à 3 points$/.test(ch[1]) && /^\d+,\d stemps moyen$/.test(ch[2]) && ch[3] === F.brut() + '/30au barème', 'fin : chiffres reconnus, à 3 points, temps moyen, total au barème (' + ch.join(' | ') + ')');
  ok(await page.evaluate(() => [...document.querySelectorAll('.bt-detail li')].some(l => / en \d+(,\d)? s$/.test(l.querySelector('small').textContent))), 'détail : temps retenu par air reconnu');
  ok(fin.sw <= 390 && erreurs.length === 0, 'fin : pas de débordement, aucune erreur JavaScript (' + erreurs.join(' | ') + ')');
  await page.$eval('.bt-sapin', e => e.scrollIntoView());
  await page.screenshot({ path: path.join(dossier, 'tel-fin.png') });
  await page.locator('.bt-sapin .xy-fin').screenshot({ path: path.join(dossier, 'tel-fin-tableau.png') });
  await page.$eval('.bt-detail', e => e.scrollIntoView());
  await page.screenshot({ path: path.join(dossier, 'tel-fin-detail.png') });
  ok(F.S.appels.filter(a => a.lancer).length === 10 && F.S.appels.every(a => a.code === 'code-essai' && a.prenom === 'Testeur' && a.action === 'blind'), 'dix lancements, tous avec le code et le pseudo gardés sur l\'appareil');
  // Retour dans la goutte : la série est finie, rien ne se relance.
  await page.evaluate(() => avOpen(23)); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !document.querySelector('#avPanel .bt-sapin')), 'goutte du 23 : pas de blind test');
  await page.evaluate(() => avOpen(24)); await page.waitForTimeout(1200);
  ok((await texte(page, '.bt-sapin .xy-fin-note') || '') === attendu + '/20' && await page.locator('.bt-sapin .bt-go').count() === 0, 'retour dans la goutte du 24 : tableau de fin, série non rejouable');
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
  const nt = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cartes: document.querySelectorAll('.bt-regles li svg').length, col: getComputedStyle(document.querySelector('.bt-regles')).gridTemplateColumns.split(' ').length }));
  ok(nt.sw <= 320 && nt.cartes === 5 && nt.col === 1, '320 px : notice en cinq cartes illustrées, une colonne, pas de débordement');
  await page.locator('.bt-notice').screenshot({ path: path.join(dossier, 'petit-notice.png') });
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(700);
  const pt = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, calme: document.querySelector('.bt-sapin .xy').classList.contains('calme'), pj: getComputedStyle(document.querySelector('.bt-sapin .xy-pj')).animationName, n: document.querySelectorAll('.bt-opt').length }));
  ok(pt.sw <= 320 && pt.n === 4, '320 px : pas de débordement, quatre propositions');
  ok(pt.calme && pt.pj === 'none' && erreurs.length === 0, 'mouvement réduit : xylophone calme, projecteurs fixes, aucune erreur');
  await page.$eval('.bt-sapin', e => e.scrollIntoView());
  await page.screenshot({ path: path.join(dossier, 'petit-air.png') });
  await ctx.close();
  /* ---------- Handicap : plafond par air servi dans la vue (demande du pharmacien, 25 décembre) ---------- */
  F = fauxServeur({ juge: true, cap: 2 });
  ({ ctx, page, erreurs } = await ouvrir(F));
  const hn = await page.evaluate(() => [...document.querySelectorAll('.bt-regles li span')].map(e => e.textContent));
  ok(/^Aller vite ?Bonne réponse : 2 points dans les 10 premières secondes, 1 ensuite\. Handicap : 2 points au plus par air\. Le chrono part/.test(hn[2]) && !/3 points/.test(hn.join(' ')), 'handicap : la notice annonce 2 points dans les 10 s, le plafond par air, jamais 3 points');
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(900);
  const hm = await page.evaluate(() => ({ temps: document.querySelector('.bt-temps').textContent, traits: document.querySelector('.bt-chrono').style.getPropertyValue('--traits'), tete: document.querySelector('.bt-tete').textContent }));
  ok(/^(29|30) s pour répondre · 2 points en jeu$/.test(hm.temps) && (hm.traits.match(/linear-gradient/g) || []).length === 1 && /66\.67% 0/.test(hm.traits), 'handicap : « 2 points en jeu » dès le départ, un seul trait au palier de 10 s (' + hm.temps + ')');
  await page.click('.bt-opt[data-k="' + F.bonne() + '"]'); await page.waitForTimeout(700);
  ok(/Bien entendu : \+2 points/.test(await vuePage(page)) && (await texte(page, '.bt-tete')).endsWith('Score 2/30') && erreurs.length === 0, 'handicap : air reconnu en moins de 5 s, « +2 points », score en cours 2/30, aucune erreur JavaScript (' + erreurs.join(' | ') + ')');
  await ctx.close();
  /* ---------- Son bloqué pendant un air : horloge audio figée (signalement du 25 décembre, iPad) ---------- */
  F = fauxServeur({ juge: true });
  ({ ctx, page, erreurs } = await ouvrir(F, { fige: true }));
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(1700);
  const sb = await page.evaluate(() => {
    const z = document.querySelector('.bt-sapin'), x = z.querySelector('.xy'), b = z.querySelector('.xy-btn'), e = z.querySelector('.xy-etat'), r = b.getBoundingClientRect(), re = e.getBoundingClientRect();
    return { bl: x.classList.contains('bloque'), joue: x.classList.contains('joue'), go: b.classList.contains('go') && !b.disabled, t: b.textContent, e: e.textContent, h: r.height, vu: r.top >= 0 && r.bottom <= innerHeight && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b,
      evu: re.height > 0 && re.bottom <= innerHeight, opts: [...z.querySelectorAll('.bt-opt')].filter(o => !o.disabled).length, temps: z.querySelector('.bt-temps').textContent, plein: z.classList.contains('bt-plein'), sw: document.documentElement.scrollWidth, n: window.__ctxs };
  });
  ok(sb.bl && !sb.joue && sb.go && /Écouter/.test(sb.t) && /Le son est bloqué : touchez « Écouter »/.test(sb.e), 'horloge audio figée pendant un air : lecture arrêtée, « Écouter » mis en avant, « Le son est bloqué » (' + sb.e + ')');
  ok(sb.plein && sb.vu && sb.evu && sb.h >= 44 && sb.sw <= 390, 'son bloqué en plein écran : bouton de ' + Math.round(sb.h) + ' px à l\'écran, touchable, message visible, pas de débordement');
  ok(sb.opts === 4 && /^(27|28|29) s pour répondre/.test(sb.temps) && F.S.r.length === 1 && F.S.r[0].c === undefined, 'son bloqué : le chrono court, les quatre propositions restent ouvertes, rien de scellé (' + sb.temps + ')');
  await page.screenshot({ path: path.join(dossier, 'air-son-bloque.png') });
  const oscAvant = await page.evaluate(() => { window.__fige = false; return window.__osc; });
  await page.click('.bt-sapin .xy-btn'); await page.waitForTimeout(500);
  const sr = await page.evaluate(() => { const x = document.querySelector('.bt-sapin .xy'); return { joue: x.classList.contains('joue'), bl: x.classList.contains('bloque'), osc: window.__osc, n: window.__ctxs, t: x.querySelector('.xy-btn').textContent }; });
  ok(sr.joue && !sr.bl && sr.osc > oscAvant + 5 && sr.n === sb.n + 1 && /^Écoute en cours/.test(sr.t), 'toucher « Écouter » : contexte audio neuf, l\'air repart, première écoute non décomptée (' + sr.t + ')');
  await page.click('.bt-opt[data-k="' + F.S.opts[0].indexOf(F.S.t[0]) + '"]'); await page.waitForTimeout(700);
  ok(/Bien entendu/.test(await vuePage(page)) && F.S.r[0].c === F.S.opts[0].indexOf(F.S.t[0]) && erreurs.length === 0, 'après la reprise : réponse scellée et jugée comme d\'habitude, aucune erreur JavaScript (' + erreurs.join(' | ') + ')');
  await ctx.close();
  F = fauxServeur({ juge: true });
  ({ ctx, page, erreurs } = await ouvrir(F, { largeur: 1280, hauteur: 900 }));
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.bt-regles')).gridTemplateColumns.split(' ').length === 2), 'ordinateur 1280 px : notice en deux colonnes');
  await page.locator('.bt-notice').screenshot({ path: path.join(dossier, 'ordi-notice.png') });
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(900);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelectorAll('.bt-opt').length === 4) && erreurs.length === 0, 'ordinateur 1280 px : air affiché, pas de débordement, aucune erreur');
  await page.$eval('.bt-sapin', e => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: path.join(dossier, 'ordi-air.png') });
  await page.click('.bt-opt[data-k="' + F.bonne() + '"]'); await page.waitForTimeout(500);
  await page.$eval('.bt-sapin', e => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: path.join(dossier, 'ordi-verdict.png') });
  await ctx.close();

  /* ---------- Séance du 25 : vingt airs, 40 points, clé d'appareil à part ---------- */
  F = fauxServeur({ juge: true, pannes: 1, panneS: 2 });
  ({ ctx, page, erreurs, coupes } = await ouvrir(F, { date: '2026-12-25T10:00:00+01:00', goutte: 25 }));
  const s2 = await page.evaluate(() => { const z = document.querySelector('#avPanel .bt-sapin'); return z && { jour: z.dataset.jour, seance: z.dataset.seance, txt: z.textContent.replace(/\s+/g, ' ') }; });
  ok(s2 && s2.jour === '25' && s2.seance === '2' && /Vingt airs joués au xylophone/.test(s2.txt) && /Vingt airs, 40 points au plus/.test(s2.txt) && /ramenés sur 40/.test(s2.txt), 'goutte du 25 : séance 2, vingt airs, 40 points au plus, règles lues dans la vue');
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(900);
  ok(/Air 1 sur 20/.test(await texte(page, '.bt-tete')) && F.S2.r.length === 1 && F.S.r.length === 0 && F.S.appels.every(a => a.seance === 2), 'séance 2 lancée : « Air 1 sur 20 », séance 1 intacte, tous les appels avec « seance » 2');
  await page.waitForTimeout(4600);
  const e2 = await page.evaluate(() => ({ t: document.querySelector('.bt-temps').textContent, c: document.querySelector('.bt-chrono').className }));
  ok(/· 2 points en jeu$/.test(e2.t) && /\bp2\b/.test(e2.c), 'après 5 s : « 2 points en jeu », jauge à la couleur du second palier (' + e2.t + ')');
  await page.click('.bt-opt[data-k="' + F.bonne(2) + '"]'); await page.waitForTimeout(200);
  const att = await page.evaluate(() => Object.keys(localStorage).filter(k => /attente/.test(k)));
  ok(att.length === 1 && att[0] === 'pharmaco-blind-test-2026-attente-s2-testeur', 'réseau coupé sur une réponse du 25 : gardée sous la clé de la séance 2 (' + att.join(', ') + ')');
  await page.waitForTimeout(2200);
  const v2 = await vuePage(page), b2 = F.brut(2);
  ok(coupes() === 1 && b2 >= 1 && b2 <= 2 && new RegExp('Bien entendu : \\+' + b2 + ' points? \\(\\d+(,\\d)? s\\)').test(v2) && (await texte(page, '.bt-tete')).endsWith('Score ' + b2 + '/60') && await page.evaluate(() => !Object.keys(localStorage).some(k => /attente/.test(k))), 'réponse renvoyée : palier du serveur (+' + b2 + '), score ' + b2 + '/60, clé d\'attente effacée');
  for (let k = 2; k <= 20; k++) { await page.click('.bt-go'); await page.waitForTimeout(300); await page.click('.bt-opt[data-k="' + (k % 3 ? F.bonne(2) : (F.bonne(2) + 1) % 4) + '"]'); await page.waitForTimeout(300); }
  await page.waitForTimeout(400); await page.click('.bt-go'); await page.waitForTimeout(1600);
  const f2 = await page.evaluate(() => ({ note: (document.querySelector('.bt-sapin .xy-fin-note') || {}).textContent, pastilles: [...document.querySelectorAll('.bt-sapin .xy-fin-airs li')].map(l => l.className || 'vide'), lignes: document.querySelectorAll('.bt-detail li').length, sw: document.documentElement.scrollWidth }));
  const a2 = Math.round(F.brut(2) * 40 / 60);
  ok(f2.note === a2 + '/40' && f2.lignes === 20 && f2.pastilles.length === 20 && f2.pastilles[0] === 'demi' && f2.pastilles.filter(c => c === 'plein').length === F.S2.r.filter((r, i) => r.c >= 0 && F.S2.opts[i][r.c] === F.S2.t[i]).length - 1, 'fin du 25 : ' + f2.note + ' (barème ' + F.brut(2) + '/60), vingt pastilles, pleine à 3 points, à demi en dessous, détail des vingt airs');
  ok(f2.sw <= 390 && erreurs.length === 0, 'séance 2 : pas de débordement, aucune erreur JavaScript (' + erreurs.join(' | ') + ')');
  await page.$eval('.bt-sapin', e => e.scrollIntoView());
  await page.locator('.bt-sapin .xy-fin').screenshot({ path: path.join(dossier, 'tel-fin-25.png') });
  // La séance 1 reste à jouer, indépendante : la goutte du 24 rouvre son propre accueil.
  await page.evaluate(() => avOpen(24)); await page.waitForTimeout(1200);
  ok(await page.evaluate(() => { const z = document.querySelector('#avPanel .bt-sapin'); return Boolean(z) && z.dataset.seance === '1' && /Dix airs, 20 points au plus/.test(z.textContent); }) && F.S.r.length === 0, 'goutte du 24 rouverte le 25 : séance 1 à son accueil, indépendante de la 2');
  await ctx.close();
  F = fauxServeur({ juge: true });
  ({ ctx, page, erreurs } = await ouvrir(F, { requete: '?blind=12:2', goutte: 12 }));
  ok(await page.evaluate(() => { const z = document.querySelector('#avPanel .bt-sapin'); return Boolean(z) && z.dataset.seance === '2'; }) && F.S.appels.every(a => a.seance === 2), '?blind=12:2 : séance 2 montée dans la goutte du 12');
  await ctx.close();

  /* ---------- Ancien serveur (sans séance ni palier) : la page garde 2 points par air ---------- */
  F = fauxServeur({ juge: true, paliers: false });
  ({ ctx, page, erreurs } = await ouvrir(F));
  const r0 = await page.$$eval('.bt-regles li', l => l.map(e => (e.querySelector('svg') ? '' : '[sans dessin] ') + e.querySelector('span').textContent.replace(/\s+/g, ' ').trim()));
  await page.click('.bt-go'); await page.click('.bt-go'); await page.waitForTimeout(600);
  const t0 = await texte(page, '.bt-temps');
  await page.click('.bt-opt[data-k="' + F.bonne() + '"]'); await page.waitForTimeout(500);
  ok(r0.length === 4 && /^Les points ?2 points par air reconnu, 20 au plus/.test(r0[2]) && /^\d+ s pour répondre$/.test(t0) && /Bien entendu : \+2 points/.test(await vuePage(page)) && (await texte(page, '.bt-tete')).endsWith('Score 2') && erreurs.length === 0, 'ancien serveur : 2 points par air, ni palier ni trait, score 2');
  await ctx.close();

  /* ---------- Le dépôt ne contient ni titre ni mélodie ---------- */
  const src = fs.readFileSync(path.join(racine, 'blind-test-sapin.js'), 'utf8');
  ok(!/\[\s*\d{2}\s*,\s*[\d.]+\s*\]/.test(src) && !/titre\s*:\s*["']/.test(src), 'blind-test-sapin.js : ni note ni titre en clair');

  await nav.close(); serveur.close();
  console.log('\n' + (total - echecs) + ' / ' + total + ' contrôles passés. Captures : ' + dossier);
  process.exit(echecs ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
