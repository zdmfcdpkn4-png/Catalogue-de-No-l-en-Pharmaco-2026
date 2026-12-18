// Aperçu du biathlon du préparatoire hors du site : courses automatiques dans Chromium (souris, clavier, doigt), avec captures.
// Usage : node outils/essai-biathlon.js <dossier de captures>
const { chromium } = require('playwright');
const fs = require('fs');
const repo = require('path').join(__dirname, '..'), dir = require('path').resolve(process.argv[2] || '.');
fs.mkdirSync(dir, { recursive: true });
const ff = (fs.readFileSync(repo + '/index.html', 'utf8').match(/@font-face\{[^}]*\}/g) || []).join('').replace(/url\(fonts\//g, 'url(file://' + repo + '/fonts/');
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${ff}body{margin:0;padding:12px;background:#EC7739;font-family:"Bricolage Grotesque",sans-serif}#z{width:366px}.pj-cv{display:block;border:3px solid #26076D;border-radius:14px;touch-action:none}</style><div id="z"></div><script src="file://${repo}/jeux.js"></script>`;
(async () => {
  fs.writeFileSync(dir + '/biathlon.html', html);
  const b = await chromium.launch();
  const errs = [];
  const ouvrir = async (opt, largeur) => {
    const p = await b.newPage(opt);
    p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('file://' + dir + '/biathlon.html');
    await p.evaluate(l => { if (l) document.querySelector('#z').style.width = l + 'px'; return document.fonts.ready; }, largeur);
    return p;
  };
  // espion : le jeu confie son état au banc, qui s'en sert pour jouer comme un joueur appliqué. Le témoin de vibration compte les appels.
  const lancer = (p, duree) => p.evaluate(d => { window.fin = null; window.fois = 0; window.vibs = window.vibs || {}; window.PharmacoVibre = n => { window.vibs[n] = (window.vibs[n] || 0) + 1; }; window.stop = PharmacoJeux.biathlon(document.querySelector('#z'), { duree: d, espion: s => { window.etat = s; }, onFin: (n, t, brut, ch) => { window.fois++; window.fin = [n, t, brut, ch]; } }); }, duree);
  const fin = async p => { await p.waitForFunction(() => window.fin, null, { timeout: 260000 }); return p.evaluate(() => window.fin); };
  // Un joueur automatique, par de vrais évènements du navigateur (pointeur ou clavier). En course : un toucher quand le curseur du rythme
  // entre dans le vert, rien en vraie descente. Au tir : il pose (apnée), glisse vers le bouchon (ou tient les flèches), relâche quand la
  // mire est dessus. marteler : il touche, glisse et relâche sans regarder.
  const joueur = (p, type, marteler) => p.evaluate(([type, marteler]) => {
    const J = PharmacoJeux._coeur, R = J.REGL_BIATHLON, BI = J.BI, c = () => document.querySelector('.pj-cv');
    let px = 0.6, py = 0.7, tenu = false, suivant = 0;
    const pt = t => { const r = c().getBoundingClientRect(); c().dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: type === 'clavier' ? 'mouse' : type, buttons: t === 'pointerup' ? 0 : 1, clientX: r.left + r.width * px, clientY: r.top + r.height * py, bubbles: true, cancelable: true })); };
    const touche = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true }));
    const bas = () => { if (tenu) return; tenu = true; window.gestes++; if (type === 'clavier') touche('keydown', ' '); else pt('pointerdown'); };
    const haut = () => { if (!tenu) return; tenu = false; if (type === 'clavier') touche('keyup', ' '); else pt('pointerup'); };
    const fleches = {}; const fleche = (k, on) => { if (!!fleches[k] === on) return; fleches[k] = on; touche(on ? 'keydown' : 'keyup', k); };
    cancelAnimationFrame(window.auto); window.gestes = 0;
    const tour = () => {
      window.auto = requestAnimationFrame(tour);
      const s = window.etat; if (!s || s.fini) { haut(); return; }
      const h = performance.now() / 1000;
      if (marteler) { if (h >= suivant) { if (tenu) haut(); else bas(); px = 0.3 + Math.random() * 0.4; py = 0.4 + Math.random() * 0.4; if (tenu && type !== 'clavier') pt('pointermove'); suivant = h + 0.08 + Math.random() * 0.5; } return; }
      if (s.phase === 'fiche') { if (s.tp > R.ficheMin + 0.2) { bas(); haut(); } return; }
      if (s.phase === 'course') {
        for (const k in fleches) fleche(k, false);
        const pente = s.pen > 0 ? 0 : J.penteBi(s.x), u = s.c / J.cycleBi(s);
        if (!(pente <= -0.05 && s.v > 4) && u >= 0.9 + (s.pouls > 178 ? 0.2 : 0)) { bas(); haut(); }
        return;
      }
      if (s.phase !== 'tir') { haut(); return; }
      const q = s.st, cfg = R.seances[q.k], ex = q.R.x - BI.X[Math.min(4, q.cible)], ey = q.R.y;
      if (q.arme > 0) return;
      if (!tenu) { if (h >= suivant) { px = 0.5; py = 0.6; bas(); } return; }
      if (type === 'clavier') { fleche('ArrowLeft', ex > 0.8); fleche('ArrowRight', ex < -0.8); fleche('ArrowUp', ey > 0.8); fleche('ArrowDown', ey < -0.8); }
      else { const r = c().getBoundingClientRect(), k = 0.35 / 0.16 / 360; px = Math.max(0.05, Math.min(0.95, px - ex * k)); py = Math.max(0.05, Math.min(0.95, py - ey * k * 360 / 500)); pt('pointermove'); void r; }
      if ((q.damp > 0.6 && Math.hypot(ex, ey) < 0.45 * cfg.r) || q.ta > 3.6 || q.reste < 0.4) { haut(); suivant = h + 0.25; }
    };
    tour();
  }, [type, !!marteler]);
  const etat = p => p.evaluate(() => { const s = window.etat; return { points: Math.round(s.pts), metres: Math.round(s.x), arrivee: s.arrivee, temps: +s.t.toFixed(1), seances: s.seancesFaites.map(q => q.touches + '/5 en ' + q.temps.toFixed(1) + ' s'), anneaux: s.anneaux + ' dont ' + s.anneauxFaits + ' bouclés', comboMax: s.comboMax, gestes: s.gestes, parfaites: Math.round(100 * s.parfaites / Math.max(1, s.poussees)) + ' %', poulsMax: Math.round(s.poulsMax), rouges: s.rouges, touchers: window.gestes }; });
  // 0. Le cœur seul, dans la page : une poussée précipitée rend moins qu'une poussée parfaite ; un pouls haut fait sauter la mire davantage ;
  //    debout, la mire bouge plus que couché ; un compte à rebours écoulé donne cinq anneaux ; la barrière arrête la course.
  const p = await ouvrir({ viewport: { width: 390, height: 580 }, deviceScaleFactor: 2 });
  const coeur = await p.evaluate(() => {
    const J = PharmacoJeux._coeur, R = J.REGL_BIATHLON;
    const gain = c => { const s = J.creerBiathlon(); s.phase = 'course'; s.D = 150; s.v = 4; s.c = c * J.cycleBi(s); J.appuiBiathlon(s); return +(s.v - 4).toFixed(2); };
    const mire = (k, pouls) => { const s = J.creerBiathlon(); s.phase = 'pose'; s.etape = k ? 3 : 1; s.minuteur = 0; s.D = 150; let n = 0, m = 0; for (let i = 0; i < 120 * 8; i++) { s.pouls = pouls; J.pasBiathlon(s, 1 / 120, 150); if (s.phase === 'tir') { m += Math.hypot(s.st.sw.x, s.st.sw.y); n++; } } return +(m / n).toFixed(2); };
    const s = J.creerBiathlon(); s.phase = 'pose'; s.etape = 1; s.minuteur = 0; for (let i = 0; i < 120 * 25 && s.phase !== 'course'; i++) J.pasBiathlon(s, 1 / 120, 150);
    const t = J.creerBiathlon(); t.phase = 'course'; for (let i = 0; i < 120 * 4; i++) J.pasBiathlon(t, 1 / 120, 3);
    return { gainPrecipiteePuisParfaite: [gain(0.3), gain(1)], mireCoucheCalmePuisEssouffle: [mire(0, 110), mire(0, 185)], mireDebout: [mire(1, 110), mire(1, 185)], tempsEcoule: [s.seancesFaites[0].touches, s.anneaux, s.pen], barriere: [t.fini, t.arrivee] };
  });
  // 1. Téléphone large, à la souris : un vrai clic lance le chrono, puis le joueur automatique court toute l'épreuve.
  await lancer(p, 150);
  await p.waitForTimeout(1100); await p.screenshot({ path: dir + '/biathlon-1-fiche.png' });
  const chronoEnPause = await p.evaluate(() => [window.etat.phase, window.etat.t]);
  const bx = await p.locator('.pj-cv').boundingBox();
  await p.mouse.click(bx.x + bx.width * 0.6, bx.y + bx.height * 0.7); await p.waitForTimeout(300);
  const apresClic = await p.evaluate(() => [window.etat.phase, window.etat.poussees, +window.etat.v.toFixed(1)]);
  await joueur(p, 'mouse');
  const vues = {};
  for (let i = 0; i < 30000 && Object.keys(vues).length < 14; i++) {
    const v = await p.evaluate(() => { const s = window.etat, J = PharmacoJeux._coeur; if (window.fin || s.fini) return 'fin'; const pe = s.pen > 0 ? 0 : J.penteBi(s.x), j = s.journal[s.journal.length - 1], frais = j && s.t - j.t > 0.12 && s.t - j.t < 0.5;
      return s.phase === 'tir' ? (frais && j.type === 'tir' && j.ok ? 'tir-' + (s.st.k ? 'debout' : 'couche') + '-touche' : frais && j.type === 'tir' ? 'tir-manque' : s.st.apnee && s.st.ta > 0.5 ? 'tir-' + (s.st.k ? 'debout' : 'couche') + '-apnee' : '') : s.phase === 'pose' && s.minuteur < 0.4 ? 'pose-' + (s.etape === 1 ? 'couche' : 'debout') : s.phase === 'releve' ? 'releve' : s.pen > 0 && s.v > 3 ? 'anneau' : s.schuss && s.v > 9 ? 'schuss' : s.chasse ? 'chasse-neige' : pe > 0.08 && s.v > 1 ? 'cote' : s.rouge ? 'rouge' : s.combo >= 6 && s.phase === 'course' ? 'combo' : frais && j.type === 'col' ? 'sommet' : s.x > 474 ? 'arrivee' : s.t > 3 && s.t < 3.4 ? 'depart' : ''; });
    if (v === 'fin') break;
    if (v && !vues[v]) { vues[v] = 1; await p.screenshot({ path: dir + '/biathlon-2-' + v + '.png' }); }
    await p.waitForTimeout(12);
  }
  // Le signal de fin du jeu, puis le tableau final commun et ses quatre chiffres.
  await p.waitForFunction(() => window.etat.fini, null, { timeout: 200000 }); await p.waitForTimeout(300); await p.screenshot({ path: dir + '/biathlon-3-signal.png' });
  const chiffres = await p.waitForSelector('.pj-fin-ch', { timeout: 6000 }).then(async h => { await p.waitForTimeout(500); await p.screenshot({ path: dir + '/biathlon-3-tableau.png' }); return h.evaluate(d => [...d.children].map(c => c.innerText.replace(/\s+/g, ' '))); }).catch(() => null);
  const souris = await fin(p), etatSouris = await etat(p), vibrations = await p.evaluate(() => window.vibs); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 2. Au clavier : Espace pour pousser, bloquer et tirer, flèches pour viser. Le banc pose le skieur près du premier pas de tir.
  await lancer(p, 60); await p.mouse.move(2, 2); await joueur(p, 'clavier');
  await p.waitForFunction(() => window.etat.phase === 'course' && window.etat.t > 2, null, { timeout: 30000 }); await p.evaluate(() => { window.etat.x = 132; });
  await p.waitForFunction(() => window.etat.phase === 'tir' && window.etat.st.cible >= 2, null, { timeout: 60000 }); await p.screenshot({ path: dir + '/biathlon-4-clavier.png' });
  const clavier = await fin(p), etatClavier = await etat(p); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 3. Toucher, glisser et relâcher sans regarder.
  await lancer(p, 45); await joueur(p, 'mouse', true); await p.waitForFunction(() => window.etat.t > 3, null, { timeout: 30000 }); await p.evaluate(() => { window.etat.x = 146; });
  const martele = await fin(p), etatMartele = await etat(p); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 4. Arrêt en cours de partie, pendant le signal de fin, puis pendant le tableau final : plus rien ne doit arriver ensuite.
  await lancer(p, 6); await joueur(p, 'mouse'); await p.waitForFunction(() => window.etat.t > 1.5, null, { timeout: 20000 }); await p.evaluate(() => { cancelAnimationFrame(window.auto); window.stop(); }); await p.waitForTimeout(9500);
  const apresArret = await p.evaluate(() => window.fois);
  await lancer(p, 3); await joueur(p, 'mouse'); await p.waitForFunction(() => window.etat.fini, null, { timeout: 30000 }); await p.evaluate(() => cancelAnimationFrame(window.auto)); await p.waitForTimeout(300); await p.evaluate(() => window.stop()); await p.waitForTimeout(5500);
  const apresArretSignal = await p.evaluate(() => window.fois);
  await lancer(p, 3); await joueur(p, 'mouse'); await p.waitForSelector('.pj-fin', { timeout: 30000 }); await p.evaluate(() => cancelAnimationFrame(window.auto)); await p.evaluate(() => window.stop()); await p.waitForTimeout(5000);
  const apresArretTableau = [await p.evaluate(() => window.fois), await p.locator('.pj-fin').count()];
  // 5. Téléphone de 320 px, au doigt, mouvements réduits : la course jusqu'au tir debout.
  const tel = await ouvrir({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }, 296);
  await lancer(tel, 70); await tel.waitForTimeout(1100); await tel.screenshot({ path: dir + '/biathlon-5-telephone-320-fiche.png' });
  await joueur(tel, 'touch');
  await tel.waitForFunction(() => window.etat.phase === 'course' && window.etat.x > 40, null, { timeout: 40000 }); await tel.screenshot({ path: dir + '/biathlon-5-telephone-320-course.png' }); await tel.evaluate(() => { window.etat.x = 300; window.etat.etape = 2; });
  await tel.waitForFunction(() => window.etat.phase === 'tir' && window.etat.st.cible >= 1 && window.etat.st.apnee, null, { timeout: 60000 }); await tel.screenshot({ path: dir + '/biathlon-5-telephone-320-tir.png' });
  const telephone = [await fin(tel), await tel.evaluate(() => document.documentElement.scrollWidth), await etat(tel)];
  // 6. Largeur PC, sans jouer : la fiche finit par lancer le chrono d'office ; la note et le score brut doivent être 0.
  const pc = await ouvrir({ viewport: { width: 1280, height: 800 } }, 640);
  await lancer(pc, 5); await pc.waitForTimeout(2500); await pc.screenshot({ path: dir + '/biathlon-6-pc-fiche.png' });
  const pcSansJouer = (await fin(pc)).slice(0, 3);
  await lancer(pc, 60); await joueur(pc, 'mouse'); await pc.waitForFunction(() => window.etat.x > 60, null, { timeout: 40000 }); await pc.screenshot({ path: dir + '/biathlon-6-pc-course.png' }); await pc.evaluate(() => { window.etat.x = 146; });
  await pc.waitForFunction(() => window.etat.phase === 'tir' && window.etat.st.cible >= 1, null, { timeout: 40000 }); await pc.screenshot({ path: dir + '/biathlon-6-pc-tir.png' });
  const pcJoue = [(await fin(pc)).slice(0, 3), await etat(pc)];
  console.log(JSON.stringify({ coeur, souris, chiffres, etatSouris, vibrations, chronoEnPause, apresClic, capturesEnJeu: Object.keys(vues), clavier: clavier.slice(0, 3), etatClavier, martele: martele.slice(0, 3), etatMartele, telephone, pcSansJouer, pcJoue, appelsApresArret: apresArret, appelsApresArretPendantLeSignal: apresArretSignal, appelsApresArretPendantLeTableau: apresArretTableau, erreurs: errs }, null, 1));
  await b.close();
})();
