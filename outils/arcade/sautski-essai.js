// Banc propre au saut à ski : un sauteur automatique joue de vrais niveaux dans Chromium par de vrais évènements (doigt, souris, clavier), en temps
// réel, avec captures, contrôle du résultat rendu à la salle, de l'arrêt, de la chute et d'un appareil lent. Complète outils/essai-arcade-jeu.js.
// Usage : node outils/arcade/sautski-essai.js <dossier des captures> [tel|ordi] [niveaux : 1,2,3 | arrets]   (niveaux joués en parallèle, une minute environ)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), OUT = path.resolve(process.argv[2] || '.'), QUI = process.argv[3] === 'ordi' ? 'ordi' : 'tel', { chromium } = require('playwright');
const QUOI = process.argv[4] || (QUI === 'tel' ? '1,3,7' : '2,4,10'), NIV = QUOI === 'arrets' ? [] : QUOI.split(',').map(x => x - 1);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', QUI, m); } };
// Dans la page : lance un niveau et le joue par de vrais évènements, d'après les repères que le jeu montre au joueur.
const piloter = ([niveau, type, fiche, muet]) => {
  const z = document.querySelector('#ja-zone'), J = PharmacoArcadeNiveaux.sautski, K = J._coeur; window.fin = null; window.fois = 0; window.directs = []; let s, bas = false, x = 180, y0 = 560, l0 = null, b0 = 180; const cl = type === 'clavier';
  window.arr = J.jouer(z, { niveau, fiche, memoire: {}, espion: e => { s = e; }, onScore: v => window.directs.push(v), onFin: r => { window.fois++; window.fin = r; } }); window.etat = () => s;
  const cv = z.querySelector('canvas'), ev = (t, X, y) => { const q = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: type, button: 0, buttons: 1, clientX: q.left + X / 360 * q.width, clientY: q.top + y / 640 * q.height, bubbles: true, cancelable: true })); }, touche = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true }));
  const poser = (X, y) => { bas = true; x = X; if (cl) touche('keydown', ' '); else ev('pointerdown', X, y); }, lever = () => { if (!bas) return; bas = false; if (cl) touche('keyup', ' '); else ev('pointerup', x, 500); }, fl = {}; const fleche = (k, on) => { if (!!fl[k] === on) return; fl[k] = on; touche(on ? 'keydown' : 'keyup', k); };
  if (muet) return; let der = performance.now(); if (fiche) setTimeout(() => { poser(180, 400); lever(); }, 1400);
  const tic = () => {
    if (!s || s.fini) return; requestAnimationFrame(tic); const t = performance.now(), a = K.attendu(s); if (a.t !== 'glisse' && cl) { fleche('ArrowLeft', false); fleche('ArrowRight', false); }
    if (a.t === 'choix') { if (s.tp > 0.7 && t - der > 500 && !fiche) { der = t; if (cl) { touche('keydown', '2'); touche('keyup', '2'); } else { poser(180, 520); lever(); } } else if (fiche && s.tp > 0.7) { fiche = false; } }
    else if (a.t === 'vent') { if (s.tp > 0.8 && !bas && (K.ventA(s, s.tp) > s.v.m + s.v.a * 0.45 || s.tp > K.delai(s, 1) - 0.6)) poser(180, 400); }
    else if (a.t === 'leve') { if (bas && a.dans < 0.012) lever(); }
    else if (a.t === 'glisse') { let vise = s.vol.cx; if (s.cible && s.vol.prevu > s.cible + 2) vise = -Math.min(0.6, (s.vol.prevu - s.cible) / 25); else if (s.vol.prevu > s.col.hs && !s.vol.cols.length) vise = -Math.min(0.6, (s.vol.prevu - s.col.hs) / 25); const u = Math.max(-1, Math.min(1, (vise - s.vol.b) / K.REG.bras)); if (s.vol.t > 0.8 && !s.cible && s.vol.style < s.T.styles - 1 && s.vol.t - (s.vol.essai || 0) > 0.4) { s.vol.essai = s.vol.t; if (cl) { touche('keydown', 'ArrowUp'); touche('keyup', 'ArrowUp'); } else { ev('pointermove', x, 540); ev('pointermove', x, 500); ev('pointermove', x, 460); } y0 = 460; } if (cl) { fleche('ArrowLeft', u < -0.22); fleche('ArrowRight', u > 0.22); } else { if (!bas && type === 'touch') { y0 = 560; poser(180, 560); } x += Math.max(-9, Math.min(9, 180 + u * 62 - x)); ev('pointermove', x, y0); } }
    else if (a.t === 'tient') { const u = Math.max(-1, Math.min(1, -s.vol.lim.b / K.REG.bras)); if (cl) { fleche('ArrowLeft', u < -0.15); fleche('ArrowRight', u > 0.15); } else { if (!bas && type === 'touch') poser(180, 560); if (l0 !== s.vol.lim) { l0 = s.vol.lim; b0 = x; ev('pointermove', x, 560); } x = b0 + u * 62; ev('pointermove', x, 560); } }
    else if (a.t === 'touche') { if (a.dans < 0.012) { if (bas) lever(); else { poser(180, 400); setTimeout(lever, 120); } } }
    else if (a.t === 'jury') { if (s.tp > 1.8 && !bas && t - der > 600) { der = t; poser(180, 300); lever(); } }
  }; requestAnimationFrame(tic);
};
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), url = 'http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=sautski&muet=1';
  const page = async o => { const p = await b.newPage(Object.assign(QUI === 'tel' ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } }, o)); p.on('pageerror', e => ok(false, 'erreur : ' + e.message)); p.on('console', m => { if (m.type() === 'error') ok(false, 'console : ' + m.text()); }); await p.goto(url); await p.waitForFunction(() => window.pret, null, { timeout: 15000 }); return p; };
  const niveau = async k => {
    const p = await page(), nom = 'niveau ' + (k + 1), type = QUI === 'tel' ? 'touch' : k % 2 ? 'mouse' : 'clavier', photo = x => p.screenshot({ path: path.join(OUT, `sautski-${QUI}-n${k + 1}-${x}.png`) }); await p.evaluate(piloter, [k, type, k === 0]); if (k === 0) { await p.waitForTimeout(700); await photo('regles'); }
    const quand = async (f, x) => { await p.waitForFunction(f, null, { timeout: 40000 }).then(() => photo(x), () => ok(false, nom + ' : moment « ' + x + ' » jamais atteint')); };
    await quand(() => etat().phase === 'choix' && etat().tp > 0.35, 'barres'); await quand(() => etat().phase === 'elan' && etat().tp > 1, 'elan'); await quand(() => etat().phase === 'vol' && etat().vol.t > 1.2, 'vol'); await quand(() => etat().phase === 'jury' && etat().tp > 1.1, 'jury');
    await p.waitForFunction(() => etat().fini, null, { timeout: 150000 }).catch(() => ok(false, nom + ' : niveau pas fini')); await p.waitForTimeout(500); await photo('fin'); await p.waitForFunction(() => window.fin, null, { timeout: 8000 }).catch(() => ok(false, nom + ' : onFin jamais appelé')); await p.waitForTimeout(600);
    const r = await p.evaluate(() => ({ f: window.fin || {}, fois, directs, t: etat().t, sauts: etat().sauts.map(x => x.d + ' m ' + x.r), cles: PharmacoArcadeNiveaux.sautski.stats.map(x => x.cle) })), f = r.f, plaf = 3000 * (1 + k / 2);
    ok(r.fois === 1, nom + ' : onFin appelé une fois (' + r.fois + ')'); ok(typeof f.reussi === 'boolean' && f.score % 10 === 0 && f.score > 0 && f.score <= plaf, nom + ' : score multiple de 10 sous le plafond (' + f.score + ')'); ok(!f.reussi || f.score >= 1000 * (1 + k / 2), nom + ' : une réussite vaut au moins la base du niveau');
    ok(r.directs.length > 2 && r.directs.every(v => v % 10 === 0) && r.directs[r.directs.length - 1] === f.score, nom + ' : onScore suit et finit sur le score rendu'); ok(f.detail && !/sur 10\b|\/ ?10\b|\u2014/.test(f.detail) && r.cles.every(c => Number.isInteger(f.stats[c])), nom + ' : détail et statistiques entières');
    ok(f.reussi, nom + ' : un sauteur régulier réussit (' + f.detail + ')'); console.log(QUI, nom, type, f.reussi ? 'réussi' : 'manqué', f.score, 'en', Math.round(r.t) + ' s :', f.detail, r.sauts.join(', '), JSON.stringify(f.stats)); await p.close();
  };
  const arrets = async () => {
    // L'arrêt en plein vol, puis pendant le bilan : onFin ne part pas. Personne ne touche : la partie avance seule et se perd.
    const un = async () => {
      const p = await page(); await p.evaluate(piloter, [0, 'touch', false, false]); await p.waitForFunction(() => etat().phase === 'vol', null, { timeout: 30000 }); await p.evaluate(() => arr()); await p.waitForTimeout(1000); ok(await p.evaluate(() => fois) === 0, 'aucun onFin après un arrêt en plein vol');
      await p.evaluate(piloter, [0, 'touch', false, true]); const seul = await p.evaluate(() => { const K = PharmacoArcadeNiveaux.sautski._coeur, s = etat(); for (let i = 0; i < 9000 && !s.fini; i++) K.pas(s, 1 / 30); return { f: s.fini, r: s.reussi, t: s.t }; }); ok(seul.f && !seul.r && seul.t < 170, 'sans aucun geste, le niveau se termine seul, manqué, en ' + Math.round(seul.t) + ' s'); await p.waitForTimeout(400); await p.evaluate(() => arr()); await p.waitForTimeout(2800); ok(await p.evaluate(() => fois) === 0, 'aucun onFin après un arrêt pendant le bilan'); await p.close();
    };
    const deux = async () => {
      // Une chute, vue jusqu'au bout ; puis un appareil à 8 images par seconde : le temps du jeu reste le temps réel.
      const p = await page(); await p.evaluate(piloter, [1, 'touch', false, false]); await p.waitForFunction(() => etat().phase === 'vol' && etat().vol.t > 1, null, { timeout: 30000 }); await p.evaluate(() => { etat().vol.perdu = true; }); await p.waitForFunction(() => etat().phase === 'recep' && etat().tp > 0.6, null, { timeout: 20000 }); await p.screenshot({ path: path.join(OUT, `sautski-${QUI}-chute.png`) }); await p.waitForFunction(() => etat().phase === 'jury' && etat().tp > 1.1, null, { timeout: 9000 }); ok(await p.evaluate(() => etat().dernier.r) === 'chute', 'le sauteur déséquilibré finit dans la poudreuse'); await p.screenshot({ path: path.join(OUT, `sautski-${QUI}-neige.png`) }); await p.evaluate(() => arr());
      await p.evaluate(piloter, [0, 'touch', false, true]); const lent = await p.evaluate(async () => { const t0 = performance.now(), s0 = etat().t; let occupe = true; const charge = () => { const t = performance.now(); while (performance.now() - t < 120); if (occupe) setTimeout(charge, 0); }; charge(); await new Promise(r => setTimeout(r, 4000)); occupe = false; const d = (performance.now() - t0) / 1000, j = etat().t - s0; arr(); return j / d; }); ok(lent > 0.88 && lent < 1.12, 'à 8 images par seconde, le jeu suit le temps réel (rapport ' + lent.toFixed(2) + ')'); await p.close();
    };
    const trois = async () => {
      const c = await page({ reducedMotion: 'reduce' }); await c.evaluate(piloter, [5, 'touch', false, false]); await c.waitForFunction(() => etat().phase === 'vol' && etat().vol.t > 1.5, null, { timeout: 30000 }).then(() => ok(true, ''), () => ok(false, 'mouvement réduit : pas de vol')); await c.screenshot({ path: path.join(OUT, `sautski-${QUI}-calme.png`) }); await c.evaluate(() => arr());
      // Cadence du dessin seul, en plein vol.
      const ips = await c.evaluate(async ([src]) => { (0, eval)('window.PILOTE=' + src); PILOTE([3, 'touch', false, false]); await new Promise(r => { const f = () => etat().phase === 'vol' ? r() : requestAnimationFrame(f); f(); }); let im = 0; const t = performance.now(); await new Promise(r => { const f = () => { im++; performance.now() - t < 1500 ? requestAnimationFrame(f) : r(); }; f(); }); arr(); return im / 1.5; }, [piloter.toString()]); console.log(QUI, 'cadence en vol sur cette machine :', Math.round(ips), 'images par seconde'); await c.close();
    };
    await Promise.all([un(), deux(), trois()]);
  };
  if (QUOI === 'arrets') await arrets(); else await Promise.all(NIV.map(niveau));
  console.log('sautski', QUI, n - ko + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
