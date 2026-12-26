// Banc du curling d'arcade dans Chromium : vrais gestes (doigt, souris, clavier), fin d'un niveau et d'un match, marteleur, mouvement réduit, appareil lent, arrêt net.
// node outils/arcade/curling-essai.js <dossier des captures>   (une minute environ ; l'horloge de la page est accélérée pour les parties entières)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '../..'), OUT = process.argv[2] || require('os').tmpdir(), { chromium } = require('playwright');
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', m); } };
const attendre = (p, f, a) => p.waitForFunction(f, a === undefined ? null : a, { timeout: 45000, polling: 16 });
async function page(b, niveau, o) {
  o = o || {}; const c = await b.newContext({ viewport: o.ordi ? { width: 1280, height: 800 } : { width: 390, height: 844 }, hasTouch: !o.ordi, reducedMotion: o.calme ? 'reduce' : 'no-preference' }), p = await c.newPage(); p.on('pageerror', e => ok(false, 'erreur niveau ' + niveau + ' : ' + e.message));
  if (o.vite) await p.addInitScript(k => { const v = performance.now.bind(performance); performance.now = () => v() * k; }, o.vite);
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=curling&muet=1'); await p.waitForFunction(() => window.pret);
  await p.evaluate(([k, E]) => { window.fins = []; window.scores = []; window.A = PharmacoArcadeNiveaux.curling; window.stop = A.jouer(document.querySelector('#ja-zone'), { niveau: k - 1, fiche: false, memoire: {}, elan: E, onScore: v => scores.push(v), onFin: r => fins.push(r) }); window.S = A.jouer._s; }, [niveau, !!o.elan]);
  const q = await p.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 360 }; }); p.xy = (x, y) => [q.x + x * q.k, q.y + y * q.k]; return p;
}
// Une pierre jouée à la souris ou au doigt simulé : glisser pour viser, choisir l'effet, tenir, lâcher, frotter.
async function pierre(p, balaie) {
  const c = await p.evaluate(() => { const C = A._coeur, c = C.choisir(S, 0, null, { dx: .06, dd: .3 }); return { xv: c.xv, e: c.e, u: C.uDe(c.v) - (c.sortie ? 0 : .015), x0: S.xv }; });
  await p.mouse.move(...p.xy(180, 330)); await p.mouse.down(); await p.mouse.move(...p.xy(180 + (c.xv - c.x0) / .0125, 330), { steps: 3 }); await p.mouse.up();
  await p.mouse.click(...p.xy(c.e < 0 ? 50 : 310, 592)); const v = await p.evaluate(() => [S.xv, S.e]); ok(Math.abs(v[0] - Math.max(-2.6, Math.min(2.6, c.xv))) < .06 && v[1] === c.e, 'viser et choisir l\'effet au doigt ' + v + ' pour ' + c.xv + ',' + c.e);
  await p.mouse.move(...p.xy(180, 520)); await p.mouse.down(); await p.evaluate(u => new Promise(r => { const f = () => S.phase !== 'tient' || S.sens > 0 && S.u >= u ? r() : setTimeout(f, 2); f(); }), c.u); await p.mouse.up();
  if (balaie) { await p.mouse.down(); for (let i = 0; i < balaie; i++) { await p.mouse.move(...p.xy(150 + i % 2 * 60, 420)); await p.waitForTimeout(170); } await p.mouse.up(); }
}
const essais = {
  async 'niveau 1 entier au doigt'(b) {
    const p = await page(b, 1); await attendre(p, () => S.phase === 'vise'); await p.waitForTimeout(400); ok(await p.evaluate(() => S.reste > 18), 'vingt secondes avant le premier geste');
    await pierre(p, 7); ok(await p.evaluate(() => S.phase === 'glisse' && S.souffle < .97 && S.effort > .5), 'frotter balaie et coûte du souffle'); await p.screenshot({ path: path.join(OUT, 'curling-balai.png') });
    await attendre(p, () => S.phase === 'pose'); ok(await p.evaluate(() => S.lance === 1 && scores.length > 0), 'le score suit en direct');
    await attendre(p, () => S.phase === 'vise'); await p.mouse.click(...p.xy(180, 520)); ok(await p.evaluate(() => S.phase === 'vise' && S.lance === 1), 'un appui trop bref ne lance pas'); await p.context().close();
  },
  async 'match entier, horloge rapide'(b) {
    const p = await page(b, 3, { vite: 3 }); for (let i = 0; i < 9; i++) { await attendre(p, () => S.phase === 'vise' || fins.length); if (await p.evaluate(() => fins.length)) break; await pierre(p, 0); await attendre(p, () => S.phase !== 'glisse' && S.phase !== 'tient'); }
    await attendre(p, () => fins.length); await p.waitForTimeout(300); const r = await p.evaluate(() => ({ f: fins, max: Math.max(...scores), c: S.P.length })); ok(r.f.length === 1, 'onFin une seule fois'); const f = r.f[0]; ok(f.score % 10 === 0 && f.score >= 0 && f.score <= 6000 && f.detail.length < 190 && !/\u2014|NaN|undefined/.test(JSON.stringify(f)), 'bilan ' + JSON.stringify(f)); ok(['pastilles', 'sorties', 'doubles', 'voles', 'matchs', 'serie'].every(k => typeof f.stats[k] === 'number'), 'six statistiques'); console.log('   match : ' + (f.reussi ? 'gagné' : 'perdu') + ', ' + f.score + ', ' + f.detail); await p.context().close();
  },
  async 'clavier sur ordinateur'(b) {
    const p = await page(b, 1, { ordi: true }); await attendre(p, () => S.phase === 'vise'); const a = await p.evaluate(() => S.xv); for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowRight'); ok(await p.evaluate(a => S.xv > a + .1 || S.xv === 2.6, a), 'flèches : viser'); await p.keyboard.press('ArrowDown'); ok(await p.evaluate(() => S.e === -1), 'bas : effet à gauche'); await p.keyboard.press('ArrowUp'); ok(await p.evaluate(() => S.e === 1), 'haut : effet à droite');
    await p.keyboard.down(' '); await attendre(p, () => S.u > .45); await p.keyboard.up(' '); ok(await p.evaluate(() => S.phase === 'glisse'), 'espace tenu puis lâché : la pierre part'); for (let i = 0; i < 7; i++) { await p.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight'); await p.waitForTimeout(200); } ok(await p.evaluate(() => S.effort > .4), 'gauche et droite en alternance : balayer'); await p.screenshot({ path: path.join(OUT, 'curling-ordi.png') }); await p.context().close();
  },
  async 'marteleurs à l\'écran'(b) {
    await Promise.all([['écran', 0], ['clavier', 1]].map(async ([nom, cl]) => { const p = await page(b, 1, { vite: 4, ordi: !!cl }); await attendre(p, () => S.phase === 'vise'); const t0 = Date.now(); let i = 0; while (!(await p.evaluate(() => fins.length)) && Date.now() - t0 < 42000) { i++; if (cl) { await p.keyboard.down(' '); await p.waitForTimeout(150 + i * 37 % 160); await p.keyboard.up(' '); } else { await p.mouse.move(...p.xy(60 + i * 53 % 240, 450 + i * 29 % 100)); await p.mouse.down(); await p.waitForTimeout(150 + i * 41 % 160); await p.mouse.up(); } await p.waitForTimeout(25); } const f = await p.evaluate(() => fins[0]); ok(f && f.score <= 1200, 'marteler (' + nom + ') : partie finie, 1 200 points au plus ' + JSON.stringify(f)); await p.context().close(); }));
  },
  async 'mouvement réduit et appareil lent'(b) {
    const p = await page(b, 6, { calme: true }); await attendre(p, () => S.phase === 'vise'); await pierre(p, 0); await attendre(p, () => S.phase === 'pose' || S.phase === 'pense'); await p.screenshot({ path: path.join(OUT, 'curling-calme.png') });
    await p.context().close(); const q = await page(b, 1); await attendre(q, () => S.phase === 'vise'); await q.evaluate(() => { window.gros = setInterval(() => { const f = performance.now() + 85; while (performance.now() < f); }, 95); }); await q.evaluate(() => { const C = A._coeur; C.viser(S, .5); C.effet(S, -1); C.tenir(S); S.u = .48; S.tenu = 1; window.t0 = performance.now(); C.lacher(S); }); await attendre(q, () => S.phase !== 'glisse'); const d = await q.evaluate(() => { clearInterval(gros); return (performance.now() - t0) / 1000; }); ok(d > 3 && d < 5.4, 'appareil lent : la pierre glisse aussi vite (' + d.toFixed(1) + ' s)'); await q.context().close();
  },
  async 'multiplicateur, élan et aides'(b) {
    const p = await page(b, 1, { elan: true }); await attendre(p, () => S.phase === 'vise'); ok(await p.evaluate(() => S.mult === 1.5), 'élan : départ à x1,5'); await pierre(p, 0); ok(await p.evaluate(() => S.phase !== 'glisse' || S.mult === 2), 'poids juste : x2'); await attendre(p, () => S.phase === 'pose'); const m = await p.evaluate(() => S.mult); await attendre(p, () => S.phase === 'vise'); ok(await p.evaluate(m => S.mult === m && S.mem.vu.viser && S.mem.vu.tenir, m), 'multiplicateur gardé d\'une pierre à l\'autre, aides effacées après le premier geste'); await p.waitForTimeout(1500); await p.screenshot({ path: path.join(OUT, 'curling-sans-aide.png') });
    await p.mouse.move(...p.xy(180, 520)); await p.mouse.down(); await attendre(p, () => S.u > .99); await p.mouse.up(); await attendre(p, () => S.phase === 'pose'); ok(await p.evaluate(() => S.mult === 1), 'faute : retour à x1'); await p.context().close();
  },
  async 'arrêt et temps écoulé'(b) {
    const p = await page(b, 2, { vite: 6 }); await attendre(p, () => S.phase === 'vise'); const t0 = await p.evaluate(() => performance.now()); await attendre(p, () => fins.length); const d = await p.evaluate(t => (performance.now() - t) / 1000, t0); ok(d < 60 && await p.evaluate(() => fins.length === 1 && !fins[0].reussi && S.lance === 2), 'joueur absent : deux lancers d\'office, puis la partie s\'arrête (' + d.toFixed(0) + ' s)');
    await p.evaluate(() => { fins.length = 0; const m = PharmacoArcadeNiveaux.curling.jouer(document.querySelector('#ja-zone'), { niveau: 4, memoire: {}, onScore() {}, onFin: r => fins.push(r) }); m(); window.S2 = A.jouer._s; window.t2 = S2.t; }); await p.waitForTimeout(400); ok(await p.evaluate(() => fins.length === 0 && S2.t === t2), 'arrêt immédiat, sans onFin'); await p.context().close();
  },
};
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(); fs.mkdirSync(OUT, { recursive: true });
  const L = Object.entries(essais), suite = async k => { for (let i = k; i < L.length; i += 3) await L[i][1](b).catch(e => ok(false, L[i][0] + ' : ' + String(e.message).slice(0, 200))); }; await Promise.all([0, 1, 2].map(suite));
  console.log('curling ' + (n - ko) + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})();
