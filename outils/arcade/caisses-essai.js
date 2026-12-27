// Banc du quai des caisses : cœur (rien de bloqué, grille cohérente, score qui ne recule pas), gestes, cadence, éclats, arrêt, captures en jeu.
// Usage : node outils/arcade/caisses-essai.js coeur            (sans navigateur)
//         node outils/arcade/caisses-essai.js <dossier> [tel|ordi] [gestes|parties] [niveaux des parties]   (tout si rien)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), [, , OUT = 'coeur', QUI = 'tel', PART = 'tout', NIVEAUX = '2,8,10'] = process.argv, fait = x => PART === 'tout' || PART === x;
const J = require(path.join(R, 'arcade', 'jeux', 'caisses.js'));
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) ko++; console.log(c ? 'ok' : 'KO', m); };
/* ----- le cœur, sans navigateur ----- */
const note = e => e.dans * 1.4 - e.hors * 1.1 - e.trous * 1.5 - e.enfouis * 2.2 + e.finit * 5 - (e.refus ? 9 : 0) - e.casse * 8 - (e.deborde ? 14 : 0) - Math.max(0, e.haut - 6) * 0.5 + e.gagne * 1.2;
const FACONS = { suit: s => J.coups(s, s.main).sort((a, b) => note(b) - note(a))[0], hasard: s => { const L = J.coups(s, s.main); return L[Math.floor(s.h() * L.length)]; }, pire: s => J.coups(s, s.main).sort((a, b) => note(a) - note(b))[0], rien: () => null };
function coeur() {
  for (const [f, C] of Object.entries(J.FORMES)) ok(C.length !== 4 || f === 'fut', 'lot « ' + f + ' » : ' + C.length + ' case(s)' + (C.length === 4 ? ', la seule forme de quatre, un fût rond' : ''));
  for (let k = 0; k < 20; k++) {
    let incoh = 0, recule = 0, sansFin = 0, flotte = 0, sansZone = 0, t = 0, lots = 0; const p = J.plan(k);
    for (const f in FACONS) for (let i = 1; i <= 5; i++) {
      const s = J.creer(J.plan(k), i * 131 + k); let l = null, av = 0;
      while (!s.fini && s.t < 200) {
        if (s.main && s.main !== l) {
          l = s.main; lots++; const e = FACONS[f](s); if (e) { let q = 0; while (l.rot !== e.rot && q++ < 5) J.pivoter(s, 1); J.viser(s, e.x); s.quand = s.t + 0.35; } else s.quand = 1e9;
          const vu = new Set(); for (const b of s.lots) for (const [c, r] of J.cases(s, b)) { const i = r * s.C + c; if (r < 0 || r >= s.R || vu.has(i) || s.g[i] !== b.id) incoh++; vu.add(i); } for (const v of s.g) if (v > 0 && !s.par.has(v)) incoh++;
          for (const b of s.lots) if (J.cases(s, b).every(([c, r]) => r + 1 < s.R && (!s.g[(r + 1) * s.C + c] || s.g[(r + 1) * s.C + c] === b.id))) flotte++;
          if (!s.zones.length || s.zones.every(z => !J.vides(s, z))) sansZone++;
        }
        if (s.main && s.main.phase === 'tenu' && s.t > s.quand && !J.lacher(s)) s.quand = s.t + 0.2;
        J.unPas(s); s.evts.length = 0; const v = J.score(s); if (v < av || v % 10) recule++; av = v;
      }
      sansFin += !s.fini; t += s.t;
    }
    ok(!incoh && !recule && !sansFin && !flotte && !sansZone && p.titre.length <= 34 && p.objectif.length <= 60 && (p.nouveau || '').length <= 60, `niveau ${k + 1} (${p.titre}) : ${(t / 60).toFixed(0)} min de jeu, ${lots} lots, grille incohérente ${incoh}, lot en l'air ${flotte}, sans commande ${sansZone}, sans fin ${sansFin}, score reculé ${recule}`);
  }
}
if (OUT === 'coeur') { coeur(); console.log('caisses cœur', n - ko + '/' + n, 'contrôles'); process.exit(ko ? 1 : 0); }
/* ----- la page ----- */
const { chromium } = require('playwright'); fs.mkdirSync(OUT, { recursive: true });
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), URL_ = 'http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=caisses&muet=1';
  const ouvrir = async calme => { const c = await b.newContext({ viewport: QUI === 'tel' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: QUI === 'tel', isMobile: QUI === 'tel', deviceScaleFactor: 2, reducedMotion: calme ? 'reduce' : 'no-preference' }), p = await c.newPage(); p.on('pageerror', e => ok(false, 'erreur : ' + e.message)); await p.goto(URL_); await p.waitForFunction(() => window.pret); return p; };
  const monter = (p, k) => p.evaluate(k => { window.fins = []; window.scores = []; window.arr = null; window.avant = 0; window.arr = PharmacoArcadeNiveaux.caisses.jouer(document.querySelector('#ja-zone'), { niveau: k, fiche: false, memoire: {}, onScore: v => { scores.push(v); if (!window.arr || !arr.partie || !arr.partie.reussi) window.avant = v; }, onFin: r => fins.push(r) }); window.S = arr.partie; }, k);
  const pilote = (p, rythme) => p.evaluate(rythme => { const J = PharmacoArcadeNiveaux.caisses._coeur, note = e => e.dans * 1.4 - e.hors * 1.1 - e.trous * 1.5 - e.enfouis * 2.2 + e.finit * 5 - (e.refus ? 9 : 0) - e.casse * 8 - (e.deborde ? 14 : 0) + e.gagne; let l = null, q = 0; clearInterval(window.pil); arr.lance = true; window.pil = setInterval(() => { if (!S.main || S.main.phase !== 'tenu') return; if (S.main !== l) { l = S.main; q = 0; const e = J.coups(S, l).sort((a, b) => note(b) - note(a))[0]; let i = 0; while (l.rot !== e.rot && i++ < 5) J.pivoter(S, 1); J.viser(S, e.x); } else if (++q > rythme) J.lacher(S); }, 50); }, rythme);
  const cliche = (p, nom) => p.screenshot({ path: path.join(OUT, `caisses-${QUI}-${nom}.png`) });
  const prendre = async (ks, calme) => { const p = await ouvrir(calme); let max = 0; for (const k of ks) { await monter(p, k); await p.waitForTimeout(400); await pilote(p, 5); const t0 = await p.evaluate(() => arr.eclats); await p.waitForTimeout(6000); await cliche(p, (calme ? 'calme-' : 'jeu-') + (k + 1)); max = Math.max(max, await p.evaluate(() => arr.eclats) - t0); await p.evaluate(() => { clearInterval(pil); arr(); }); } await p.close(); return max; };
  // Gestes réels : doigt (ou souris) et clavier.
  const gestes = async () => {
    const p = await ouvrir(), r = {}; await monter(p, 0); await p.waitForTimeout(500); const g = await p.evaluate(() => { const q = document.querySelector('.pj-cv').getBoundingClientRect(); return { x: q.left, y: q.top, w: q.width }; }), X = v => g.x + v * g.w / 360, Z = v => g.y + v * g.w / 360, etat = () => p.evaluate(() => ({ x: S.cx, rot: S.main && S.main.rot, forme: S.main && S.main.forme, lots: S.st.lots, t: S.t }));
    r.gel = (await etat()).t === 0; await p.evaluate(() => { S.main.forme = 'equerre'; S.main.cel = PharmacoArcadeNiveaux.caisses._coeur.POSES.equerre[0]; S.main.rot = 0; S.p.v = 0.05; });
    if (QUI === 'tel') { const c = await p.context().newCDPSession(p), T = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: X(x), y: Z(y) }] });
      const a = await etat(); await T('touchStart', 180, 300); for (let i = 1; i <= 8; i++) await T('touchMove', 180 - i * 10, 300); await T('touchEnd'); await p.waitForTimeout(120); const d = await etat(); r.glisse = d.x < a.x; r.sansTourner = d.rot === a.rot; await T('touchStart', 200, 260); await T('touchEnd'); await p.waitForTimeout(80); r.tourne = (await etat()).rot === (a.rot + 1) % 4;
      await T('touchStart', 200, 220); for (let i = 1; i <= 6; i++) await T('touchMove', 200 + i, 220 + i * 14); await T('touchEnd'); await p.waitForTimeout(500); r.tire = (await etat()).lots === 1; await T('touchStart', 306, 590); await T('touchEnd'); await p.waitForTimeout(600); r.bouton = (await etat()).lots === 2; }
    else { await p.mouse.move(X(80), Z(300)); await p.waitForTimeout(150); const a = await etat(); await p.mouse.move(X(290), Z(300)); await p.waitForTimeout(150); const d = await etat(); r.glisse = d.x > a.x; await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(80); r.tourne = (await etat()).rot === 1; await p.mouse.click(X(306), Z(590)); await p.waitForTimeout(600); r.bouton = (await etat()).lots === 1; }
    await p.waitForTimeout(500); const a = await etat(); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(80); r.fleches = (await etat()).x === Math.max(0, a.x - 1) || (await etat()).x < a.x; await p.keyboard.press('Space'); await p.waitForTimeout(500); r.espace = (await etat()).lots === a.lots + 1; await p.close(); return r; };
  // Une partie entière du premier niveau, menée par le pilote : fin annoncée une seule fois, score au format, rien après l'arrêt.
  const entiere = async () => { const p = await ouvrir(); await monter(p, 0); await p.waitForTimeout(300); await pilote(p, 3); await p.waitForFunction(() => S.fini, null, { timeout: 60000 }); await p.waitForTimeout(700); await cliche(p, 'fin'); await p.waitForTimeout(3000); const v = await p.evaluate(() => { clearInterval(pil); return { fins, der: scores[scores.length - 1], monte: scores.every((v, i) => !i || v >= scores[i - 1]) }; }); await p.close(); return v; };
  const cadence = async () => { const p = await ouvrir(); await p.evaluate(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = g => { const c = document.querySelector('.pj-cv'); setTimeout(() => raf(g), c && c.width > 600 ? 61 : 7); return 0; }; }); await monter(p, 2); await p.evaluate(() => { arr.lance = true; }); await p.waitForTimeout(700); const v = await p.evaluate(async () => { const t = S.t, h = performance.now(); await new Promise(r => setTimeout(r, 1500)); const v = (S.t - t) / (performance.now() - h) * 1000; await new Promise(r => setTimeout(r, 4500)); return [v, arr.allege.cran]; }); await p.close(); return v; };
  if (fait('gestes')) { const [e1, e2, e3, calme, g, f, lent] = await Promise.all([prendre([0, 3, 6, 9]), prendre([1, 4, 7]), prendre([2, 5, 8, 10]), prendre([5, 8], true), gestes(), entiere(), cadence()]);
  ok(Math.max(e1, e2, e3) <= 18, 'trois éclats par seconde au plus (' + [e1, e2, e3] + ' en six secondes)'); ok(calme === 0, 'mouvement réduit : aucun éclat');
  for (const k in g) ok(g[k], 'geste : ' + { gel: 'le chrono attend le premier geste', glisse: 'glisser déplace le lot', sansTourner: 'glisser ne tourne pas le lot', tourne: 'toucher (ou cliquer) le tourne', tire: 'tirer vers le bas le pose', bouton: 'le bouton Poser le pose', fleches: 'flèches', espace: 'espace' }[k]);
  ok(f.fins.length === 1 && f.fins[0].reussi && f.fins[0].score === f.der && f.monte && !/\u2014/.test(f.fins[0].detail), 'partie entière : ' + JSON.stringify(f.fins));
  ok(lent[0] > 0.93 && lent[0] < 1.07, 'appareil lent (16 images par seconde) : le jeu garde son allure, ' + lent[0].toFixed(2)); ok(lent[1] > 0, 'appareil lent : le décor s\'allège seul (cran ' + lent[1] + ')');
  }
  /* parties entières jouées en direct : le score du haut est la somme des « + » affichés, sous 1 000 avant l'objectif, et les primes sont nommées */
  if (fait('parties')) { const jouee = async k => { const p = await ouvrir(); await monter(p, k); await p.waitForTimeout(300); await pilote(p, 3); await p.waitForFunction(() => S.fini, null, { timeout: 160000 }); await p.waitForTimeout(2000); await cliche(p, 'fin-' + (k + 1)); await p.waitForFunction(() => fins.length > 0, null, { timeout: 9000 });
    const r = await p.evaluate(() => { clearInterval(pil); return { f: fins[0], n: fins.length, scores, avant, plus: arr.vue().plus, primes: S.primes, t: S.t }; }), c = 1 + k / 2, f = r.f, nom = 'niveau ' + (k + 1) + ' : ';
    ok(r.n === 1 && f.score % 10 === 0 && f.score <= 3000 * c, nom + Math.round(r.t) + ' s, onFin une fois, multiple de 10, sous le plafond (' + JSON.stringify(f) + ')'); ok(r.scores.every((v, i) => !i || v >= r.scores[i - 1]) && r.scores[r.scores.length - 1] === f.score, nom + 'le score du haut monte (' + r.scores.length + ' fois) et finit sur le score rendu'); ok(r.plus === f.score, nom + 'la somme des « + » affichés est le score rendu (' + r.plus + ' et ' + f.score + ')'); ok(r.avant < 1000 * c && (f.reussi ? f.score >= 1000 * c : f.score < 1000 * c), nom + 'sous 1 000 avant l\'objectif (' + Math.round(r.avant / c) + ' ramené au niveau 1), au moins 1 000 ensuite'); ok(!/sur 10\b|\u2014/.test(f.detail), nom + 'détail sans note ni tiret cadratin'); if (f.reussi) ok(r.primes.length > 1, nom + 'primes de fin ' + JSON.stringify(r.primes)); await p.close(); return f.reussi; };
    const E = await Promise.all(NIVEAUX.split(',').map(x => jouee(x - 1))); ok(E.filter(Boolean).length >= E.length / 2, 'le joueur automatique réussit au moins un niveau sur deux'); }
  console.log('caisses', QUI, n - ko + '/' + n, 'contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 600)); process.exit(1); });
