// Banc du flipper d'arcade : physique (aucune bille hors du plateau, aucune bille figée, dix tables), commandes, règles, arrêt, captures en jeu.
// Usage : node outils/arcade/flipper-essai.js <dossier des captures> [tel|ordi]
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), [, , OUT = require('os').tmpdir(), QUI = 'tel'] = process.argv, { chromium } = require('playwright');
const J = require(path.join(R, 'arcade', 'jeux', 'flipper.js'));
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) ko++; console.log(c ? 'ok' : 'KO', m); };
/* ----- le cœur, sans navigateur : chaque table, batteurs battus au hasard ----- */
// Cinq façons de jouer : au hasard, en tapotant sans cesse, sans rien toucher, un ou deux batteurs tenus levés. Sans progrès : la bille reste
// dans un disque de 30 px. Dix tables, puis les neuf tournées.
const FACONS = { hasard: s => { if (Math.floor(s.t * 240) % 24 === 0) { s.g = s.h() < 0.45; s.d = s.h() < 0.45; } }, tapote: s => { s.g = s.d = Math.floor(s.t * 5) % 2 === 0; }, rien: s => { s.g = s.d = false; }, gauche: s => { s.g = true; s.d = false; }, leves: s => { s.g = s.d = true; } };
for (let k = 0; k < 19; k++) {
  let sorties = 0, figees = 0, traverse = 0, pousses = 0, t = 0, decroit = 0; const pire = {};
  for (const f in FACONS) { pire[f] = 0; for (let i = 1; i <= (k < 10 ? 9 : 4); i++) {
    const s = J.creer(J.plan(k), i * 131 + k), der = new Map(); let av = 0;
    while (!s.fini && s.t < 260) {
      if (s.billes.length === 1 && s.billes[0].pret && f !== 'rien') { s.g = s.arme && s.charge < i / 10; s.d = false; } else FACONS[f](s);
      J.unPas(s); s.evts.length = 0;
      for (const b of s.billes) {
        if (!isFinite(b.x + b.y)) sorties++; if (!b.lane && !b.rampe && b.y < 470 && b.y > 115 - s.M.E && (b.x < 10 || b.x > 328)) sorties++; if (!b.lane && b.y > 115 - s.M.E && b.x > 330) traverse++;
        const d = der.get(b); if (b.pret || b.bloquee || b.puits || !d || Math.hypot(b.x - d[0], b.y - d[1]) > 30) der.set(b, [b.x, b.y, s.t]); else pire[f] = Math.max(pire[f], s.t - d[2]);
      }
      const v = J.score(s); if (v < av || v % 10) decroit++; av = v;
    }
    figees += !s.fini; sorties += s.echappees; pousses += s.debloques; t += s.joue;
  } }
  const max = Math.max(...Object.values(pire));
  ok(!sorties && !traverse && !figees && !decroit && max <= 2.05, `${k < 10 ? 'table' : 'tournée, niveau'} ${k + 1} : ${(t / 60).toFixed(0)} min, plus long arrêt ${max.toFixed(1)} s (${Object.entries(pire).map(x => x[0] + ' ' + x[1].toFixed(1)).join(', ')}), sorties ${sorties}, parois traversées ${traverse}, parties sans fin ${figees}, déblocages ${(60 * pousses / t).toFixed(2)} par minute`);
}
/* ----- étages, rampes et portes ----- */
{
  const longues = [2, 4, 6, 8, 9].map(k => J.creer(J.plan(k), 5));
  ok(longues.every(s => s.M.E === J.ETAGE && s.bat.length === 4 && s.M.rampes.length >= 2 && s.bat.filter(q => q.d).length === 2), 'cinq tables à deux étages : quatre batteurs, deux ou trois rampes (' + longues.map(s => s.M.rampes.length).join(', ') + ')');
  const seule = (k, b, t) => { const s = J.creer(J.plan(k), 9); s.servir = 0; s.billes = [Object.assign({ z: 0, immunT: 0 }, b)]; const vus = []; while (s.t < t && s.billes[0]) { J.unPas(s); vus.push(...s.evts.map(e => e.k)); s.evts.length = 0; } return [s, vus]; };
  // chaque rampe, prise à son entrée d'une bonne frappe, est franchie
  let franchies = 0, nb = 0; for (const k of [2, 4, 6, 8, 9]) J.creer(J.plan(k), 5).M.rampes.forEach(r => { nb++; franchies += seule(k, { x: r.entree[0], y: r.entree[1] - 2, vx: 0, vy: -640 }, 3)[1].includes('rampe'); }); ok(franchies === nb, `rampes franchies à 640 : ${franchies}/${nb}`);
  const [h] = seule(2, { x: 84, y: 254, vx: 0, vy: -640 }, 1.6); ok(h.billes[0].y < 30, 'la rampe du sas dépose la bille à l\'étage');
  // frappe franche, niveaux 1 et 3 : un simple rebond ne colle pas l'étiquette, une bille bien frappée la colle, un batteur martelé non
  const colle = (franche) => { const s = J.creer(J.plan(0), 9); s.servir = 0; s.billes = [{ x: 40, y: 157, vx: -400, vy: 0, z: 0, immunT: 0, franche }]; const v = []; while (s.t < 0.15) { J.unPas(s); v.push(...s.evts.map(e => e.k)); s.evts.length = 0; } return v.includes('etiq') ? 1 : v.includes('mou') ? 0 : -1; };
  const frappe = appuis => { const s = J.creer(J.plan(0), 9); s.servir = 0; for (let i = 0; i < appuis; i++) { s.billes = [{ x: 169, y: 200, vx: 0, vy: 0, z: 0, immunT: 0 }]; const t = s.t; while (s.t < t + 0.3) { s.g = s.t < t + 0.15; J.unPas(s); } } s.g = false; const b = { x: 135, y: 470, vx: 0, vy: 100, z: 0, immunT: 0 }; s.billes = [b]; const t = s.t; while (s.t < t + 0.25) { s.g = s.t > t + 0.05; J.unPas(s); } return !!b.franche; };
  ok(colle(false) === 0 && colle(true) === 1 && frappe(0) && frappe(2) && !frappe(4), 'niveau 1 : simple rebond refusé, bille frappée acceptée, batteur martelé refusé');
  const carton = franche => { const s = J.creer(J.plan(1), 9); s.servir = 0; s.billes = [{ x: 45, y: 168, vx: -400, vy: 0, z: 0, immunT: 0, franche }]; while (s.t < 0.15) J.unPas(s); return s.rangs[0].filter(v => !v).length; };
  ok(carton(false) === 0 && carton(true) === 1, 'niveau 2 : le carton tient sous un simple rebond, tombe sous une bille frappée');
  // un battant s'ouvre dans les deux sens et laisse passer ; une bascule change de côté après chaque bille
  for (const [vy, y, nom] of [[-420, 300, 'montante'], [260, 225, 'descendante']]) { const [s, v] = seule(0, { x: 28, y, vx: 0, vy }, 0.3); ok(v.includes('porte') && (vy < 0 ? s.billes[0].y < 262 : s.billes[0].y > 262), 'porte battante, bille ' + nom + ' : elle s\'ouvre et laisse passer'); }
  const cotes = [], s = J.creer(J.plan(2), 3); for (let i = 0; i < 4; i++) { s.servir = 0; s.filetT = 0; s.billes = [{ x: 169, y: 80, vx: 0, vy: 0, z: 0, immunT: 0 }]; const t = s.t; while (s.t < t + 0.8) J.unPas(s); cotes.push(Math.sign(s.billes[0].x - 169)); } ok(cotes.join() === '1,-1,1,-1', 'la bascule envoie la bille à droite, à gauche, à droite, à gauche');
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
  /* lumières : bouchon touché, multibille, mission remplie ; le logo est chargé ; en mouvement réduit, la table ne tremble ni ne bat */
  const lum = async (k, f, nom) => { const p = await ouvrir(); await monter(p, k, false); await p.waitForTimeout(900); await p.evaluate(f); await p.waitForTimeout(260); await p.screenshot({ path: path.join(OUT, `flipper-lumiere-${QUI}-${nom}.png`) }); const logo = await p.evaluate(() => performance.getEntriesByType('resource').some(e => /menu-pharmacogames\.webp/.test(e.name) && e.decodedBodySize > 0)); await p.close(); return logo; };
  const pose = "S.billes=[{x:169,y:190,vx:20,vy:300,z:0,immunT:0}];S.servir=0;";
  const L3 = await Promise.all([lum(0, pose, 'bouchon'), lum(3, "S.multi=true;S.billes=[{x:120,y:330,vx:200,vy:-500,z:0,immunT:0},{x:230,y:300,vx:-300,vy:-300,z:0,immunT:0}];S.servir=0;S.evts.push({k:'multi',x:169,y:146})", 'multibille'), lum(1, "S.reussi=true;S.faits=[2];S.billes=[{x:100,y:330,vx:200,vy:-500,z:0,immunT:0}];S.servir=0;S.evts.push({k:'reussi',x:169,y:300})", 'mission')]);
  ok(L3.every(Boolean), 'le logo de la pharmacotechnie est chargé');
  /* cadence : appareil lent (70 ms par image tant que le canevas est grand), puis téléphone bridé à 30 images par seconde quoi qu'on dessine */
  const rythme = async f => { const p = await ouvrir(); await p.evaluate(f => { const raf = window.requestAnimationFrame.bind(window), ms = new Function('w', 'return ' + f); window.requestAnimationFrame = g => { const c = document.querySelector('.pj-cv'); setTimeout(() => raf(g), Math.max(0, ms(c ? c.width : 0) - 9)); return 0; }; }, f); await monter(p, 2, false); await p.waitForTimeout(600); const v = await p.evaluate(async () => { const t = S.t, h = performance.now(); await new Promise(r => setTimeout(r, 1500)); const v = (S.t - t) / (performance.now() - h) * 1000; await new Promise(r => setTimeout(r, 6500)); const c = document.querySelector('.pj-cv'); return [v, arr.allege.cran, arr.allege.fige, c.width / 360]; }); await p.close(); return v; };
  const [len, bri] = await Promise.all([rythme('w > 600 ? 70 : 16'), rythme('33')]);
  ok(len[0] > 0.93 && len[1] === 1 && len[3] <= 1.51, `appareil lent : jeu à ${Math.round(100 * len[0])} % de sa vitesse, image allégée d'un cran (définition ${len[3].toFixed(1)})`);
  ok(bri[0] > 0.93 && bri[1] === 0 && bri[2] === true && bri[3] > 1.9, `téléphone bridé à 30 images par seconde : l'allègement ne sert à rien, il est rendu (cran ${bri[1]}, définition ${bri[3].toFixed(1)})`);
  /* table longue : la caméra monte avec la bille et redescend ; une bille hors de l'image a son repère */
  { const p = await ouvrir(); await monter(p, 6, false); const tenir = b => p.evaluate(b => { clearInterval(window.pil); window.pil = setInterval(() => { S.servir = 0; S.billes = b.map(v => ({ x: v[0], y: v[1], vx: 0, vy: 0, z: 0, immunT: 9 })); }, 8); }, b), vue = () => p.evaluate(() => arr.vue().slice(0, 2));
    await tenir([[150, -40]]); await p.waitForTimeout(1500); const h = await vue(); await p.screenshot({ path: path.join(OUT, `flipper-etage-${QUI}.png`) }); await tenir([[150, -40], [120, 400]]); await p.waitForTimeout(1500); const b2 = await vue(); await p.screenshot({ path: path.join(OUT, `flipper-repere-${QUI}.png`) });
    ok(h[1] > 200 && h[0] < -0.9 * h[1] && b2[0] > -5, `caméra : ${Math.round(h[0])} à l'étage, ${Math.round(b2[0])} quand une bille est en bas`); await p.close(); }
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
