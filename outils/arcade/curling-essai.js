// Banc du curling d'arcade dans Chromium : vrais gestes (doigt, souris, clavier), balayage, coup spécial, match entier, marteleurs, joueur absent, formats, arrêt net.
// node outils/arcade/curling-essai.js <dossier des captures> [gestes|formats]   (l'horloge de la page est accélérée pour les parties entières)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '../..'), OUT = process.argv[2] || require('os').tmpdir(), QUOI = process.argv[3], { chromium } = require('playwright');
const TY = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', m); } };
const attendre = (p, f, a) => p.waitForFunction(f, a === undefined ? null : a, { timeout: 45000, polling: 16 });
async function page(b, niveau, o) {
  o = o || {}; const v = o.vue || (o.ordi ? [1280, 800] : [390, 844]), c = await b.newContext({ viewport: { width: v[0], height: v[1] }, hasTouch: !o.ordi, reducedMotion: o.calme ? 'reduce' : 'no-preference' }), p = await c.newPage(); p.on('pageerror', e => ok(false, 'erreur niveau ' + niveau + ' : ' + e.message));
  if (o.vite) await p.addInitScript(k => { const v = performance.now.bind(performance); performance.now = () => v() * k; }, o.vite);
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=curling&muet=1'); await p.waitForFunction(() => window.pret);
  p.lancer = (k, E) => p.evaluate(([k, E, L]) => { window.fins = []; window.scores = []; window.A = PharmacoArcadeNiveaux.curling; window.stop = A.jouer(document.querySelector('#ja-zone'), { niveau: k - 1, fiche: false, memoire: L ? {} : { appris: 1 }, elan: E, onScore: v => scores.push(v), onFin: r => fins.push(r) }); window.S = A.jouer._s; window.C = A._coeur; }, [k, !!E, !!o.lecon]);
  await p.lancer(niveau, o.elan); const q = await p.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return { x: r.left, y: r.top, k: r.width / 360 }; }); p.xy = (x, y) => [q.x + x * q.k, q.y + y * q.k]; return p;
}
const libre = p => attendre(p, () => S.phase === 'vise' || fins.length);
// Une pierre tirée comme au doigt : appuyer, reculer à la longueur voulue, lâcher. vers : point visé ; u : force, ou rien pour la maison.
async function tirer(p, vers, u) {
  const c = await p.evaluate(([v, u]) => ({ xv: v, u: u == null ? C.uPour(S, C.T - .1) : u, x0: S.x0 }), [vers, u]), dx = -(c.xv - c.x0) / .036, dy = 10 + 112 * c.u;
  await p.mouse.move(...p.xy(180, 440)); await p.mouse.down(); for (const k of [.3, .6, .8, .9, 1]) { await p.mouse.move(...p.xy(180 + dx * k, 440 + dy * k)); await p.waitForTimeout(45); } return c;
}
// Des coups de balai, à la fermeture de l'anneau (dec : décalage en battements). suite : les côtés, -1 ou 1.
async function frotter(p, suite, dec) { let n = 0; for (const c of suite) { await attendre(p, ([n0, d]) => S.phase !== 'glisse' || S.tb - (S.mem.biais || 0) >= (Math.max(S.kd + 1, n0) + 1 + d) * S.p.bat - .02, [0, dec || 0]); if (await p.evaluate(() => S.phase !== 'glisse')) break; await p.mouse.click(...p.xy(c > 0 ? 300 : 60, 560)); n++; } return n; }
const essais = {
  async 'lanceur et balais'(b) {
    const p = await page(b, 1); await libre(p); ok(await p.evaluate(() => S.reste > 12 && Math.abs(S.x0) >= 1), 'quatorze secondes avant le premier geste, plot de côté');
    const c = await tirer(p, .4, .4); const v = await p.evaluate(() => [S.phase, S.u0, S.xv0, S.reste]); ok(v[0] === 'tire' && Math.abs(v[1] - c.u) < .02 && Math.abs(v[2] - .4) < .08 && v[3] <= 7, 'vers le bas la force, de côté la direction ' + v); await p.screenshot({ path: path.join(OUT, 'curling-recul.png') });
    await p.mouse.up(); ok(await p.evaluate(() => S.phase === 'elan' && S.lance === 1), 'lâcher : le lanceur part en fente'); await attendre(p, () => S.phase === 'glisse'); ok(await p.evaluate(() => Math.abs(S.q.y) < .8 && Math.hypot(S.q.vx, S.q.vy) > 4), 'la pierre quitte sa main à la ligne, à la bonne vitesse');
    const xa = await p.evaluate(() => C.predire(S, S.q)); await frotter(p, [1, 1, 1]); const r = await p.evaluate(() => [S.b.c, S.vert, S.balaye, S.chaleur, C.predire(S, S.q).x]); ok(r[1] === 3 && r[3] > .05, 'trois appuis au rythme : verts, et le balai chauffe ' + r); ok(r[4] > xa.x + .3, 'rester à droite pousse à droite : ' + xa.x.toFixed(2) + ' puis ' + r[4].toFixed(2)); await p.screenshot({ path: path.join(OUT, 'curling-balai.png') });
    await attendre(p, () => S.phase === 'pose'); ok(await p.evaluate(() => scores.length > 0), 'le score suit en direct'); await libre(p);
    await p.mouse.click(...p.xy(180, 440)); ok(await p.evaluate(() => S.phase === 'vise' && S.lance === 1), 'un simple appui ne lance pas'); await tirer(p, 0); await p.mouse.move(...p.xy(180, 440)); await p.mouse.up(); ok(await p.evaluate(() => S.phase === 'vise' && S.lance === 1), 'revenir au point de départ annule');
    await tirer(p, 0, .3); await p.mouse.up(); await attendre(p, () => S.phase === 'glisse'); const ya = await p.evaluate(() => C.predire(S, S.q)); await frotter(p, [-1, 1, -1, 1]); const yb = await p.evaluate(() => C.predire(S, S.q)); ok(yb.y > ya.y + .5 && Math.abs(yb.x - ya.x) < .35, 'alterner : plus loin et presque droit, ' + ya.y.toFixed(2) + ' puis ' + yb.y.toFixed(2) + ', écart ' + (yb.x - ya.x).toFixed(2)); await p.context().close();
  },
  async 'première pierre, trois consignes'(b) {
    const p = await page(b, 1, { lecon: true }); await libre(p); ok(await p.evaluate(() => S.tour.lecon && S.file.length === 5), 'une pierre de plus, avant les cinq'); await tirer(p, 0); await p.mouse.up(); await attendre(p, () => S.phase === 'glisse'); ok(await p.evaluate(() => S.le === 0), 'd\'abord alterner'); await frotter(p, [-1, 1, -1, 1]); ok(await p.evaluate(() => S.le === 1), 'puis un seul côté'); await p.screenshot({ path: path.join(OUT, 'curling-lecon.png') }); await frotter(p, [1, 1, 1]); ok(await p.evaluate(() => S.le === 2), 'puis laisser glisser');
    await attendre(p, () => S.phase === 'vise' && !S.tour.lecon); ok(await p.evaluate(() => !S.lance && !S.pts && !C.score(S) && S.mem.appris && !S.P.length), 'elle ne compte pas, et la glace est rendue nette'); await p.context().close();
    const q = await page(b, 1, { lecon: true, vite: 5 }); await attendre(q, () => S.phase === 'vise' && !S.tour.lecon); ok(await q.evaluate(() => !S.lance && !S.office), 'sans geste, la leçon passe d\'elle-même'); await q.context().close();
  },
  async 'balai affolé, crochet, élan'(b) {
    const p = await page(b, 2, { elan: true }); await libre(p); ok(await p.evaluate(() => S.mult === 1.5), 'élan : départ à x1,5'); await tirer(p, 1.4); await p.waitForTimeout(200); const a = await p.evaluate(() => S.xv0), P0 = await p.evaluate(() => S.u0);
    const dx = await p.evaluate(() => -(S.xv0 - S.x0) / .036), dy = 10 + 112 * P0; await p.mouse.move(...p.xy(180 + dx + 20, 440 + dy)); await p.mouse.move(...p.xy(180 + dx + 42, 440 + dy)); const h = await p.evaluate(() => [S.e, S.xv0]); ok(h[0] === 1 && Math.abs(h[1] - a) < .8, 'coup sec à droite : effet à droite, visée gardée ' + h + ' depuis ' + a.toFixed(2)); await p.mouse.up();
    await attendre(p, () => S.phase === 'glisse'); for (let i = 0; i < 16; i++) { await p.mouse.click(...p.xy(i % 2 ? 300 : 60, 560)); await p.waitForTimeout(50); } const f = await p.evaluate(() => [S.casse, S.eff, S.vert]); ok(f[0] > 0 && f[1] < .3 && !f[2], 'toucher trop vite casse le rythme ' + f); await p.context().close();
  },
  async 'clavier'(b) {
    const p = await page(b, 1, { ordi: true }); await libre(p); await p.keyboard.down(' '); await p.waitForTimeout(200); const a = await p.evaluate(() => S.xv0); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(260); await p.keyboard.up('ArrowRight'); ok(await p.evaluate(a => S.xv0 > a + .15, a), 'flèches : viser'); await p.keyboard.press('ArrowUp'); ok(await p.evaluate(() => S.e === 1), 'haut : crochet'); await attendre(p, () => S.u0 > .44); await p.keyboard.up(' '); ok(await p.evaluate(() => S.phase === 'elan'), 'espace lâché : la pierre part');
    await attendre(p, () => S.phase === 'glisse'); for (let i = 0; i < 4; i++) { await attendre(p, () => S.phase !== 'glisse' || S.tb - (S.mem.biais || 0) >= (S.kd + 2) * S.p.bat - .02); await p.keyboard.press('ArrowLeft'); } ok(await p.evaluate(() => S.balaye > .3 && S.b.c < -.4), 'flèche gauche au rythme : balayer à gauche'); await p.screenshot({ path: path.join(OUT, 'curling-ordi.png') }); await p.context().close();
  },
  async 'match entier'(b) {
    const p = await page(b, 3, { vite: 2.5 }); for (let i = 0; i < 9; i++) { await libre(p); if (await p.evaluate(() => fins.length)) break; await tirer(p, 0); await p.mouse.up(); await attendre(p, () => !/glisse|tire|elan/.test(S.phase)); }
    await attendre(p, () => fins.length); await p.waitForTimeout(300); const f = await p.evaluate(() => fins); ok(f.length === 1, 'onFin une seule fois'); ok(f[0].score % 10 === 0 && f[0].score >= 0 && f[0].score <= 6000 && f[0].detail.length < 190 && !/\u2014|NaN|undefined/.test(JSON.stringify(f[0])), 'bilan ' + JSON.stringify(f[0])); ok(['pastilles', 'sorties', 'doubles', 'voles', 'matchs', 'serie'].every(k => typeof f[0].stats[k] === 'number'), 'six statistiques'); console.log('   match : ' + (f[0].reussi ? 'gagné' : 'perdu') + ', ' + f[0].score + ', ' + f[0].detail); await p.context().close();
  },
  async 'coup spécial'(b) {
    const p = await page(b, 4); await libre(p); await tirer(p, 0, .3); await p.mouse.up(); await attendre(p, () => S.phase === 'glisse'); await p.evaluate(() => { S.chaleur = .97; }); await frotter(p, [-1, 1, -1]); ok(await p.evaluate(() => S.stock === 'leste' && S.use), 'chaleur pleine : la masse est gagnée'); await libre(p); await p.mouse.click(...p.xy(40, 576)); ok(await p.evaluate(() => S.arme && S.phase === 'vise'), 'toucher la masse l\'arme, sans lancer'); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, 'curling-masse.png') }); await tirer(p, 0, .9); await p.mouse.up(); await attendre(p, () => S.phase === 'glisse'); ok(await p.evaluate(() => S.q.leste && S.q.m === 3 && !S.stock), 'la pierre lestée part, une seule fois'); await p.context().close();
  },
  async 'marteleurs'(b) {
    await Promise.all([['écran', 0], ['clavier', 1]].map(async ([nom, cl]) => { const p = await page(b, 1, { vite: 3, ordi: !!cl }); await libre(p); const t0 = Date.now(); let i = 0; while (!(await p.evaluate(() => fins.length)) && Date.now() - t0 < 38000) { i++; if (cl) { await p.keyboard.down(' '); await p.waitForTimeout(150 + i * 37 % 160); await p.keyboard.up(' '); } else { await p.mouse.move(...p.xy(60 + i * 53 % 240, 400 + i * 29 % 100)); await p.mouse.down(); await p.mouse.move(...p.xy(60 + i * 71 % 240, 430 + i * 47 % 170), { steps: 3 }); await p.mouse.up(); } await p.waitForTimeout(25); } const f = await p.evaluate(() => fins[0]); ok(f && f.score <= 1200, 'marteler (' + nom + ') : partie finie, 1 200 points au plus ' + JSON.stringify(f)); await p.context().close(); }));
  },
  async 'absent, lent, arrêt'(b) {
    let p = await page(b, 5, { vite: 6 }); const t0 = await p.evaluate(() => performance.now()); await attendre(p, () => fins.length); const d = await p.evaluate(t => (performance.now() - t) / 1000, t0); ok(d < 45 && await p.evaluate(() => fins.length === 1 && !fins[0].reussi), 'joueur absent : la partie s\'arrête (' + d.toFixed(0) + ' s)');
    await p.lancer(5); await p.evaluate(() => { stop(); window.t2 = S.t; }); await p.waitForTimeout(400); ok(await p.evaluate(() => !fins.length && S.t === t2), 'arrêt immédiat, sans onFin'); await p.context().close();
    p = await page(b, 1); await libre(p); await p.evaluate(() => { window.gros = setInterval(() => { const f = performance.now() + 85; while (performance.now() < f); }, 95); C.tirer(S, C.uPour(S, 15.8), 0); window.t1 = performance.now(); C.lacher(S); }); await attendre(p, () => !/glisse|elan/.test(S.phase)); const g = await p.evaluate(() => { clearInterval(gros); return (performance.now() - t1) / 1000; }); ok(g > 3.4 && g < 5.6, 'appareil lent : la pierre glisse aussi vite (' + g.toFixed(1) + ' s)'); await p.context().close();
  },
};
const FORMATS = [['petit', [390, 664]], ['calme', [390, 844], 1], ['tablette', [820, 1180]], ['paysage', [1180, 820]]];
async function format(b, [nom, vue, calme]) {
  const p = await page(b, 1, { vue, calme, vite: 2 }); for (let k = 1; k <= 14; k++) { if (k > 1) { await p.evaluate(() => stop()); await p.lancer(k); } await libre(p); await p.waitForTimeout(120);
    const q = await p.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom]; }); ok(q.every(v => v > -1.5), nom + ' niveau ' + k + ' : le jeu tient dans l\'écran ' + q.map(Math.round)); await p.evaluate(() => { const v = S.p.genre === 'sortie' ? .9 : C.uPour(S, 15.5); C.tirer(S, v, 0); }); await p.waitForTimeout(90); if (k <= 12) await p.screenshot({ path: path.join(OUT, 'curling-' + nom + '-' + k + 'a.png') }); await p.evaluate(() => { C.lacher(S); let i = 0; window.fr = setInterval(() => { if (S.phase === 'glisse' && S.tb >= (S.kd + 2) * S.p.bat) C.frotter(S, 0); }, 16); }); await p.waitForTimeout(1300); if (k <= 12) await p.screenshot({ path: path.join(OUT, 'curling-' + nom + '-' + k + 'b.png') }); await p.evaluate(() => clearInterval(fr)); }
  await p.context().close();
}
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(); fs.mkdirSync(OUT, { recursive: true });
  const L = QUOI === 'formats' ? [] : Object.entries(essais); await Promise.all([0, 1, 2].map(async k => { for (let i = k; i < L.length; i += 3) await L[i][1](b).catch(e => ok(false, L[i][0] + ' : ' + String(e.message).slice(0, 240))); }));
  if (QUOI !== 'gestes') await Promise.all([0, 1].map(async k => { for (let i = k; i < FORMATS.length; i += 2) await format(b, FORMATS[i]).catch(e => ok(false, FORMATS[i][0] + ' : ' + String(e.message).slice(0, 240))); }));
  console.log('curling ' + (n - ko) + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})();
