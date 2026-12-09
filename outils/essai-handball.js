// Aperçu du tir en suspension (handball) hors du site : parties automatiques dans Chromium (souris, clavier, doigt), avec captures.
// Usage : node outils/essai-handball.js <dossier de captures>
const { chromium } = require('playwright');
const fs = require('fs');
const repo = require('path').join(__dirname, '..'), dir = require('path').resolve(process.argv[2] || '.');
fs.mkdirSync(dir, { recursive: true });
const ff = (fs.readFileSync(repo + '/index.html', 'utf8').match(/@font-face\{[^}]*\}/g) || []).join('').replace(/url\(fonts\//g, 'url(file://' + repo + '/fonts/');
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${ff}body{margin:0;padding:12px;background:#EC7739;font-family:"Bricolage Grotesque",sans-serif}#z{width:366px}.pj-cv{display:block;border:3px solid #26076D;border-radius:14px;touch-action:none}</style><div id="z"></div><script src="file://${repo}/jeux.js"></script>`;
(async () => {
  fs.writeFileSync(dir + '/handball.html', html);
  const b = await chromium.launch();
  const errs = [];
  const ouvrir = async (opt, largeur) => {
    const p = await b.newPage(opt);
    p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('file://' + dir + '/handball.html');
    await p.evaluate(l => { if (l) document.querySelector('#z').style.width = l + 'px'; return document.fonts.ready; }, largeur);
    return p;
  };
  // espion : le jeu confie son état au banc, qui s'en sert pour jouer comme un joueur appliqué. Le témoin de vibration compte les appels.
  const lancer = (p, duree, graine) => p.evaluate(([d, g]) => { window.fin = null; window.fois = 0; window.vibs = window.vibs || {}; window.PharmacoVibre = n => { window.vibs[n] = (window.vibs[n] || 0) + 1; }; window.stop = PharmacoJeux.handball(document.querySelector('#z'), { duree: d, graine: g, espion: s => { window.etat = s; }, onFin: (n, t, brut) => { window.fois++; window.fin = [n, t, brut]; } }); }, [duree, graine]);
  const fin = async p => { await p.waitForFunction(() => window.fin, null, { timeout: 200000 }); return p.evaluate(() => window.fin); };
  // Un joueur automatique, par de vrais évènements du navigateur (pointeur ou clavier) : il appuie au troisième appui, glisse vers le
  // point de la cage qui rapporte le plus (hors de l'ombre du mur, loin du gardien), relâche au sommet du saut ; au jet de 7 m, à pleine jauge.
  // marteler : il appuie, glisse et relâche sans arrêt, sans regarder.
  const joueur = (p, type, marteler) => p.evaluate(([type, marteler]) => {
    const J = PharmacoJeux._coeur, R = J.REGL_HANDBALL, c = () => document.querySelector('.pj-cv');
    let px = 180, py = 420, bas = false; const fl = {};
    const pt = t => { const r = c().getBoundingClientRect(); c().dispatchEvent(new PointerEvent(t, { pointerId: 5, pointerType: type, buttons: bas ? 1 : 0, clientX: r.left + r.width * px / 360, clientY: r.top + r.height * py / 540, bubbles: true, cancelable: true })); };
    const touche = (t, k) => window.dispatchEvent(new KeyboardEvent(t, { key: k, bubbles: true, cancelable: true }));
    const fleche = (k, on) => { if (!!fl[k] !== on) { touche(on ? 'keydown' : 'keyup', k); fl[k] = on; } };
    const appuyer = () => { window.gestes++; bas = true; if (type === 'clavier') touche('keydown', ' '); else { px = 180; py = 420; pt('pointerdown'); } };
    const relacher = () => { bas = false; if (type === 'clavier') { touche('keyup', ' '); for (const k in fl) fleche(k, false); } else pt('pointerup'); };
    const viser = (x, z) => {
      const s = window.etat, dx = x - s.cx, dz = z - s.cz;
      if (type === 'clavier') { fleche('ArrowRight', dx > 0.07); fleche('ArrowLeft', dx < -0.07); fleche('ArrowUp', dz > 0.07); fleche('ArrowDown', dz < -0.07); }
      else { px += Math.max(-9, Math.min(9, dx * 30)); py -= Math.max(-9, Math.min(9, dz * 30)); pt('pointermove'); }
    };
    // Son plan : le genre de tir et le point visé qui rapportent le plus (force au sommet, lob à la redescente, rebond viseur au sol).
    const choisir = s => {
      let mieux = null, pts = -1;
      const essai = (genre, x, c, pu) => { const r = J.issueHB(s, x, c, pu, genre); if (r.type !== 'but') return; let v = J.gainHB(s, r); for (const [a, e] of [[-0.15, 0], [0.15, 0], [0, -0.15], [0, 0.15]]) if (J.issueHB(s, x + a, c + e, pu, genre).type !== 'but') v *= 0.6; if (v > pts) { pts = v; mieux = { genre, x, c }; } };
      for (let x = -1.25; x <= 1.26; x += 0.125) {
        for (let c = 0.3; c <= 1.76; c += 0.125) essai('force', x, c, 1);
        for (let c = 1.1; c <= 1.81; c += 0.125) essai('lob', x, c, 0.2);
        if (s.type !== 'sept') for (let c = -0.25; c >= -1.2; c -= 0.125) essai('rebond', x, c, 1);
      }
      return mieux || { genre: 'force', x: s.gk.x > 0 ? -1.2 : 1.2, c: 1.7 };
    };
    cancelAnimationFrame(window.auto); window.gestes = 0;
    let tenu = false, suivant = 0;
    const tour = () => {
      window.auto = requestAnimationFrame(tour);
      const s = window.etat; if (!s || s.fini) return;
      const ph = s.phase;
      if (marteler) { const h = performance.now() / 1000; if (h >= suivant) { if (tenu) relacher(); else appuyer(); tenu = !tenu; suivant = h + 0.04 + Math.random() * 0.12; } return; }
      if (ph !== 'air' && ph !== 'arme' && tenu && ph !== 'elan' && ph !== 'sept') { tenu = false; if (bas) relacher(); }
      if (ph === 'fiche') { if (s.tp > R.ficheMin + 0.2 && !tenu) { appuyer(); relacher(); } return; }
      if (ph === 'elan' && !tenu && s.tp >= 3 * R.pas - 0.012) { appuyer(); tenu = true; }
      else if (ph === 'sept' && !tenu && s.tp >= R.siffle + 0.15) { appuyer(); tenu = true; }
      else if ((ph === 'air' || ph === 'arme') && tenu) {
        if (!window.plan || window.planN !== s.n || performance.now() - window.planT > 180) { window.plan = choisir(s); window.planN = s.n; window.planT = performance.now(); }
        const pl = window.plan; viser(pl.x, pl.c);
        const g = J.genreHB(s, s.az, s.p), bon = J.issueHB(s, s.ax, s.az, s.p).type === 'but', ts = J.sommetHB(s);
        // l'instant de relâcher : au sommet (force, rebond), ou à la redescente quand la jauge repasse sous 0,25 (lob)
        const mur = pl.genre === 'lob' ? (ph === 'air' ? s.tau > ts && s.p < 0.25 : J.redescendHB(s) && s.p < 0.25) && g === 'lob' : ph === 'air' ? s.tau >= ts - 0.012 : s.p > 0.9;
        const tard = ph === 'air' ? s.tau > ts * 1.85 : s.tp > R.siffle + 2.4;
        if (mur && (bon || pl.genre === 'lob') || tard) { relacher(); tenu = false; }
      }
    };
    tour();
  }, [type, !!marteler]);
  const etat = p => p.evaluate(() => { const s = window.etat; return { points: s.points, buts: s.buts, tirs: s.tirs, attaques: s.attaques, lucarnes: s.lucarnes, feintes: s.feintes, septs: s.septs, serieMax: s.serieMax, niveau: s.niveau, vmax: s.vmax, lobs: s.lobs, rebonds: s.rebonds, journal: s.journal.map(e => (e.type === 'sept' ? '7m:' : '') + (e.genre && e.genre !== 'force' ? e.genre + ':' : '') + e.res + (e.gain ? '+' + e.gain : '')).join(', '), duree: Math.round(s.t), gestes: window.gestes }; });
  const centre = async p => { const bx = await p.locator('.pj-cv').boundingBox(); return [bx.x + bx.width / 2, bx.y + bx.height * 0.78]; };
  // 1. Téléphone large, à la souris : un vrai clic tenu, glissé et relâché pour la première attaque, puis le joueur automatique.
  const p = await ouvrir({ viewport: { width: 390, height: 620 }, deviceScaleFactor: 2 });
  await lancer(p, 90, 2026);
  await p.waitForTimeout(1100); await p.screenshot({ path: dir + '/handball-1-fiche.png' });
  const chronoEnPause = await p.evaluate(() => [window.etat.phase, window.etat.t]);
  await p.mouse.click(...await centre(p));                                                         // le premier appui lance le chrono
  await p.waitForFunction(() => window.etat.phase === 'elan' && window.etat.tp > 0.5); await p.screenshot({ path: dir + '/handball-2-elan.png' });
  await p.waitForFunction(() => window.etat.phase === 'elan' && window.etat.tp >= 1.25);
  const [cx, cy] = await centre(p); await p.mouse.move(cx, cy); await p.mouse.down();
  const sautApresClic = await p.evaluate(() => [window.etat.phase, +window.etat.q.toFixed(2)]);
  await p.mouse.move(cx + 38, cy - 22, { steps: 6 }); await p.waitForTimeout(350);
  const viseApresGlisse = await p.evaluate(() => [+window.etat.cx.toFixed(2), +window.etat.cz.toFixed(2)]); await p.screenshot({ path: dir + '/handball-2-suspension.png' });
  await p.waitForFunction(() => window.etat.phase !== 'air' || window.etat.tau >= window.PharmacoJeux._coeur.sommetHB(window.etat) - 0.02); await p.mouse.up(); await p.waitForTimeout(60);
  const volApresRelache = await p.evaluate(() => [window.etat.phase, window.etat.res && window.etat.res.type]); await p.screenshot({ path: dir + '/handball-2-vol.png' });
  await joueur(p, 'mouse');
  // Des captures en cours de jeu : les moments clés d'une attaque, les verdicts, le jet de 7 m.
  const vues = {};
  for (let i = 0; i < 20000 && Object.keys(vues).length < 24; i++) {
    const v = await p.evaluate(() => { const s = window.etat, r = s.res, ph = s.phase, C = window.PharmacoJeux._coeur; if (window.fin || s.fini) return 'fin';
      const g = ph === 'air' ? C.genreHB(s, s.az, s.p) : '';
      return ph === 'passe' && s.type === 'neuf' && s.gk.sorti && s.tp > 0.4 ? 'gardien-sorti' : ph === 'passe' && s.type === 'neuf' && s.gk.garde === 'haute' && s.tp > 0.4 ? 'garde-haute'
        : ph === 'elan' && s.tp > 0.9 && s.poste !== 0 ? 'elan-aile' : ph === 'air' && g === 'lob' ? 'air-lob' : ph === 'air' && g === 'rebond' ? 'air-rebond' : ph === 'air' && s.mur.length === 3 && s.tau > C.sommetHB(s) * 0.8 ? 'mur-trois'
        : ph === 'vol' && r.genre === 'lob' && s.bt > r.fin * 0.5 ? 'vol-lob' : ph === 'vol' && r.genre === 'rebond' && s.bt > r.fin * 0.7 ? 'vol-rebond' : ph === 'vol' && s.bt > r.fin * 0.85 && r.pk ? 'plongeon-' + (r.pk.z < 0.6 ? 'bas' : r.pk.z > 1.45 ? 'haut' : 'mi') + (r.type === 'arret' ? '-arret' : '')
        : ph === 'verdict' && s.tp > 0.12 && s.tp < 0.4 ? 'verdict-' + r.type + (r.genre && r.genre !== 'force' ? '-' + r.genre : '') : ph === 'arme' && s.ta > 0.3 ? 'sept-arme' : ph === 'passe' && s.type === 'sept' && s.tp > 0.2 ? 'sept-annonce' : ''; });
    if (v === 'fin') break;
    if (v && !vues[v]) { vues[v] = 1; await p.screenshot({ path: dir + '/handball-3-' + v + '.png' }); }
    await p.waitForTimeout(10);
  }
  // Le signal de fin du jeu, puis le tableau final commun et ses quatre chiffres.
  await p.waitForFunction(() => window.etat.fini, null, { timeout: 150000 }); await p.waitForTimeout(300); await p.screenshot({ path: dir + '/handball-4-signal.png' });
  const chiffres = await p.waitForSelector('.pj-fin-ch', { timeout: 6000 }).then(async h => { await p.waitForTimeout(500); await p.screenshot({ path: dir + '/handball-4-tableau.png' }); return h.evaluate(d => [...d.children].map(c => c.innerText.replace(/\s+/g, ' '))); }).catch(() => null);
  const souris = await fin(p), etatSouris = await etat(p), vibrations = await p.evaluate(() => window.vibs); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 2. Au clavier : Espace tenu puis relâché, flèches pour viser.
  await lancer(p, 25, 7); await p.mouse.move(2, 2);
  await joueur(p, 'clavier');
  await p.waitForFunction(() => window.etat.phase === 'air' && window.etat.tp > 0.5, null, { timeout: 20000 }); await p.screenshot({ path: dir + '/handball-5-clavier.png' });
  const clavier = await fin(p), etatClavier = await etat(p); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 3. Marteler sans regarder : presque rien ne doit rapporter.
  await lancer(p, 20, 11); await joueur(p, 'mouse', true);
  const martele = await fin(p), etatMartele = await etat(p); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 4. Les fautes : ne pas sauter (marcher), puis sauter sans relâcher (retombé ballon en main).
  await lancer(p, 9, 3); await p.waitForFunction(() => window.etat.phase === 'fiche' && window.etat.tp > 0.9); await p.keyboard.press(' ');
  await p.waitForFunction(() => window.etat.phase === 'verdict', null, { timeout: 20000 }); await p.waitForTimeout(250); await p.screenshot({ path: dir + '/handball-5-marcher.png' });
  const marcher = await p.evaluate(() => window.etat.res.type);
  await p.waitForFunction(() => window.etat.phase === 'elan' && window.etat.tp >= 1.2, null, { timeout: 20000 }); await p.keyboard.down(' ');
  await p.waitForFunction(() => window.etat.phase === 'verdict', null, { timeout: 20000 }); await p.keyboard.up(' '); await p.waitForTimeout(250); await p.screenshot({ path: dir + '/handball-5-retombe.png' });
  const retombe = await p.evaluate(() => window.etat.res.type);
  const fautes = [marcher, retombe, await fin(p)];
  // 5. Arrêt en cours de partie, pendant le signal de fin, puis pendant le tableau final : plus rien ne doit arriver ensuite.
  await lancer(p, 6); await p.waitForTimeout(500); await p.evaluate(() => window.stop()); await p.waitForTimeout(8500);
  const apresArret = await p.evaluate(() => window.fois);
  await lancer(p, 2); await joueur(p, 'mouse', true); await p.waitForFunction(() => window.etat.fini, null, { timeout: 30000 }); await p.evaluate(() => cancelAnimationFrame(window.auto)); await p.waitForTimeout(300); await p.evaluate(() => window.stop()); await p.waitForTimeout(5500);
  const apresArretSignal = await p.evaluate(() => window.fois);
  await lancer(p, 2); await joueur(p, 'mouse', true); await p.waitForSelector('.pj-fin', { timeout: 30000 }); await p.evaluate(() => cancelAnimationFrame(window.auto)); await p.evaluate(() => window.stop()); await p.waitForTimeout(5000);
  const apresArretTableau = [await p.evaluate(() => window.fois), await p.locator('.pj-fin').count()];
  // 6. Téléphone de 320 px, au doigt, mouvements réduits : le joueur automatique.
  const tel = await ouvrir({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }, 296);
  await lancer(tel, 30, 5); await tel.waitForTimeout(1100); await tel.screenshot({ path: dir + '/handball-6-telephone-320-fiche.png' });
  await joueur(tel, 'touch');
  await tel.waitForFunction(() => window.etat.phase === 'air' && window.etat.tp > 0.5, null, { timeout: 20000 }); await tel.screenshot({ path: dir + '/handball-6-telephone-320-suspension.png' });
  await tel.waitForFunction(() => window.etat.phase === 'verdict' && window.etat.tp > 0.2, null, { timeout: 20000 }); await tel.screenshot({ path: dir + '/handball-6-telephone-320-verdict.png' });
  const telephone = [await fin(tel), await tel.evaluate(() => document.documentElement.scrollWidth), await etat(tel)];
  // 7. Largeur PC, sans jouer : la fiche finit par lancer le chrono d'office ; la note et le score brut doivent être 0.
  const pc = await ouvrir({ viewport: { width: 1280, height: 800 } }, 640);
  await lancer(pc, 5); await pc.waitForTimeout(2500); await pc.screenshot({ path: dir + '/handball-7-pc.png' });
  const pcSansJouer = await fin(pc);
  await lancer(pc, 20, 9); await joueur(pc, 'mouse'); await pc.waitForFunction(() => window.etat.phase === 'air' && window.etat.tp > 0.5, null, { timeout: 20000 }); await pc.screenshot({ path: dir + '/handball-7-pc-suspension.png' });
  const pcJoue = await fin(pc);
  console.log(JSON.stringify({ souris, chiffres, etatSouris, vibrations, chronoEnPause, sautApresClic, viseApresGlisse, volApresRelache, capturesEnJeu: Object.keys(vues), clavier, etatClavier, martele, etatMartele, fautes, telephone, pcSansJouer, pcJoue, appelsApresArret: apresArret, appelsApresArretPendantLeSignal: apresArretSignal, appelsApresArretPendantLeTableau: apresArretTableau, erreurs: errs }, null, 1));
  await b.close();
})();
