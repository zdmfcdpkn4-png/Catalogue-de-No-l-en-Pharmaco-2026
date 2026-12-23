// Banc du flipper d'arcade : physique (aucune bille hors du plateau, aucune bille figée, dix tables), commandes, règles, arrêt, captures en jeu.
// Usage : node outils/arcade/flipper-essai.js <dossier des captures> [tel|ordi]
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), [, , OUT = require('os').tmpdir(), QUI = 'tel'] = process.argv, { chromium } = require('playwright');
const J = require(path.join(R, 'arcade', 'jeux', 'flipper.js'));
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) ko++; console.log(c ? 'ok' : 'KO', m); };
/* ----- le cœur, sans navigateur : chaque table, batteurs battus au hasard ----- */
for (let k = 0; k < 10; k++) {
  let sorties = 0, figees = 0, traverse = 0, pousses = 0, t = 0, immobile = 0, decroit = 0;
  for (let i = 1; i <= 14; i++) {
    const s = J.creer(J.plan(k), i * 131 + k), der = new Map(); let av = 0;
    while (!s.fini && s.t < 260) {
      const l = s.billes.length === 1 && s.billes[0].pret; if (Math.floor(s.t * 240) % 24 === 0) { s.g = l ? s.arme && s.charge < 0.5 : s.h() < 0.45; s.d = !l && s.h() < 0.45; }
      J.unPas(s); s.evts.length = 0;
      for (const b of s.billes) {
        if (!isFinite(b.x + b.y)) sorties++; if (!b.lane && !b.rampe && b.y < 470 && b.y > 115 && (b.x < 10 || b.x > 328)) sorties++; if (!b.lane && b.y > 115 && b.x > 330) traverse++;
        const d = der.get(b); if (b.lane || b.bloquee || !d || Math.hypot(b.x - d[0], b.y - d[1]) > 12 || (b.y > 430 && (b.x < 169 ? s.g : s.d))) der.set(b, [b.x, b.y, s.t]); else if (s.t - d[2] > 7) { immobile++; der.set(b, [b.x, b.y, s.t]); }
      }
      const v = J.score(s); if (v < av || v % 10) decroit++; av = v;
    }
    figees += !s.fini; sorties += s.echappees; pousses += s.debloques; t += s.joue;
  }
  ok(!sorties && !traverse && !figees && !immobile && !decroit, `table ${k + 1} : ${(t / 60).toFixed(0)} min simulées, sorties ${sorties}, parois traversées ${traverse}, parties sans fin ${figees}, billes immobiles plus de 7 s ${immobile}, score en baisse ou hors dizaine ${decroit}, coups de pouce ${(60 * pousses / t).toFixed(2)} par minute`);
}
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), URL_ = 'http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=flipper&muet=1';
  const ouvrir = async calme => { const c = await b.newContext({ viewport: QUI === 'tel' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: QUI === 'tel', isMobile: QUI === 'tel', deviceScaleFactor: 2, reducedMotion: calme ? 'reduce' : 'no-preference' }), p = await c.newPage(); p.on('pageerror', e => ok(false, 'erreur : ' + e.message)); await p.goto(URL_); await p.waitForFunction(() => window.pret); return p; };
  const monter = (p, k, fiche, memoire) => p.evaluate(([k, fiche, memoire]) => { window.fins = []; window.scores = []; window.mem = memoire || {}; window.arr = PharmacoArcadeNiveaux.flipper.jouer(document.querySelector('#ja-zone'), { niveau: k, fiche, memoire: window.mem, onScore: v => scores.push(v), onFin: r => fins.push(r) }); window.S = arr.partie; }, [k, fiche, memoire]);
  const pilote = p => p.evaluate(() => { clearInterval(window.pil); window.pil = setInterval(() => { const l = S.billes.length === 1 && S.billes[0].pret; if (l) { S.g = S.arme && S.charge < 0.45; S.d = false; return; } const z = c => S.billes.some(b => !b.lane && !b.rampe && b.y > 462 && b.y < 512 && b.vy > -50 && (c ? b.x > 172 : b.x < 166)); S.g = z(0) && Math.random() < 0.75; S.d = z(1) && Math.random() < 0.75; }, 40); });
  /* captures en jeu : dix tables, quatre pages à la fois */
  const prendre = async (ks, calme) => { const p = await ouvrir(calme); for (const k of ks) { await monter(p, k, false); await pilote(p); await p.waitForTimeout(5200); await p.screenshot({ path: path.join(OUT, `flipper-jeu-${QUI}-${calme ? 'calme-' : ''}${k + 1}.png`) }); await p.evaluate(() => { clearInterval(pil); arr(); }); } await p.close(); };
  await Promise.all([prendre([0, 3, 6]), prendre([1, 4, 7]), prendre([2, 5]), prendre([8, 9])]);
  await prendre([5], true);
  /* règles, commandes, fin, arrêt */
  const p = await ouvrir(); await monter(p, 0, true); await p.waitForTimeout(900); await p.screenshot({ path: path.join(OUT, `flipper-fiche-${QUI}.png`) });
  ok(await p.evaluate(() => S.t === 0), 'règles affichées : la partie attend'); const q = await p.evaluate(() => { const r = document.querySelector('.pj-cv').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), X = u => q[0] + q[2] * u, YY = u => q[1] + q[3] * u;
  const cdp = QUI === 'tel' ? await p.context().newCDPSession(p) : null, bas = async (...x) => cdp ? cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: x.map((v, i) => ({ x: X(v[0]), y: YY(v[1]), id: i })) }) : (await p.mouse.move(X(x[0][0]), YY(x[0][1])), p.mouse.down()), haut = () => cdp ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }) : p.mouse.up();
  await bas([0.3, 0.6]); await haut(); await p.waitForTimeout(900); ok(await p.evaluate(() => S.t > 0 && S.billes[0] && S.billes[0].pret), 'un appui ferme les règles, la bille est au lanceur');
  await bas([0.3, 0.7]); await p.waitForTimeout(400); const ch = await p.evaluate(() => [S.charge, S.g, S.d]); ok(ch[0] > 0.2 && ch[1] && !ch[2], 'appui tenu à gauche : le lanceur s\'arme, batteur gauche seul'); await haut(); await p.waitForTimeout(120); ok(await p.evaluate(() => S.billes[0].vy < -300 && !S.g), 'relâché : la bille part, le batteur retombe');
  await p.waitForTimeout(900); if (cdp) { await bas([0.2, 0.8], [0.8, 0.8]); await p.waitForTimeout(60); ok(await p.evaluate(() => S.g && S.d && S.bat[0].ang < 0 && S.bat[1].ang < 0), 'deux doigts : les deux batteurs levés en 60 ms'); await haut(); } else { await p.keyboard.down('ArrowRight'); await p.waitForTimeout(60); ok(await p.evaluate(() => S.d && S.bat[1].ang < 0), 'flèche droite : batteur droit levé en 60 ms'); await p.keyboard.up('ArrowRight'); await p.waitForTimeout(60); ok(await p.evaluate(() => !S.d), 'flèche relâchée : il retombe'); }
  await bas([0.5, 0.03]); await haut(); await p.waitForTimeout(60); ok(await p.evaluate(() => S.tilts === 1), 'toucher l\'afficheur secoue la table');
  await p.evaluate(() => { S.reste = 0.05; S.billes.forEach(b => { b.lane = false; b.pret = false; b.x = 169; b.y = 300; }); }); await p.waitForTimeout(700); await p.screenshot({ path: path.join(OUT, `flipper-fin-${QUI}.png`) }); await p.waitForTimeout(1600); const f = await p.evaluate(() => fins); ok(f.length === 1 && f[0].reussi === false && f[0].score % 10 === 0 && /Temps écoulé/.test(f[0].detail), 'temps écoulé : onFin une fois, niveau manqué, score partiel (' + JSON.stringify(f[0]) + ')');
  await monter(p, 1, false, { reserve: 2 }); ok(await p.evaluate(() => S.stock === 5), 'billes de secours gardées d\'un niveau à l\'autre'); await p.evaluate(() => { S.reussi = true; S.surplus = 900; S.reste = 0.05; S.billes = [{ x: 169, y: 300, vx: 0, vy: 0, z: 0, calme: 0, immunT: 0 }]; S.servir = 0; }); await p.waitForTimeout(2300); const g = await p.evaluate(() => [fins, scores, mem]); ok(g[0].length === 1 && g[0][0].reussi && g[0][0].score >= 1500 && g[1].length > 0 && g[1][g[1].length - 1] === g[0][0].score, 'mission remplie : réussi, score au moins à l\'échelle, onScore d\'accord avec le score final (' + g[0][0].score + ')');
  await monter(p, 3, false); await p.waitForTimeout(400); const a = await p.evaluate(async () => { arr(); const t = S.t; await new Promise(r => setTimeout(r, 2200)); return [S.t === t, fins.length]; }); ok(a[0] && a[1] === 0, 'arrêt immédiat, sans onFin');
  console.log('flipper', QUI, n - ko + '/' + n, 'contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
