// Banc du labyrinthe de la salle d'arcade, dans Chromium : fiche de règles (chrono en pause), commandes (clavier, doigt ou souris),
// une salle jouée en entier par un automate, une salle manquée, l'arrêt en cours, le mouvement réduit, et une capture de chaque salle.
// Usage : node outils/arcade/labyrinthe-essai.js <dossier des captures> [tel|ordi] [gestes|salles|fins]   (tout si rien)     (le banc commun : outils/essai-arcade-jeu.js)
const path = require('path'), http = require('http'), fs = require('fs'), R = path.join(__dirname, '..', '..'), [, , OUT = require('os').tmpdir(), QUI = 'tel', PART = 'tout'] = process.argv, fait = x => PART === 'tout' || PART === x, { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
let n = 0, ko = 0; const ok = (c, m) => { n++; if (!c) { ko++; console.log('KO', QUI, m); } };
(async () => {
  await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch(), tel = QUI === 'tel', ctx = await b.newContext({ viewport: tel ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: tel, deviceScaleFactor: 2 }), p = await ctx.newPage();
  p.on('pageerror', e => ok(false, 'erreur : ' + e.message));
  await p.goto('http://127.0.0.1:' + srv.address().port + '/outils/arcade/demo.html?jeu=labyrinthe&muet=1'); await p.waitForFunction(() => window.pret, null, { timeout: 10000 });
  const cap = nom => p.screenshot({ path: path.join(OUT, 'laby-' + QUI + '-' + nom + '.png') });
  // Lance une salle ; window.L garde l'état, la mémoire, le résultat et l'arrêt.
  const lancer = (niveau, fiche, memoire) => p.evaluate(([niveau, fiche, memoire]) => { const z = document.querySelector('#ja-zone'), A = PharmacoArcadeNiveaux.labyrinthe; z.innerHTML = ''; const L = window.L = { fins: 0, R: null, memoire: memoire || {}, sc: [] }; L.avant = 0; L.vue = () => L.arret.vue(); L.arret = A.jouer(z, { niveau, fiche: fiche === 'salle' ? false : fiche || undefined, memoire: L.memoire, onScore: v => { L.sc.push(v); if (L.s && !L.s.fini) L.avant = v; }, onFin: R => { L.fins++; L.R = R; } }); L.s = A._etat; }, [niveau, fiche, memoire]);
  // Avance le jeu sans attendre : l'automate vise l'étiquette la plus proche, sans regarder les germes.
  const avancer = (sec, automate) => p.evaluate(([sec, automate]) => { const C = PharmacoArcadeNiveaux.labyrinthe._coeur, s = L.s; for (let t = 0; t < sec && !s.fini; t += 0.1) { if (automate) s.j.veut = C.cap(s); C.pas(s, 0.1); } }, [sec, automate]);
  const etat = () => p.evaluate(() => { const s = L.s; return { t: s.t, veut: s.j.veut, e: s.j.e, etiq: s.etiq, reste: s.reste, vies: s.vies, fini: s.fini, fins: L.fins, R: L.R, memoire: L.memoire, sc: L.sc, avant: L.avant, plus: L.vue().plus, etapes: s.etapes }; });
  const boite = async () => (await p.$('#ja-zone canvas')).boundingBox();

  let e, q;
  if (fait('gestes')) {
  // 1. La fiche : le chrono attend, un appui la referme.
  await lancer(0, true); await p.waitForTimeout(900); e = await etat();
  ok(e.t === 0, 'fiche affichée : le chrono reste à zéro'); await cap('fiche');
  q = await boite(); if (tel) await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); else await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2);
  await p.waitForTimeout(500); e = await etat(); ok(e.t > 0.2, 'fiche refermée : le chrono tourne');
  // 1 bis. Dans la salle (fiche: false, les règles sont montrées par la salle) : aucune fiche, le chrono attend le premier geste.
  await lancer(0, 'salle'); await p.waitForTimeout(700); e = await etat(); ok(e.t === 0, 'salle : le chrono attend le premier geste'); await cap('attente');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(400); e = await etat(); ok(e.t > 0.2 && e.veut === 1, 'salle : la première flèche lance le chrono et dirige le jeton');
  await lancer(0, 'salle'); q = await boite(); if (tel) await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); else await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2); await p.waitForTimeout(400); ok((await etat()).t > 0.2, 'salle : le premier appui lance le chrono');
  await lancer(0, true); await p.waitForTimeout(100); q = await boite(); if (tel) await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); else await p.mouse.click(q.x + q.width / 2, q.y + q.height / 2); await p.waitForTimeout(300);
  // 2. Les commandes.
  await p.keyboard.press('ArrowLeft'); e = await etat(); ok(e.veut === 3, 'flèche gauche'); await p.keyboard.press('z'); e = await etat(); ok(e.veut === 0, 'touche Z');
  const cx = q.x + q.width / 2, cy = q.y + q.height * 0.6;
  // Le doigt : évènements de pointeur tactile posés sur le canevas (un glissement, puis un second virage sans lever le doigt).
  const doigt = (t, x, y) => p.evaluate(([t, x, y]) => document.querySelector('#ja-zone canvas').dispatchEvent(new PointerEvent(t, { pointerId: 21, pointerType: 'touch', clientX: x, clientY: y, buttons: 1, pressure: 0.5, bubbles: true, cancelable: true })), [t, x, y]);
  if (tel) { await doigt('pointerdown', cx, cy); await doigt('pointermove', cx + 60, cy + 4); e = await etat(); ok(e.veut === 1, 'glissement du doigt vers la droite'); await doigt('pointermove', cx + 62, cy + 70); e = await etat(); ok(e.veut === 2, 'puis vers le bas, sans lever le doigt'); await doigt('pointerup', cx + 62, cy + 70);
    const pj = await p.evaluate(() => { const s = L.s, c = document.querySelector('#ja-zone canvas').getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height * 0.3]; }); await doigt('pointerdown', pj[0], pj[1]); await doigt('pointerup', pj[0], pj[1]); e = await etat(); ok(e.veut === 0, 'simple appui au-dessus du jeton : vers le haut'); }
  else { await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx + 60, cy + 4, { steps: 3 }); e = await etat(); ok(e.veut === 1, 'glissement de la souris vers la droite'); await p.mouse.up(); }
  // 3. La première salle jouée en entier, en temps réel, par l'automate.
  const pilote = await p.evaluateHandle(() => setInterval(() => { const C = PharmacoArcadeNiveaux.labyrinthe._coeur; if (!L.s.fini) L.s.j.veut = C.cap(L.s); }, 60));
  await p.waitForTimeout(4000); await cap('salle1');
  await p.waitForFunction(() => L.fins > 0, null, { timeout: 100000 }).catch(() => { }); await p.evaluate(h => clearInterval(h), pilote); e = await etat();
  ok(e.fins === 1, 'onFin appelé une fois'); const R1 = e.R || {};
  ok(R1.reussi === true && R1.score >= 1000 && R1.score <= 3000 && R1.score % 1 === 0, 'salle 1 réussie, score entre 1 000 et 3 000, entier : ' + JSON.stringify(R1));
  ok(e.plus === R1.score, 'la somme des « + » affichés est le score rendu : ' + e.plus + ' et ' + R1.score); ok(e.avant >= 0.7 * R1.score && e.avant < R1.score, 'la fin ne paie que le reste, 30 % au plus : ' + e.avant + ' avant'); ok(e.sc.length >= 23 + e.etapes, 'chaque étiquette et chaque étape fait monter le score du haut : ' + e.sc.length);
  ok(typeof R1.detail === 'string' && R1.detail.length > 10 && !/\u2014|\/ ?10/.test(R1.detail), 'détail sans tiret cadratin ni note sur 10');
  ok(R1.stats && ['etiquettes', 'germes', 'prises', 'serie', 'propres'].every(k => Number.isInteger(R1.stats[k]) && R1.stats[k] >= 0) && R1.stats.etiquettes === 23, 'statistiques entières, 23 étiquettes');
  ok(e.sc.length > 20 && e.sc.every((v, i) => v % 1 === 0 && (!i || v >= e.sc[i - 1])) && e.sc[e.sc.length - 1] === R1.score, 'onScore : points croissants, entiers, le dernier égal au score rendu (' + e.sc.length + ' annonces)');
  ok(e.memoire.vies >= 5, 'la mémoire garde les tenues : ' + JSON.stringify(e.memoire));
  await p.waitForTimeout(400); ok((await etat()).fins === 1, 'onFin pas rappelé');
  // 4. Une salle manquée : chrono écoulé sans bouger ; puis plus de tenue.
  await lancer(0, false); await avancer(200, false); await p.waitForTimeout(1900); e = await etat();
  ok(e.fins === 1 && e.R.reussi === false && e.R.score < 1000 && /chrono|tenue/.test(e.R.detail), 'sans bouger : salle manquée, score partiel ' + JSON.stringify(e.R));
  await lancer(2, false); await p.evaluate(() => { L.s.vies = 1; }); await avancer(150, false); await p.waitForTimeout(1900); e = await etat();
  ok(e.fins === 1 && e.R.reussi === false && /tenue/.test(e.R.detail) && e.vies === 0, 'dernière tenue perdue : la partie s\'arrête ' + JSON.stringify(e.R));
  // 5. L'arrêt en cours de salle : plus rien ne tourne, onFin n'est pas appelé, même à la fin du chrono.
  await lancer(1, false); await p.waitForTimeout(600); await p.evaluate(() => L.arret()); await avancer(200, false); const t1 = (await etat()).t; await p.waitForTimeout(1700); e = await etat();
  ok(e.fins === 0, 'arrêt : onFin non appelé'); ok(e.t === t1, 'arrêt : la boucle ne tourne plus');
  }
  if (fait('salles')) {
  // 6. Chaque salle, après quelques secondes de jeu de l'automate : une capture. Les deux étages : une capture par étage.
  for (const k of [1, 2, 3, 4, 5, 6, 7, 10, 13]) {
    await lancer(k, false, { vies: 6 }); await avancer(k === 5 ? 9 : 6, true); await p.waitForTimeout(700); e = await etat();
    ok(!e.fini && e.etiq > 5, 'salle ' + (k + 1) + ' : l\'automate ramasse (' + e.etiq + ')'); q = await boite(); ok(q.x >= -1 && q.x + q.width <= (tel ? 391 : 1281) && q.y + q.height <= (tel ? 845 : 801), 'salle ' + (k + 1) + ' : tient à l\'écran');
    await cap('salle' + (k + 1));
    if (k === 6) { for (let i = 0; i < 60 && (await etat()).e === 0; i++) await avancer(1, true); e = await etat(); await p.waitForTimeout(700); ok(e.e === 1, 'le monte-charge mène à l\'étage'); await cap('salle7-etage'); }
    if (k === 1) { for (let i = 0; i < 80 && !(await p.evaluate(() => L.s.badge)); i++) await avancer(1, true); ok(await p.evaluate(() => L.s.badge), 'le badge est trouvé, le sas s\'ouvre'); await p.waitForTimeout(500); await cap('salle2-sas-ouvert'); }
    await p.evaluate(() => L.arret());
  }
  }
  if (fait('fins')) {
  // 7. Une salle entière en accéléré à chaque niveau dessiné : l'automate (aveugle aux germes) finit ou échoue, sans erreur.
  for (let k = 0; k < 10; k++) { await lancer(k, false, { vies: 6 }); await avancer(400, true); await p.waitForTimeout(3300); e = await etat(); ok(e.fins === 1 && e.R.score % 1 === 0 && e.R.score <= 3000 * (1 + k / 2), 'salle ' + (k + 1) + ' menée au bout : ' + (e.R ? (e.R.reussi ? 'réussie ' : 'manquée ') + e.R.score : 'sans résultat')); }
  // 7 bis. Chaque sorte d'étape de la suite, montrée : flacons, germes à éliminer, ordre, disjoncteurs, colis.
  for (const [k, ph, nom] of [[0, 0, 'flacons'], [2, 0, 'elim'], [3, 0, 'ordre'], [7, 1, 'colis']]) { await lancer(k, false); await p.evaluate(ph => { const C = PharmacoArcadeNiveaux.labyrinthe._coeur, s = L.s; for (let t = 0; t < 900 && !s.fini && s.phase < ph; t += 0.1) { s.vies = 5; s.duree = s.t + 60; s.j.veut = C.cap(s); C.pas(s, 0.1); } }, ph); await avancer(1.2, true); await p.waitForTimeout(700); ok(await p.evaluate(ph => L.s.phase === ph, ph), 'la suite commence : ' + nom); await cap('suite-' + nom); await p.evaluate(() => L.arret()); }
  // 8. Mouvement réduit : la salle se joue sans erreur.
  await p.emulateMedia({ reducedMotion: 'reduce' }); await lancer(3, false); await avancer(8, true); await p.waitForTimeout(600); ok(!(await etat()).fini, 'mouvement réduit : la salle tourne'); await cap('reduit'); await p.evaluate(() => L.arret());
  }
  console.log('labyrinthe', QUI, n - ko + '/' + n + ' contrôles'); await b.close(); srv.close(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('KO', String(e).slice(0, 400)); process.exit(1); });
