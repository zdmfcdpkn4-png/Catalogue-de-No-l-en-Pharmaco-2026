// Aperçu de l'échappée du préparatoire (le vélo) hors du site : étapes automatiques dans Chromium (souris, clavier, doigt), avec captures.
// Usage : node outils/essai-velo.js <dossier de captures>
const { chromium } = require('playwright');
const fs = require('fs');
const repo = require('path').join(__dirname, '..'), dir = require('path').resolve(process.argv[2] || '.');
fs.mkdirSync(dir, { recursive: true });
const ff = (fs.readFileSync(repo + '/index.html', 'utf8').match(/@font-face\{[^}]*\}/g) || []).join('').replace(/url\(fonts\//g, 'url(file://' + repo + '/fonts/');
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${ff}body{margin:0;padding:12px;background:#EC7739;font-family:"Bricolage Grotesque",sans-serif}#z{width:366px}.pj-cv{display:block;border:3px solid #26076D;border-radius:14px;touch-action:none}</style><div id="z"></div><script src="file://${repo}/jeux.js"></script>`;
(async () => {
  fs.writeFileSync(dir + '/velo.html', html);
  const b = await chromium.launch();
  const errs = [];
  const ouvrir = async (opt, largeur) => {
    const p = await b.newPage(opt);
    p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('file://' + dir + '/velo.html');
    await p.evaluate(l => { if (l) document.querySelector('#z').style.width = l + 'px'; return document.fonts.ready; }, largeur);
    return p;
  };
  // espion : le jeu confie son état au banc, qui s'en sert pour jouer comme un joueur appliqué. Le témoin de vibration compte les appels.
  const lancer = (p, duree) => p.evaluate(d => { window.fin = null; window.fois = 0; window.vibs = window.vibs || {}; window.PharmacoVibre = n => { window.vibs[n] = (window.vibs[n] || 0) + 1; }; window.stop = PharmacoJeux.velo(document.querySelector('#z'), { duree: d, espion: s => { window.etat = s; }, onFin: (n, t, brut) => { window.fois++; window.fin = [n, t, brut]; } }); }, duree);
  const fin = async p => { await p.waitForFunction(() => window.fin, null, { timeout: 200000 }); return p.evaluate(() => window.fin); };
  // Un joueur automatique, par de vrais évènements du navigateur (pointeur ou clavier) : il tient pour pédaler, glisse d'un cran vers le
  // haut quand l'aiguille sort du vert par le haut, vers le bas quand elle en sort par le bas, et relâche dans les vraies descentes.
  // marteler : il appuie, relâche et glisse sans regarder.
  const joueur = (p, type, marteler) => p.evaluate(([type, marteler]) => {
    const R = PharmacoJeux._coeur.REGL_VELO, c = () => document.querySelector('.pj-cv');
    let y = 0.8;                                                                                   // hauteur du pointeur, en part de la hauteur du jeu
    const pt = (t, bas) => { const r = c().getBoundingClientRect(); c().dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: type, buttons: bas ? 1 : 0, clientX: r.left + r.width * 0.6, clientY: r.top + r.height * y, bubbles: true, cancelable: true })); };
    const touche = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true }));
    let tenu = false;
    const appuyer = () => { if (tenu) return; tenu = true; window.gestes++; if (type === 'clavier') touche('keydown', ' '); else pt('pointerdown', true); };
    const relacher = () => { if (!tenu) return; tenu = false; if (type === 'clavier') touche('keyup', ' '); else pt('pointerup', false); };
    const changer = sens => {
      window.gestes++;
      if (type === 'clavier') { touche('keydown', sens > 0 ? 'ArrowUp' : 'ArrowDown'); touche('keyup', sens > 0 ? 'ArrowUp' : 'ArrowDown'); return; }
      if (!tenu) return;
      y -= sens * 25 / 500; pt('pointermove', true);
      if (y < 0.25 || y > 0.95) { pt('pointerup', false); y = 0.7; pt('pointerdown', true); }          // au bout de la course du doigt : il se repose plus bas
    };
    cancelAnimationFrame(window.auto); window.gestes = 0;
    let suivant = 0, bascule = 0;
    const tour = () => {
      window.auto = requestAnimationFrame(tour);
      const s = window.etat; if (!s || s.fini) { relacher(); return; }
      const h = performance.now() / 1000;
      if (marteler) { if (h >= bascule) { if (tenu) relacher(); else appuyer(); bascule = h + 0.1 + Math.random() * 0.6; } if (h >= suivant) { changer(Math.random() < 0.5 ? 1 : -1); suivant = h + 0.2 + Math.random(); } return; }
      if (s.phase === 'fiche') { if (s.tp > R.ficheMin + 0.2) appuyer(); return; }                       // l'appui lance le chrono
      const descente = s.pente <= -0.04 && s.v > R.vAero;
      if (descente) relacher(); else appuyer();
      if (tenu && h >= suivant && s.coupe <= 0) { const sens = s.cad > R.vert[1] - 1 ? 1 : s.cad < R.vert[0] + 1 && s.v > 0.5 ? -1 : 0; if (sens) { changer(sens); suivant = h + 0.3; } }
    };
    tour();
  }, [type, !!marteler]);
  const etat = p => p.evaluate(() => { const s = window.etat; return { points: Math.round(s.pts), metres: Math.round(s.x), sommets: s.cols, livraisons: s.livraisons, comboMax: s.comboMax, gestes: s.gestes, doubles: s.doubles, niveauMax: s.niveauMax, vert: Math.round(100 * s.vertT / Math.max(1, s.t)) + ' %', ruptures: s.ruptures, pieds: s.pieds, changements: s.changes, pointe: Math.round(s.vmax * 3.6) + ' km/h', duree: Math.round(s.t), gestes: window.gestes }; });
  const centre = async p => { const bx = await p.locator('.pj-cv').boundingBox(); return [bx.x + bx.width * 0.6, bx.y + bx.height * 0.8]; };
  // 0. Le cœur seul, dans la page : braquet trop gros au pied d'un mur (pied à terre, petit braquet remis), et réserve vidée en force (rupture de stock).
  const p = await ouvrir({ viewport: { width: 390, height: 580 }, deviceScaleFactor: 2 });
  const coeur = await p.evaluate(() => {
    const J = PharmacoJeux._coeur, R = J.REGL_VELO, mur = J.VE.TR.find(k => k.p >= 0.12);
    const a = J.creerVelo(); a.phase = 'course'; a.x = mur.x0 + 10; a.vit = 6; a.tient = true; for (let i = 0; i < 360; i++) J.pasVelo(a, 1 / 120, 90);
    const b2 = J.creerVelo(); b2.phase = 'course'; b2.x = mur.x0 + 8; b2.vit = 3; b2.v = 4; b2.tient = true; for (let i = 0; i < 120 * 40 && !b2.ruptures; i++) { if (b2.x > mur.x1 - 8) b2.x = mur.x0 + 8; J.pasVelo(b2, 1 / 120, 90); }
    return { piedATerre: [a.pieds, a.vit + 1, Math.round(a.x - mur.x0 - 10)], ruptureEnForce: [b2.ruptures, Math.round(b2.t) + ' s'] };
  });
  // 1. Téléphone large, à la souris : un vrai clic tenu lance le chrono et fait pédaler, un vrai glissé change de vitesse, puis le joueur automatique.
  await lancer(p, 90);
  await p.waitForTimeout(1100); await p.screenshot({ path: dir + '/velo-1-fiche.png' });
  const chronoEnPause = await p.evaluate(() => [window.etat.phase, window.etat.t]);
  const [mx, my] = await centre(p);
  await p.mouse.move(mx, my); await p.mouse.down(); await p.waitForTimeout(900);
  const apresClic = await p.evaluate(() => [window.etat.phase, window.etat.pedale, +window.etat.v.toFixed(1)]);
  await p.screenshot({ path: dir + '/velo-2-depart.png' });
  await p.mouse.move(mx, my - 30, { steps: 3 }); await p.waitForTimeout(250);
  const apresGlisse = await p.evaluate(() => window.etat.vit + 1);
  await p.mouse.move(mx, my - 5, { steps: 3 }); await p.waitForTimeout(100);
  const apresRetour = await p.evaluate(() => window.etat.vit + 1);
  await p.mouse.wheel(0, -100); await p.waitForTimeout(100);
  const apresMolette = await p.evaluate(() => window.etat.vit + 1);
  await p.mouse.up(); await p.waitForTimeout(80);
  const apresRelache = await p.evaluate(() => window.etat.pedale);
  await joueur(p, 'mouse');
  // Des captures en cours d'étape : les moments clés.
  const vues = {};
  for (let i = 0; i < 14000 && Object.keys(vues).length < 12; i++) {
    const v = await p.evaluate(() => { const s = window.etat; let j; const jj = s.journal.filter(e => e.type !== 'geste' && e.type !== 'faute'); j = jj[jj.length - 1]; const frais = j && s.t - j.t > 0.15 && s.t - j.t < 0.5; if (window.fin || s.fini) return 'fin';
      return frais && j.type === 'col' && j.genre === 'site' && !window.vuSite ? (window.vuSite = 1, 'livraison') : frais && j.type === 'col' && j.genre === 'service' ? 'service' : frais && j.type === 'col' && !j.genre ? 'sommet' : s.combo >= 6 && s.pedale ? 'combo' : frais && j.type === 'double' ? 'double' : s.aero && s.v > 11 ? 'descente-aero' : s.pedale && s.pente > 0.085 && s.cad < 62 ? 'danseuse' : s.pedale && s.pente > 0.055 && s.pente < 0.08 ? 'montee' : s.asp > 0.5 && s.pedale ? 'aspiration' : s.niveau >= 4 && s.pedale && Math.abs(s.pente) < 0.02 ? 'rythme-plat' : s.rupture ? 'rupture' : s.t > 4 && s.t < 4.4 ? 'lancement' : ''; });
    if (v === 'fin') break;
    if (v && !vues[v]) { vues[v] = 1; await p.screenshot({ path: dir + '/velo-3-' + v + '.png' }); }
    await p.waitForTimeout(12);
  }
  // Le signal de fin du jeu, puis le tableau final commun et ses quatre chiffres.
  await p.waitForFunction(() => window.etat.fini, null, { timeout: 120000 }); await p.waitForTimeout(300); await p.screenshot({ path: dir + '/velo-4-signal.png' });
  const chiffres = await p.waitForSelector('.pj-fin-ch', { timeout: 6000 }).then(async h => { await p.waitForTimeout(500); await p.screenshot({ path: dir + '/velo-4-tableau.png' }); return h.evaluate(d => [...d.children].map(c => c.innerText.replace(/\s+/g, ' '))); }).catch(() => null);
  const souris = await fin(p), etatSouris = await etat(p), vibrations = await p.evaluate(() => window.vibs); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 2. Au clavier : Espace tenu, flèches haut et bas.
  await lancer(p, 25); await p.mouse.move(2, 2);
  await joueur(p, 'clavier');
  await p.waitForFunction(() => window.etat.t > 12, null, { timeout: 30000 }); await p.screenshot({ path: dir + '/velo-5-clavier.png' });
  const clavier = await fin(p), etatClavier = await etat(p); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 3. Appuyer, relâcher et glisser sans regarder.
  await lancer(p, 20); await joueur(p, 'mouse', true);
  const martele = await fin(p), etatMartele = await etat(p); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 4. Tenir sans jamais changer de vitesse : on avance, mais on mouline.
  await lancer(p, 15); await p.waitForFunction(() => window.etat.phase === 'fiche' && window.etat.tp > 1); await p.keyboard.down(' ');
  await p.waitForFunction(() => window.etat.t > 6, null, { timeout: 20000 }); await p.screenshot({ path: dir + '/velo-5-mouline.png' });
  const sansVitesses = [await fin(p), await etat(p)]; await p.keyboard.up(' ');
  // 4 bis. Les postures rares, provoquées par le banc dans l'état du jeu : en danseuse dans le mur, pied à terre, rupture de stock.
  await lancer(p, 60); await p.waitForFunction(() => window.etat.phase === 'fiche' && window.etat.tp > 1); await p.keyboard.down(' '); await p.waitForTimeout(300);
  await p.evaluate(() => { const s = window.etat, mur = PharmacoJeux._coeur.VE.TR.find(k => k.p >= 0.12); s.x = mur.x0 + 9; s.v = 2.6; s.vit = 2; s.res = 3000; }); await p.waitForTimeout(700); await p.screenshot({ path: dir + '/velo-5-danseuse.png' });
  await p.evaluate(() => { const s = window.etat; s.vit = 7; s.v = 0.2; }); await p.waitForFunction(() => window.etat.pied > 0.4, null, { timeout: 8000 }); await p.screenshot({ path: dir + '/velo-5-pied-a-terre.png' });
  await p.evaluate(() => { window.etat.res = 0; }); await p.waitForTimeout(1900); await p.screenshot({ path: dir + '/velo-5-rupture.png' });
  const poses = await p.evaluate(() => [window.etat.pieds, window.etat.ruptures, window.etat.vit + 1]);
  await p.keyboard.up(' '); await p.evaluate(() => window.stop());
  // 5. Arrêt en cours de partie, pendant le signal de fin, puis pendant le tableau final : plus rien ne doit arriver ensuite.
  await lancer(p, 6); await joueur(p, 'mouse'); await p.waitForFunction(() => window.etat.t > 1.5, null, { timeout: 20000 }); await p.evaluate(() => { cancelAnimationFrame(window.auto); window.stop(); }); await p.waitForTimeout(9500);
  const apresArret = await p.evaluate(() => window.fois);
  await lancer(p, 2); await joueur(p, 'mouse'); await p.waitForFunction(() => window.etat.fini, null, { timeout: 30000 }); await p.evaluate(() => cancelAnimationFrame(window.auto)); await p.waitForTimeout(300); await p.evaluate(() => window.stop()); await p.waitForTimeout(5500);
  const apresArretSignal = await p.evaluate(() => window.fois);
  await lancer(p, 2); await joueur(p, 'mouse'); await p.waitForSelector('.pj-fin', { timeout: 30000 }); await p.evaluate(() => cancelAnimationFrame(window.auto)); await p.evaluate(() => window.stop()); await p.waitForTimeout(5000);
  const apresArretTableau = [await p.evaluate(() => window.fois), await p.locator('.pj-fin').count()];
  // 6. Téléphone de 320 px, au doigt, mouvements réduits : le joueur automatique.
  const tel = await ouvrir({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }, 296);
  await lancer(tel, 40); await tel.waitForTimeout(1100); await tel.screenshot({ path: dir + '/velo-6-telephone-320-fiche.png' });
  await joueur(tel, 'touch');
  await tel.waitForFunction(() => window.etat.pente > 0.05 && window.etat.pedale, null, { timeout: 30000 }); await tel.screenshot({ path: dir + '/velo-6-telephone-320-montee.png' });
  await tel.waitForFunction(() => window.etat.aero && window.etat.v > 10, null, { timeout: 30000 }); await tel.screenshot({ path: dir + '/velo-6-telephone-320-descente.png' });
  const telephone = [await fin(tel), await tel.evaluate(() => document.documentElement.scrollWidth), await etat(tel)];
  // 7. Largeur PC, sans jouer : la fiche finit par lancer le chrono d'office ; la note et le score brut doivent être 0.
  const pc = await ouvrir({ viewport: { width: 1280, height: 800 } }, 640);
  await lancer(pc, 5); await pc.waitForTimeout(2500); await pc.screenshot({ path: dir + '/velo-7-pc-fiche.png' });
  const pcSansJouer = await fin(pc);
  await lancer(pc, 30); await joueur(pc, 'mouse'); await pc.waitForFunction(() => window.etat.t > 14, null, { timeout: 40000 }); await pc.screenshot({ path: dir + '/velo-7-pc.png' });
  const pcJoue = [await fin(pc), await etat(pc)];
  console.log(JSON.stringify({ coeur, souris, chiffres, etatSouris, vibrations, chronoEnPause, apresClic, vitesseApresGlisse: apresGlisse, vitesseApresRetour: apresRetour, vitesseApresMolette: apresMolette, pedaleApresRelache: apresRelache, capturesEnJeu: Object.keys(vues), clavier, etatClavier, martele, etatMartele, sansVitesses, poses, telephone, pcSansJouer, pcJoue, appelsApresArret: apresArret, appelsApresArretPendantLeSignal: apresArretSignal, appelsApresArretPendantLeTableau: apresArretTableau, erreurs: errs }, null, 1));
  await b.close();
})();
