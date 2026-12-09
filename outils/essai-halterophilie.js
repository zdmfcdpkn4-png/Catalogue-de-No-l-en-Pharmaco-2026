// Aperçu du total du préparatoire (développé strict, squat, soulevé de terre) hors du site : concours automatiques dans Chromium (souris, clavier, doigt), avec captures.
// Usage : node outils/essai-halterophilie.js <dossier de captures>
const { chromium } = require('playwright');
const fs = require('fs');
const repo = require('path').join(__dirname, '..'), dir = require('path').resolve(process.argv[2] || '.');
fs.mkdirSync(dir, { recursive: true });
const ff = (fs.readFileSync(repo + '/index.html', 'utf8').match(/@font-face\{[^}]*\}/g) || []).join('').replace(/url\(fonts\//g, 'url(file://' + repo + '/fonts/');
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${ff}body{margin:0;padding:12px;background:#EC7739;font-family:"Bricolage Grotesque",sans-serif}#z{width:366px}.pj-cv{display:block;border:3px solid #26076D;border-radius:14px;touch-action:none}</style><div id="z"></div><script src="file://${repo}/jeux.js"></script>`;
(async () => {
  fs.writeFileSync(dir + '/halterophilie.html', html);
  const b = await chromium.launch();
  const errs = [];
  const ouvrir = async (opt, largeur) => {
    const p = await b.newPage(opt);
    p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('file://' + dir + '/halterophilie.html');
    await p.evaluate(l => { if (l) document.querySelector('#z').style.width = l + 'px'; return document.fonts.ready; }, largeur);
    return p;
  };
  // espion : le jeu confie son état au banc, qui s'en sert pour jouer comme un joueur appliqué. Le témoin de vibration compte les appels.
  const lancer = (p, duree) => p.evaluate(d => { window.fin = null; window.fois = 0; window.vibs = window.vibs || {}; window.PharmacoVibre = n => { window.vibs[n] = (window.vibs[n] || 0) + 1; }; window.stop = PharmacoJeux.halterophilie(document.querySelector('#z'), { duree: d, espion: s => { window.etat = s; }, onFin: (n, t, brut) => { window.fois++; window.fin = [n, t, brut]; } }); }, duree);
  const fin = async p => { await p.waitForFunction(() => window.fin, null, { timeout: 260000 }); return p.evaluate(() => window.fin); };
  // Un joueur automatique, par de vrais évènements du navigateur (pointeur ou clavier) : il appuie quand la jauge d'élan passe sur
  // la graduation, relâche dès le trait doré (verrouillage, ou parallèle du squat), reprend au contact du sol, puis tient la bulle au centre.
  // marteler : il appuie et relâche sans arrêt, sans regarder, la main au hasard.
  const joueur = (p, type, marteler) => p.evaluate(([type, marteler]) => {
    const J = PharmacoJeux._coeur, R = J.REGL_HALTEROPHILIE, c = () => document.querySelector('.pj-cv');
    const pt = (t, u, bas) => { const r = c().getBoundingClientRect(); c().dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: type, buttons: bas ? 1 : 0, clientX: r.left + r.width * (0.5 + u * 70 / 360), clientY: r.top + r.height * 0.8, bubbles: true, cancelable: true })); };
    const touche = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true }));
    const appuyer = () => { window.gestes++; if (type === 'clavier') touche('keydown', ' '); else pt('pointerdown', 0, true); };
    const relacher = () => { if (type === 'clavier') touche('keyup', ' '); else pt('pointerup', 0, false); };
    let fl = 0;                                                                                    // au clavier : flèche tenue (-1, 0, 1)
    const pousser = u => {
      if (type === 'clavier') { const v = u > 0.25 ? 1 : u < -0.25 ? -1 : 0; if (v !== fl) { if (fl) touche('keyup', fl > 0 ? 'ArrowRight' : 'ArrowLeft'); if (v) touche('keydown', v > 0 ? 'ArrowRight' : 'ArrowLeft'); fl = v; } }
      else if (type === 'touch') { if (!window.pose) { pt('pointerdown', 0, true); window.pose = true; } pt('pointermove', u, true); }
      else pt('pointermove', u, false);
    };
    const lever = () => { if (type === 'touch' && window.pose) { pt('pointerup', 0, false); window.pose = false; } if (type === 'clavier') pousser(0); };
    cancelAnimationFrame(window.auto); window.gestes = 0; window.pose = false;
    let vu = '', tenu = false, suivant = 0;
    const tour = () => {
      window.auto = requestAnimationFrame(tour);
      const s = window.etat; if (!s || s.fini) return;
      const ph = s.phase, tp = s.temps;
      if (marteler) { const h = performance.now() / 1000; if (h >= suivant) { if (tenu) relacher(); else appuyer(); tenu = !tenu; suivant = h + 0.05 + Math.random() * 0.2; } return; }   // à l'horloge : le chrono du jeu est en pause pendant les fiches
      if (ph !== vu) { if (vu === 'maintien') lever(); vu = ph; if (ph !== 'geste') tenu = false; }
      if (ph === 'fiche') { if (s.tp > R.ficheMin + 0.2) { appuyer(); relacher(); } return; }                // un appui lance le chrono de la manche
      if (ph === 'prise' && !tenu && Math.abs(s.jauge - R.cible) < 0.05) { appuyer(); tenu = true; }
      else if (ph === 'geste') {
        if (tenu && (tp === 'verrou' || tp === 'fond' || tp === 'flexion' && s.tdore !== null)) { relacher(); tenu = false; }
        else if (!tenu && (tp === 'sol' || tp === 'debout' && s.ts > 0.2)) { appuyer(); tenu = true; }
      }
      if (ph === 'maintien') pousser(Math.max(-1, Math.min(1, -(3.2 * s.x + 1.4 * s.vx))));
    };
    tour();
  }, [type, !!marteler]);
  const etat = p => p.evaluate(() => { const s = window.etat; return { points: s.points, valides: s.valides, tentes: s.tentes, parfaits: s.parfaits, records: s.records.join('/'), total: s.records[0] + s.records[1] + s.records[2], serieMax: s.serieMax, journal: s.journal.map(e => e.mv.slice(0, 1) + e.charge + (e.bon ? ' bon ' + e.voyants : ' ' + e.motif)).join(', '), duree: Math.round(s.t), gestes: window.gestes }; });
  const centre = async p => { const bx = await p.locator('.pj-cv').boundingBox(); return [bx.x + bx.width / 2, bx.y + bx.height * 0.8]; };
  // 1. Téléphone large, à la souris : un vrai clic tenu pour le premier développé, puis le joueur automatique.
  const p = await ouvrir({ viewport: { width: 390, height: 580 }, deviceScaleFactor: 2 });
  await lancer(p, 120);
  await p.waitForTimeout(1100); await p.screenshot({ path: dir + '/halterophilie-1-fiche-developpe.png' });
  const chronoEnPause = await p.evaluate(() => [window.etat.phase, window.etat.t]);
  await p.mouse.click(...await centre(p));                                                         // le premier appui lance le chrono
  await p.waitForFunction(() => window.etat.phase === 'prise'); await p.waitForTimeout(350); await p.screenshot({ path: dir + '/halterophilie-2-prise.png' });
  await p.mouse.move(...await centre(p)); await p.mouse.down(); await p.waitForTimeout(200);
  const gesteApresClic = await p.evaluate(() => window.etat.phase); await p.screenshot({ path: dir + '/halterophilie-2-developpe.png' });
  await p.waitForFunction(() => window.etat.temps === 'verrou' || window.etat.phase !== 'geste'); await p.mouse.up(); await p.waitForTimeout(120);
  const maintienApresRelache = await p.evaluate(() => window.etat.phase); await p.screenshot({ path: dir + '/halterophilie-2-maintien.png' });
  await joueur(p, 'mouse');
  // Des captures en cours de jeu : chaque mouvement à ses moments clés, le maintien final, un verdict.
  const vues = {};
  for (let i = 0; i < 12000 && Object.keys(vues).length < 13; i++) {
    const v = await p.evaluate(() => { const s = window.etat, m = PharmacoJeux._coeur.HA.MV[s.mv].id, g = s.phase === 'geste', t = s.temps; if (window.fin || s.fini) return 'fin';
      return s.phase === 'fiche' && s.tp > 0.75 ? 'fiche-' + m : g && s.proche && t === 'montee' && m === 'terre' ? 'ralenti-terre' : g && s.proche && t === 'flexion' ? 'ralenti-squat' : g && m === 'developpe' && s.essai > 1 && s.y > 1.62 ? 'developpe-monte' : s.phase === 'prise' && m === 'squat' ? 'squat-prise' : g && m === 'squat' && t === 'flexion' && s.y < 1.02 ? 'squat-flexion' : g && m === 'squat' && t === 'montee' && s.y > 1.1 && s.rep === 1 ? 'squat-remonte' : s.phase === 'prise' && m === 'terre' ? 'terre-prise' : g && m === 'terre' && t === 'montee' && s.y > 0.5 ? 'terre-monte' : g && m === 'terre' && t === 'pose' ? 'terre-pose' : s.phase === 'maintien' && m === 'terre' && s.tenu > 0.3 ? 'terre-maintien' : s.phase === 'bon' && s.tp > 0.1 && s.tp < 0.4 && s.essai > 2 ? 'bon' : ''; });
    if (v === 'fin') break;
    if (v && !vues[v]) { vues[v] = 1; await p.screenshot({ path: dir + '/halterophilie-3-' + v + '.png' }); }
    await p.waitForTimeout(12);
  }
  // Le signal de fin du jeu, puis le tableau final commun et ses quatre chiffres.
  await p.waitForFunction(() => window.etat.fini, null, { timeout: 220000 }); await p.waitForTimeout(300); await p.screenshot({ path: dir + '/halterophilie-4-signal.png' });
  const chiffres = await p.waitForSelector('.pj-fin-ch', { timeout: 6000 }).then(async h => { await p.waitForTimeout(500); await p.screenshot({ path: dir + '/halterophilie-4-tableau.png' }); return h.evaluate(d => [...d.children].map(c => c.innerText.replace(/\s+/g, ' '))); }).catch(() => null);
  const souris = await fin(p), etatSouris = await etat(p), vibrations = await p.evaluate(() => window.vibs); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 2. Au clavier : Espace tenu puis relâché, flèches pour l'équilibre.
  await lancer(p, 22); await p.mouse.move(2, 2);
  await joueur(p, 'clavier');
  await p.waitForFunction(() => window.etat.phase === 'maintien', null, { timeout: 20000 }); await p.screenshot({ path: dir + '/halterophilie-5-clavier.png' });
  const clavier = await fin(p), etatClavier = await etat(p); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 3. Marteler sans regarder : rien ne doit rapporter.
  await lancer(p, 12); await joueur(p, 'mouse', true);
  const martele = await fin(p), etatMartele = await etat(p); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 4. Relâcher bien trop tôt : la barre n'est pas assez haute, l'essai est refusé ; le jeu doit finir quand même, sans point.
  await lancer(p, 8); await p.waitForFunction(() => window.etat.phase === 'fiche' && window.etat.tp > 0.9); await p.keyboard.press(' '); await p.waitForFunction(() => window.etat.phase === 'prise'); await p.waitForTimeout(500);
  await p.keyboard.down(' '); await p.waitForTimeout(140); await p.keyboard.up(' ');
  await p.waitForFunction(() => window.etat.phase === 'rate', null, { timeout: 20000 }); await p.waitForTimeout(350); await p.screenshot({ path: dir + '/halterophilie-5-refuse.png' });
  await joueur(p, 'mouse', true);                                                                  // les manches suivantes sont passées en martelant
  const tropTot = [await fin(p), await etat(p)]; await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 5. Arrêt en cours de partie, pendant le signal de fin, puis pendant le tableau final : plus rien ne doit arriver ensuite.
  await lancer(p, 6); await p.waitForTimeout(500); await p.evaluate(() => window.stop()); await p.waitForTimeout(8500);
  const apresArret = await p.evaluate(() => window.fois);
  await lancer(p, 2); await joueur(p, 'mouse', true); await p.waitForFunction(() => window.etat.fini, null, { timeout: 30000 }); await p.evaluate(() => cancelAnimationFrame(window.auto)); await p.waitForTimeout(300); await p.evaluate(() => window.stop()); await p.waitForTimeout(5500);
  const apresArretSignal = await p.evaluate(() => window.fois);
  await lancer(p, 2); await joueur(p, 'mouse', true); await p.waitForSelector('.pj-fin', { timeout: 30000 }); await p.evaluate(() => cancelAnimationFrame(window.auto)); await p.evaluate(() => window.stop()); await p.waitForTimeout(5000);
  const apresArretTableau = [await p.evaluate(() => window.fois), await p.locator('.pj-fin').count()];
  // 6. Téléphone de 320 px, au doigt, mouvements réduits : le joueur automatique.
  const tel = await ouvrir({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }, 296);
  await lancer(tel, 30); await tel.waitForTimeout(1100); await tel.screenshot({ path: dir + '/halterophilie-6-telephone-320-fiche.png' });
  await joueur(tel, 'touch');
  await tel.waitForFunction(() => window.etat.phase === 'maintien' && window.etat.tp > 0.2, null, { timeout: 20000 }); await tel.screenshot({ path: dir + '/halterophilie-6-telephone-320-equilibre.png' });
  await tel.waitForFunction(() => window.etat.phase === 'bon' && window.etat.tp > 0.2, null, { timeout: 20000 }); await tel.screenshot({ path: dir + '/halterophilie-6-telephone-320-bon.png' });
  const telephone = [await fin(tel), await tel.evaluate(() => document.documentElement.scrollWidth), await etat(tel)];
  // 7. Largeur PC, sans jouer : chaque fiche finit par lancer son chrono d'office ; la note et le score brut doivent être 0.
  const pc = await ouvrir({ viewport: { width: 1280, height: 800 } }, 640);
  await lancer(pc, 5); await pc.waitForTimeout(2500); await pc.screenshot({ path: dir + '/halterophilie-7-pc.png' });
  console.log(JSON.stringify({ souris, chiffres, etatSouris, vibrations, chronoEnPause, gesteApresClic, maintienApresRelache, capturesEnJeu: Object.keys(vues), clavier, etatClavier, martele, etatMartele, tropTot, telephone, pcSansJouer: await fin(pc), appelsApresArret: apresArret, appelsApresArretPendantLeSignal: apresArretSignal, appelsApresArretPendantLeTableau: apresArretTableau, erreurs: errs }, null, 1));
  await b.close();
})();
