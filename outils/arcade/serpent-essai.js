// Banc du serpent d'Hygie : cœur (rien de bloqué, passage toujours possible, score qui ne recule pas), commandes, cadence, éclats, arrêt, captures en jeu.
// Usage : node outils/arcade/serpent-essai.js coeur            (sans navigateur, environ 20 s)
//         node outils/arcade/serpent-essai.js <dossier> [tel|ordi]
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), [, , OUT = 'coeur', QUI = 'tel'] = process.argv;
const J = require(path.join(R, 'arcade', 'jeux', 'serpent.js')), E = require(path.join(__dirname, 'serpent-etalon.js')), hyp = Math.hypot;
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) ko++; console.log(c ? 'ok' : 'KO', m); };
/* ----- le cœur, sans navigateur ----- */
// Toute case où un flacon peut naître est-elle joignable par la tête (rayon 9), tubes compris ?
function joignable(p) {
  const s = J.creer(p, 3), pas = 6, C = Math.floor(J.LX / pas), L = Math.floor(J.LY / pas), libre = (x, y) => { s.q.n = 0; return !J.contact(s, s.q, x, y, 9, 0) || (p.ponts || []).some(b => Math.abs(x - b.x) < b.l / 2 && Math.abs(y - b.y) < b.h / 2 - 8); }, vu = new Uint8Array(C * L), F = [[27, 78]]; if (p.pots) return 1;
  vu[78 * C + 27] = 1; while (F.length) { const [c, l] = F.pop(), x = c * pas + 3, y = l * pas + 3, V = [[c + 1, l], [c - 1, l], [c, l + 1], [c, l - 1]]; for (const t of p.trous || []) if (hyp(t[0] - x, t[1] - y) < 10) { const u = p.trous.find(o => o !== t && o[2] === t[2]); V.push([Math.floor(u[0] / pas), Math.floor(u[1] / pas)]); } for (const [a, b] of V) if (a >= 0 && b >= 0 && a < C && b < L && !vu[b * C + a] && libre(a * pas + 3, b * pas + 3)) { vu[b * C + a] = 1; F.push([a, b]); } }
  let bon = 0, tot = 0; for (let l = 0; l < L; l++) for (let c = 0; c < C; c++) { const x = c * pas + 3, y = l * pas + 3; if (J.gene(s, x, y, 17)) continue; tot++; bon += vu[l * C + c]; } return bon / tot;
}
function coeur() {
  for (let k = 0; k < 24; k++) {
    const p = J.plan(k); let sorties = 0, recule = 0, fige = 0, sansFin = 0, dedans = 0, reussis = 0; const NB = 10;
    for (let i = 0; i < 12; i++) { // au hasard, cap tenu, zigzag : la tête avance toujours et ne traverse aucun obstacle
      const s = J.creer(J.plan(k), i * 131 + k), q = s.q, h = J.mulberry(i + 7); let av = 0, lu = 0, X = q.x, Y = q.y, T = 0;
      while (!s.fini && s.t < 200) { if (s.t >= lu) { lu = s.t + (i % 3 ? 0.4 : 2.5); J.orienter(s, h() * 6.28 - 3.14); if (i % 4 === 1) J.bondir(s); if (i % 4 === 3) { s.reste += 3; q.L = Math.max(q.L, 100); } } J.unPas(s); s.evts.length = 0;
        if (!isFinite(q.x + q.y + q.m) || q.x < 0 || q.y < 0 || q.x > J.LX || q.y > J.LY) sorties++; if (hyp(q.x - X, q.y - Y) > 14 || !s.parti) { X = q.x; Y = q.y; T = s.t; } else fige = Math.max(fige, s.t - T); if (!q.n) for (const o of s.O) if (o.l && !o.bas && Math.abs(q.x - o.x) < o.l / 2 - 1 && Math.abs(q.y - o.y) < o.h / 2 - 1) dedans++; const v = J.score(s); if (v < av || v % 10) recule++; av = v; if (s.t > 150) s.reste = 0; }
      sansFin += !s.fini;
    }
    for (let i = 0; i < NB; i++) reussis += E.niveau(k, E.PROFILS.expert, {}, null, null).reussi; const a = joignable(p);
    ok(!sorties && !recule && !sansFin && !dedans && fige < 2 && a > 0.995 && reussis >= NB * (k < 12 ? 0.7 : 0.5), `niveau ${k + 1} (${p.titre}) : terrain joignable ${(100 * a).toFixed(1)} %, expert ${reussis} sur ${NB}, sur place ${fige.toFixed(2)} s au pire, sorties ${sorties}, dans un obstacle ${dedans}, sans fin ${sansFin}, score reculé ${recule}`);
  }
  for (let k = 0; k < 40; k++) { const p = J.plan(k); if (p.titre.length > 34 || p.objectif.length > 60 || (p.nouveau || '').length > 60 || /\u2014/.test(p.titre + p.objectif + p.nouveau)) ok(false, 'textes du niveau ' + (k + 1)); }
}
if (OUT === 'coeur') { coeur(); console.log('serpent cœur', n - ko + '/' + n, 'contrôles'); process.exit(ko ? 1 : 0); }
/* ----- la page ----- */
const { chromium } = require('playwright');
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const PILOTE = '(()=>{const ronde=' + E.ronde + ';const sensDe=' + E.sensDe + ';const but=' + E.but + ';return but;})()';
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), URL_ = 'http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=serpent&muet=1';
  const ouvrir = async calme => { const c = await b.newContext({ viewport: QUI === 'tel' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: QUI === 'tel', isMobile: QUI === 'tel', deviceScaleFactor: 2, reducedMotion: calme ? 'reduce' : 'no-preference' }), p = await c.newPage(); p.on('pageerror', e => ok(false, 'erreur : ' + e.message)); await p.goto(URL_); await p.waitForFunction(() => window.pret); return p; };
  const monter = (p, k) => p.evaluate(k => { window.fins = []; window.scores = []; window.arr = PharmacoArcadeNiveaux.serpent.jouer(document.querySelector('#ja-zone'), { niveau: k, fiche: false, memoire: {}, onScore: v => scores.push(v), onFin: r => fins.push(r) }); window.S = arr.partie; }, k);
  const pilote = p => p.evaluate(src => { const J = PharmacoArcadeNiveaux.serpent._coeur, hyp = Math.hypot, alea = Math.random, m = {}, P = { vu: 0.02, large: 7, filet: 0.7, or: 1 }, but = eval(src); clearInterval(window.pil); window.pil = setInterval(() => { if (S.fini) return; const b = but(S, m, P); J.orienter(S, J.flairer(S, S.q, b[0], b[1], { vue: 1, n: 11 })); }, 60); }, PILOTE);
  const cliche = (p, nom) => p.screenshot({ path: path.join(OUT, `serpent-${QUI}-${nom}.png`) });
  const prendre = async (ks, calme) => { const p = await ouvrir(calme); let max = 0; for (const k of ks) { await monter(p, k); await pilote(p); const t0 = await p.evaluate(() => arr.eclats); await p.waitForTimeout(6000); await cliche(p, (calme ? 'calme-' : 'jeu-') + (k + 1)); max = Math.max(max, await p.evaluate(() => arr.eclats) - t0); await p.evaluate(() => { clearInterval(pil); arr(); }); } await p.close(); return max; };
  const cadence = async () => { const p = await ouvrir(); await p.evaluate(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = g => { setTimeout(() => raf(g), 61); return 0; }; }); await monter(p, 5); await p.waitForTimeout(900); await pilote(p); await p.waitForTimeout(500); const v = await p.evaluate(async () => { const t = S.t, h = performance.now(); await new Promise(r => setTimeout(r, 4000)); return [(S.t - t) / (performance.now() - h) * 1000, arr.allege.cran, arr.allege.fige]; }); await p.close(); return v; };
  const [e1, e2, e3, calme, lent] = await Promise.all([prendre([0, 3, 6, 9]), prendre([1, 4, 7, 10]), prendre([2, 5, 8, 11]), prendre([4, 11], true), cadence()]);
  ok(Math.max(e1, e2, e3) <= 18, 'trois éclats par seconde au plus (' + [e1, e2, e3] + ' en six secondes)'); ok(calme === 0, 'mouvement réduit : aucun éclat'); ok(lent[0] > 0.8 && (lent[1] >= 1 || lent[2]), `appareil lent (16 images par seconde) : jeu à ${Math.round(100 * lent[0])} % de sa vitesse, image allégée ou jugée sans effet`);
  /* commandes */
  const p = await ouvrir(); await monter(p, 0); await p.waitForTimeout(1200); await cliche(p, 'depart'); ok(await p.evaluate(() => S.t === 0), 'le chrono attend le premier geste'); ok(await p.evaluate(() => performance.getEntriesByType('resource').some(e => /menu-pharmacogames\.webp/.test(e.name) && e.decodedBodySize > 0)), 'le logo de la pharmacotechnie est chargé');
  const q = await p.evaluate(() => { const r = document.querySelector('.pj-cv').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), X = u => q[0] + q[2] * u, Yy = u => q[1] + q[3] * u, cdp = QUI === 'tel' ? await p.context().newCDPSession(p) : null, cap = () => p.evaluate(() => S.q.va), att = ms => p.waitForTimeout(ms);
  const doigt = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: X(x), y: Yy(y), id: 0 }] });
  if (cdp) {
    await doigt('touchStart', 0.5, 0.8); await doigt('touchMove', 0.62, 0.8); await att(60); const a = await cap(); await doigt('touchMove', 0.62, 0.7); await att(60); const c = await cap(); ok(Math.abs(a) < 0.2 && c < -0.9, `le doigt glissé donne le cap (droite ${a.toFixed(2)}, puis vers le haut ${c.toFixed(2)})`); await doigt('touchEnd'); await att(120); ok(await p.evaluate(() => S.t > 0 && S.q.bond <= 0), 'un glissement ne fait pas bondir'); await p.evaluate(() => { S.q.x = 60; S.q.y = 470; S.q.a = S.q.m = S.q.va = -1.2; }); const L = await p.evaluate(() => S.q.L); await doigt('touchStart', 0.4, 0.7); await doigt('touchEnd'); await att(120); ok(await p.evaluate(L => S.q.bond > 0 && S.q.L === L - 8, L), 'un toucher bref fait bondir, pour un anneau'); await cliche(p, 'bond');
  } else {
    await p.mouse.move(X(0.85), Yy(0.75)); await att(300); const a = await cap(); ok(await p.evaluate(() => S.t > 0) && Math.abs(a) < 1, 'le serpent suit la souris (' + a.toFixed(2) + ')'); await p.keyboard.down('ArrowUp'); await att(250); const c = await cap(); await p.keyboard.down('ArrowLeft'); await att(60); const d = await cap(); await p.keyboard.up('ArrowUp'); await p.keyboard.up('ArrowLeft'); ok(Math.abs(c + Math.PI / 2) < 0.1 && Math.abs(d + 3 * Math.PI / 4) < 0.1, 'flèches : haut, puis en biais'); await att(500); await p.evaluate(() => { S.q.etourdi = 0; S.q.L = 120; S.q.x = 165; S.q.y = 400; }); await p.keyboard.press('Space'); await att(80); ok(await p.evaluate(() => S.q.bond > 0), 'espace : il bondit');
  }
  /* fins */
  await p.evaluate(() => { S.reste = 0.05; }); await att(900); await cliche(p, 'manque'); await att(1500); const f = await p.evaluate(() => fins); ok(f.length === 1 && !f[0].reussi && f[0].score % 10 === 0 && /Temps écoulé/.test(f[0].detail), 'temps écoulé : onFin une fois, niveau manqué (' + JSON.stringify(f[0]) + ')');
  await monter(p, 1); await att(400); await pilote(p); await p.evaluate(() => { S.F = []; S.fait = 14; S.quota = false; S.suivant = 1; S.q.L = 260; S.F.push({ x: 165, y: 420, n: 0, c: 1, t: 1, num: 1 }); }); await p.waitForFunction(() => S.fini, null, { timeout: 40000 }).catch(() => {}); await att(1700); await cliche(p, 'reussi'); await att(1300); const g = await p.evaluate(() => { clearInterval(pil); return [fins, scores]; }); ok(g[0].length === 1 && g[0][0].reussi && g[0][0].score >= 1500 && g[0][0].score <= 4500 && g[1][g[1].length - 1] === g[0][0].score, 'coupe enlacée : réussi, score au moins à l\'échelle, onScore d\'accord (' + JSON.stringify(g[0][0]) + ')');
  await monter(p, 3); await att(500); await p.evaluate(() => { S.parti = true; }); const a = await p.evaluate(async () => { arr(); const t = S.t; await new Promise(r => setTimeout(r, 1800)); return [S.t === t, fins.length]; }); ok(a[0] && a[1] === 0, 'arrêt immédiat, sans onFin');
  console.log('serpent', QUI, n - ko + '/' + n, 'contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
