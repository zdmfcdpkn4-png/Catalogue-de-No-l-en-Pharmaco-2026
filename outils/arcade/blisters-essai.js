// Banc du casse-blisters : cœur (rien de bloqué, tout se perce, score qui ne recule pas), commandes, règles, cadence, éclats, arrêt, captures en jeu.
// Usage : node outils/arcade/blisters-essai.js coeur            (sans navigateur)
//         node outils/arcade/blisters-essai.js <dossier> [tel|ordi] [images|parties|gestes] [niveaux des parties]   (tout si rien)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), [, , OUT = 'coeur', QUI = 'tel', PART = 'tout', NIVEAUX = '1,6,10'] = process.argv, fait = x => PART === 'tout' || PART === x;
const J = require(path.join(R, 'arcade', 'jeux', 'blisters.js'));
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) ko++; console.log(c ? 'ok' : 'KO', m); };
/* ----- le cœur, sans navigateur ----- */
// Cinq façons de jouer : suivre le comprimé, le rattraper toujours au même point (le cas qui boucle), au hasard, navette, ne rien faire.
const FACONS = { suit: (s, m) => { const b = s.billes.filter(b => b.vy > 0 || b.colle).sort((a, b) => b.y - a.y)[0]; if (Math.floor(s.t * 3) !== m.k) { m.k = Math.floor(s.t * 3); m.d = (s.h() - 0.5) * s.larg * 0.9; } if (b) s.cx = b.x + (m.d || 0); }, fige: s => { const b = s.billes.filter(b => b.vy > 0).sort((a, b) => b.y - a.y)[0]; if (b) s.cx = b.x; }, hasard: (s, m) => { if (s.t > (m.t || 0)) { m.t = s.t + 0.2; s.cx = s.h() * J.LX; } }, navette: s => { s.cx = 160 + 130 * Math.sin(s.t * 2.5); }, rien: () => {} };
function coeur() {
  for (let k = 0; k < 24; k++) {
    let sorties = 0, sansFin = 0, recule = 0, tourne = 0, arret = 0, t = 0, plat = 0, bouffees = 0; const p = J.plan(k), S = J.creer(p, 1);
    const total = S.plaq.reduce((a, q) => a + (q.piege ? 0 : q.n), 0);
    for (const f in FACONS) for (let i = 1; i <= 5; i++) {
      const s = J.creer(J.plan(k), i * 131 + k), m = {}, der = new Map(); let av = 0;
      while (!s.fini && s.t < 200) {
        FACONS[f](s, m); J.unPas(s); for (const e of s.evts) if (e.k === 'souffle') bouffees++; s.evts.length = 0;
        for (const b of s.billes) {
          if (!isFinite(b.x + b.y + b.vx + b.vy) || b.x < J.RB - 0.01 || b.x > J.LX - J.RB + 0.01 || b.y < J.YT) sorties++;
          if (b.colle) continue; tourne = Math.max(tourne, b.calme); const d = der.get(b); if (!d || Math.hypot(b.x - d[0], b.y - d[1]) > 26) der.set(b, [b.x, b.y, s.t]); else arret = Math.max(arret, s.t - d[2]);
          b.pl = Math.abs(b.vy) < 0.12 * b.v ? (b.pl || 0) + 1 / 240 : 0; plat = Math.max(plat, b.pl);
        }
        const v = J.score(s); if (v < av || v % 1) recule++; av = v;
      }
      sansFin += !s.fini; t += s.t;
    }
    // Table nette : avec du temps et des comprimés à volonté, un joueur qui suit vise tout, jusqu'à la dernière alvéole.
    let net = '', pire = 0; if (p.genre === 'percer') { for (let i = 1; i <= 4; i++) { const q = Object.assign(J.plan(k), { but: total, temps: 900, vies: 99, fournees: 1 }), s = J.creer(q, i * 77), m = {}; while (!s.fini && !s.reussi) { FACONS.suit(s, m); J.unPas(s); s.evts.length = 0; } pire = Math.max(pire, s.t); if (!s.reussi) pire = 999; } net = `, table nette en ${pire.toFixed(0)} s au pire`; }
    ok(!sorties && !sansFin && !recule && tourne < 7 && arret < 2 && plat < 1 && pire < 400 && (p.genre !== 'percer' || p.but < total * (p.fournees || 1) - 8 * ((p.fournees || 1) - 1)), `niveau ${k + 1} (${p.titre}) : ${(t / 60).toFixed(0)} min de jeu, plus long vol sans rien toucher d'utile ${tourne.toFixed(1)} s, sur place ${arret.toFixed(1)} s, à plat ${plat.toFixed(1)} s, sorties ${sorties}, sans fin ${sansFin}, score reculé ${recule}, bouffées ${(60 * bouffees / t).toFixed(1)} par minute${net}`);
  }
}
if (OUT === 'coeur') { coeur(); console.log('blisters cœur', n - ko + '/' + n, 'contrôles'); process.exit(ko ? 1 : 0); }
/* ----- la page ----- */
const { chromium } = require('playwright');
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp' }[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), URL_ = 'http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=blisters&muet=1';
  const ouvrir = async calme => { const c = await b.newContext({ viewport: QUI === 'tel' ? { width: 390, height: 740 } : { width: 1280, height: 800 }, hasTouch: QUI === 'tel', isMobile: QUI === 'tel', deviceScaleFactor: 2, reducedMotion: calme ? 'reduce' : 'no-preference' }), p = await c.newPage(); p.on('pageerror', e => ok(false, 'erreur : ' + e.message)); await p.goto(URL_); await p.waitForFunction(() => window.pret); return p; };
  const monter = (p, k, fiche, memoire) => p.evaluate(([k, fiche, memoire]) => { window.fins = []; window.scores = []; window.arr = null; window.avant = 0; window.mem = memoire || {}; window.arr = PharmacoArcadeNiveaux.blisters.jouer(document.querySelector('#ja-zone'), { niveau: k, fiche, memoire: window.mem, onScore: v => { scores.push(v); if (!window.arr || !arr.partie || !arr.partie.reussi) window.avant = v; }, onFin: r => fins.push(r) }); window.S = arr.partie; }, [k, fiche, memoire]);
  const pilote = p => p.evaluate(() => { clearInterval(window.pil); window.pil = setInterval(() => { const c = S.billes.find(b => b.colle); if (c && c.tc > 0.6) PharmacoArcadeNiveaux.blisters._coeur.lancer(S); const b = S.billes.filter(b => b.vy > 0).sort((a, b) => b.y - a.y)[0]; if (b) S.cx = b.x + (Math.random() - 0.5) * 44; }, 25); });
  const cliche = (p, nom) => p.screenshot({ path: path.join(OUT, `blisters-${QUI}-${nom}.png`) });
  const prendre = async (ks, calme) => { const p = await ouvrir(calme); let max = 0; for (const k of ks) { await monter(p, k, false); await pilote(p); const t0 = await p.evaluate(() => arr.eclats); await p.waitForTimeout(6000); await cliche(p, (calme ? 'calme-' : 'jeu-') + (k + 1)); max = Math.max(max, await p.evaluate(() => arr.eclats) - t0); await p.evaluate(() => { clearInterval(pil); arr(); }); } await p.close(); return max; };
  const cadence = async () => { const p = await ouvrir(); await p.evaluate(() => { const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = g => { const c = document.querySelector('.pj-cv'); setTimeout(() => raf(g), c && c.width > 600 ? 61 : 7); return 0; }; }); await monter(p, 2, false); await p.waitForTimeout(700); await p.evaluate(() => PharmacoArcadeNiveaux.blisters._coeur.lancer(S)); const v = await p.evaluate(async () => { const t = S.t, h = performance.now(); await new Promise(r => setTimeout(r, 1500)); const v = (S.t - t) / (performance.now() - h) * 1000; await new Promise(r => setTimeout(r, 4500)); return [v, arr.allege.cran, document.querySelector('.pj-cv').width / 360]; }); await p.close(); return v; };
  if (fait('images')) { const [e1, e2, e3, calme, lent] = await Promise.all([prendre([0, 3, 6, 9]), prendre([1, 4, 7]), prendre([2, 5, 8]), prendre([5, 8], true), cadence()]);
  ok(Math.max(e1, e2, e3) <= 18, 'trois éclats par seconde au plus (' + [e1, e2, e3] + ' en six secondes)'); ok(calme === 0, 'mouvement réduit : aucun éclat');
  ok(lent[0] > 0.93 && lent[1] >= 1 && lent[2] <= 1.61, `appareil lent : jeu à ${Math.round(100 * lent[0])} % de sa vitesse, image allégée (cran ${lent[1]}, définition ${lent[2].toFixed(1)})`);
  }
  if (fait('gestes')) {
  /* règles et commandes */
  const p = await ouvrir(); await monter(p, 0, true); await p.waitForTimeout(900); await cliche(p, 'fiche'); ok(await p.evaluate(() => S.t === 0), 'règles affichées : la partie attend'); ok(await p.evaluate(() => performance.getEntriesByType('resource').some(e => /menu-pharmacogames\.webp/.test(e.name) && e.decodedBodySize > 0)), 'le logo de la pharmacotechnie est chargé');
  const q = await p.evaluate(() => { const r = document.querySelector('.pj-cv').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), X = u => q[0] + q[2] * u, Yy = u => q[1] + q[3] * u, cdp = QUI === 'tel' ? await p.context().newCDPSession(p) : null;
  const doigt = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: X(x), y: Yy(y), id: 0 }] }), taper = async () => { if (cdp) { await doigt('touchStart', 0.5, 0.7); await doigt('touchEnd'); } else await p.mouse.click(X(0.5), Yy(0.7)); };
  await taper(); await p.waitForTimeout(500); await cliche(p, 'conseil'); ok(await p.evaluate(() => S.billes[0].tc > 0.2 && S.billes[0].colle), 'un appui ferme les règles, le comprimé attend sur le plateau'); await p.waitForTimeout(4300); ok(await p.evaluate(() => S.billes[0].colle && S.reste === S.p.temps), 'sans geste, ni chrono ni lancer d\'office');
  if (cdp) { const x0 = await p.evaluate(() => S.x); await doigt('touchStart', 0.3, 0.8); await doigt('touchMove', 0.45, 0.8); await doigt('touchMove', 0.5, 0.8); await p.waitForTimeout(250); const x1 = await p.evaluate(() => [S.x, S.billes[0].colle]); ok(x1[0] - x0 > 50 && x1[1], `le doigt glisse le plateau sans le recouvrir (${Math.round(x1[0] - x0)} px)`); await doigt('touchEnd'); await p.waitForTimeout(80); ok(await p.evaluate(() => !S.billes[0].colle), 'doigt levé : le comprimé part'); }
  else { await p.mouse.move(X(0.25), Yy(0.9)); await p.waitForTimeout(300); const x1 = await p.evaluate(() => S.x); ok(Math.abs(x1 - 75) < 14, 'le plateau suit la souris (' + Math.round(x1) + ')'); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(300); await p.keyboard.up('ArrowRight'); const x2 = await p.evaluate(() => S.x); ok(x2 > x1 + 40, 'la flèche droite le pousse (' + Math.round(x2 - x1) + ' px en 0,3 s)'); await p.keyboard.press('Space'); await p.waitForTimeout(80); ok(await p.evaluate(() => !S.billes[0].colle), 'espace : le comprimé part'); }
  /* fins */
  await p.evaluate(() => { S.reste = 0.05; }); await p.waitForTimeout(700); await cliche(p, 'manque'); await p.waitForTimeout(1400); const f = await p.evaluate(() => fins); ok(f.length === 1 && !f[0].reussi && f[0].score % 1 === 0 && /Temps écoulé/.test(f[0].detail), 'temps écoulé : onFin une fois, niveau manqué (' + JSON.stringify(f[0]) + ')');
  await monter(p, 1, false, { reserve: 2 }); ok(await p.evaluate(() => S.vies === S.p.vies), 'même nombre de comprimés pour tous au début du niveau'); await p.waitForTimeout(500); await p.evaluate(() => { PharmacoArcadeNiveaux.blisters._coeur.lancer(S); S.fait = S.p.but; S.renvois = 20; }); await p.waitForTimeout(3400); await cliche(p, 'reussi'); await p.waitForTimeout(1500); const g = await p.evaluate(() => [fins, scores]); ok(g[0].length === 1 && g[0][0].reussi && g[0][0].score >= 1500 && g[1][g[1].length - 1] === g[0][0].score, 'objectif atteint : réussi, score au moins à l\'échelle, onScore d\'accord (' + g[0][0].score + ')');
  await monter(p, 3, false); await p.waitForTimeout(400); const a = await p.evaluate(async () => { arr(); const t = S.t; await new Promise(r => setTimeout(r, 1800)); return [S.t === t, fins.length]; }); ok(a[0] && a[1] === 0, 'arrêt immédiat, sans onFin');
  }
  /* parties entières jouées en direct : le score du haut est la somme des « + » affichés, l'objectif vaut au moins 1 000, et les primes sont nommées */
  if (fait('parties')) { const jouee = async k => { const p = await ouvrir(); await monter(p, k, false); await p.waitForTimeout(300); await pilote(p); await p.waitForFunction(() => S.fini, null, { timeout: 160000 }); await p.waitForTimeout(2000); await cliche(p, 'fin-' + (k + 1)); await p.waitForFunction(() => fins.length > 0, null, { timeout: 9000 });
    const r = await p.evaluate(() => { clearInterval(pil); return { f: fins[0], n: fins.length, scores, avant, plus: arr.vue().plus, primes: S.primes, t: S.t }; }), c = 1 + k / 2, f = r.f, nom = 'niveau ' + (k + 1) + ' : ';
    ok(r.n === 1 && f.score % 1 === 0 && f.score <= 3000 * c, nom + Math.round(r.t) + ' s, onFin une fois, entier, sous le plafond (' + JSON.stringify(f) + ')'); ok(r.scores.every((v, i) => !i || v >= r.scores[i - 1]) && r.scores[r.scores.length - 1] === f.score, nom + 'le score du haut monte (' + r.scores.length + ' fois) et finit sur le score rendu'); ok(r.plus === f.score, nom + 'la somme des « + » affichés est le score rendu (' + r.plus + ' et ' + f.score + ')'); ok(f.reussi ? f.score >= 1000 * c && f.score - r.avant <= 0.4 * f.score : f.score === r.avant, nom + 'réussi : au moins 1 000, dont quatre dixièmes au plus une fois l\'objectif atteint, prolongation comprise ; manqué : il garde ce qu\'il a gagné (' + Math.round(r.avant / c) + ' avant l\'objectif, ramené au niveau 1)'); ok(!/sur 10\b|\u2014/.test(f.detail), nom + 'détail sans note ni tiret cadratin'); if (f.reussi) ok(r.primes.length > 1, nom + 'primes de fin ' + JSON.stringify(r.primes)); await p.close(); return f.reussi; };
    const E = await Promise.all(NIVEAUX.split(',').map(x => jouee(x - 1))); ok(E.filter(Boolean).length >= E.length / 2, 'le joueur automatique réussit au moins un niveau sur deux'); }
  console.log('blisters', QUI, n - ko + '/' + n, 'contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
