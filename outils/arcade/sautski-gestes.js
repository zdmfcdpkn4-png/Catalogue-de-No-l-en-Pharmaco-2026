// Les gestes du saut à ski sur le vrai jeu, dans Chromium, par de vrais évènements de doigt : impulsion à 0, 40 et 80 ms de retard, inclinaison, styles, pose sûre,
// télémark, pose au ras de la neige tenue ou lâchée ; et la cadence de chaque moment, processeur bridé (NIV=1,8, BRIDE=4 ; AUTRE=ancien.js pour une autre version ; PROFIL=elan pour les fonctions coûteuses). Mesure de cette machine, pas d'un téléphone.
// Usage : node outils/arcade/sautski-gestes.js [gestes|cadence] [dossier de captures]
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), QUOI = process.argv[2] || 'gestes', OUT = process.argv[3], { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' }, FORMATS = { tel: [390, 844], petit: [375, 667], ipad: [820, 1180], ordi: [1280, 800] };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(process.env.AUTRE && /jeux.sautski\.js$/.test(f) ? process.env.AUTRE : f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) ko++; console.log(c ? 'ok' : 'KO', m); };
// Un saut joué au doigt. o : retard (s) de l'impulsion, pose (s) par rapport au milieu du vert, tenir ou non après un contact au ras, style visé.
const saut = async o => {
  const J = PharmacoArcadeNiveaux.sautski, K = J._coeur, z = document.querySelector('#ja-zone'); z.innerHTML = ''; let s; const evts = [], arr = J.jouer(z, { niveau: o.niveau, fiche: false, memoire: { sautLeger: o.leger || 0 }, espion: e => { s = e; }, onScore() {}, onFin() {} }); window.SK = s;
  const cv = z.querySelector('canvas'); let bas = false, x = 180, y = 560; const ev = (t, X, Y) => { x = X; y = Y; const q = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent(t, { pointerId: 7, pointerType: 'touch', button: 0, buttons: 1, clientX: q.left + X / 360 * q.width, clientY: q.top + Y / 640 * q.height, bubbles: true, cancelable: true })); }, poser = (X, Y) => { bas = true; ev('pointerdown', X, Y); }, lever = () => { bas = false; ev('pointerup', x, y); };
  const r = {}; let choisi = 0, monte = 0;
  await new Promise(fin => { const tic = () => { const a = K.attendu(s), v = s.vol;
    if (s.phase === 'jury' || s.i > 0) return fin(); requestAnimationFrame(tic);
    if (a.t === 'choix' && s.tp > 0.3 && !choisi) { choisi = 1; ev('pointerdown', 180, 520); ev('pointerup', 180, 520); }
    else if (a.t === 'vent' && s.tp > 0.6 && !bas) poser(o.x || 180, 560);
    else if (a.t === 'leve' && bas && a.dans <= -(o.retard || 0) + 0.008) lever();
    else if (a.t === 'glisse') { if (!bas && v.t > 0.3) poser(o.x || 180, 560); if (bas && o.style && v.t > 0.7 && !monte) { monte = 1; const y0 = y; for (let i = 1; i <= 6; i++) ev('pointermove', x, y0 - i * 7 * o.style); r.style = v.style; } if (bas && !o.lent) { const u = Math.max(-1, Math.min(1, (v.cx - (v.b === undefined ? v.a : v.b)) / (K.REG.bras || 0.4))); ev('pointermove', (o.x || 180) + u * 62, y); } if (o.lent && bas) ev('pointermove', x, y - 0.35); r.aMax = Math.max(r.aMax || 0, Math.abs(v.a)); r.styleFin = v.style; if (o.penche && v.t > 1.2 && v.t < 1.5) { ev('pointermove', (o.x || 180) + o.penche, y); r.pp = v.pp; } }
    else if (a.t === 'touche' && bas && a.dans <= 0.008 - (o.pose || 0)) lever();
    else if (a.t === 'tient' && o.tenir) { if (!bas) poser(180, 560); ev('pointermove', 180 + Math.max(-1, Math.min(1, -v.lim.b / K.REG.bras)) * 62, 560); }
  }; tic(); });
  const D = s.dernier; Object.assign(r, { imp: s.vol.imp, eImp: s.vol.eImp, r: D.r, ras: D.ras, sauve: D.sauve, pts: D.pts, brut: D.brut, d: D.d }); arr(); return r;
};
(async () => {
  await new Promise(r => srv.listen(0, r)); const b = await chromium.launch(), url = 'http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=sautski&muet=1';
  const page = async (f, o) => { const p = await b.newPage(Object.assign({ viewport: { width: FORMATS[f][0], height: FORMATS[f][1] }, hasTouch: f !== 'ordi', isMobile: f !== 'ordi' }, o)); p.on('pageerror', e => ok(false, 'erreur : ' + e.message)); await p.goto(url); await p.waitForFunction(() => window.pret); return p; };
  if (QUOI === 'gestes') {
    const essai = async (nom, o, f, juge) => { const p = await page(f || 'tel'), q = await p.evaluate(saut, Object.assign({ niveau: 0 }, o)); ok(juge(q), (f || 'tel') + ', ' + nom + ' : ' + [q.r, q.d + ' m', 'impulsion ' + (+q.imp).toFixed(2), q.ras ? 'prime ' + q.ras : '', '+' + q.pts].filter(Boolean).join(', ')); await p.close(); return q; };
    const vert = q => q.imp >= 0.999 && q.r === 'telemark' && !q.ras, L = await Promise.all([
      essai('geste à l\'heure', {}, 'tel', vert), essai('40 ms de retard', { retard: 0.04, pose: 0.04 }, 'petit', vert), essai('80 ms de retard, niveau 6', { retard: 0.08, pose: 0.08, niveau: 5 }, 'ipad', vert),
      essai('80 ms de retard', { retard: 0.08, pose: 0.08 }, 'ordi', vert), essai('pose sûre, à deux pieds', { pose: -0.6 }, 'tel', q => q.r === 'deuxpieds')]);
    const M = await Promise.all([
      essai('au ras de la neige, tenu', { pose: 0.3, tenir: true, niveau: 1 }, 'tel', q => q.r === 'telemark' && q.sauve && q.ras > 0), essai('au ras de la neige, lâché', { pose: 0.33, niveau: 1 }, 'tel', q => q.r === 'chute' && q.pts > 0),
      essai('un glissement vers le haut : V large', { style: 1, niveau: 1 }, 'tel', q => q.style === 1), essai('une lente dérive ne change pas de style', { lent: true, niveau: 1 }, 'tel', q => q.styleFin === 0),
      essai('pouce posé au bord : le corps se penche jusqu\'au bout', { x: 26, penche: -18, niveau: 0 }, 'petit', q => q.pp < -0.5)]);
    ok(L[4].d < L[0].d && L[4].brut < L[0].brut, 'poser tôt, c\'est poser plus court (' + L[4].d + ' m contre ' + L[0].d + ') et moins payé (' + L[4].brut + ' contre ' + L[0].brut + ')'); void M;
    console.log('sautski gestes', n - ko + '/' + n);
  } else for (const k of (process.env.NIV || '1,8').split(',').map(x => x - 1)) { const br = +(process.env.BRIDE || 4), p = await page('tel', { deviceScaleFactor: 2 }), c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: br }); if (process.env.PROFIL) await c.send('Profiler.enable');
    await p.evaluate(([src, k, leger]) => { window.C = {}; let a = performance.now(); const f = () => { const t = performance.now(), h = window.SK && SK.phase; if (h) (C[h] ??= []).push(t - a); a = t; requestAnimationFrame(f); }; f(); window.fini = (0, eval)('(' + src + ')')({ niveau: k, style: 1, leger }).then(() => { window.bon = 1; }); }, [saut.toString(), k, +(process.env.LEGER || 0)]);
    if (process.env.PROFIL) { await p.waitForFunction(h => window.SK && SK.phase === h, process.env.PROFIL, { timeout: 40000 }); await c.send('Profiler.start'); await p.waitForTimeout(2500); const { profile } = await c.send('Profiler.stop'), T = {}, N = {}; profile.nodes.forEach(q => { N[q.id] = q; }); profile.samples.forEach((id, i) => { const q = N[id].callFrame, m = (q.functionName || '(anonyme)') + ':' + (q.lineNumber + 1); T[m] = (T[m] || 0) + profile.timeDeltas[i]; }); const tot = Object.values(T).reduce((x, y) => x + y, 0); console.log(Object.entries(T).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([q, t]) => '   ' + (100 * t / tot).toFixed(1) + ' % ' + q).join('\n')); }
    await p.waitForFunction(() => window.bon, null, { timeout: 70000 });
    const T = await p.evaluate(() => Object.entries(C).filter(x => x[1].length > 9).map(([h, L]) => { const x = L.slice(3), m = x.reduce((a, b) => a + b, 0) / x.length; x.sort((a, b) => a - b); return h + ' ' + Math.round(1000 / m) + ' (95 % sous ' + Math.round(x[Math.floor(x.length * 0.95)]) + ' ms)'; })); console.log('niveau', k + 1, 'bridé x' + br + ', images par seconde :', T.join(', ')); await p.close(); }
  await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 500)); process.exit(1); });
