// Aperçu du 100 mètres bain-marie hors du site : courses automatiques dans Chromium (souris, clavier, doigt), avec captures.
// Usage : node outils/essai-natation.js <dossier de captures>
const { chromium } = require('playwright');
const fs = require('fs');
const repo = require('path').join(__dirname, '..'), dir = require('path').resolve(process.argv[2] || '.');
fs.mkdirSync(dir, { recursive: true });
const ff = (fs.readFileSync(repo + '/index.html', 'utf8').match(/@font-face\{[^}]*\}/g) || []).join('').replace(/url\(fonts\//g, 'url(file://' + repo + '/fonts/');
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${ff}body{margin:0;padding:12px;background:#EC7739;font-family:"Bricolage Grotesque",sans-serif}#z{width:366px}.pj-cv{display:block;border:3px solid #26076D;border-radius:14px;touch-action:none}</style><div id="z"></div><script src="file://${repo}/jeux.js"></script>`;
(async () => {
  fs.writeFileSync(dir + '/natation.html', html);
  const b = await chromium.launch();
  const errs = [];
  const ouvrir = async (opt, largeur) => {
    const p = await b.newPage(opt);
    p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto('file://' + dir + '/natation.html');
    await p.evaluate(l => { if (l) document.querySelector('#z').style.width = l + 'px'; return document.fonts.ready; }, largeur);
    return p;
  };
  // espion : le jeu confie son état au banc, qui s'en sert pour jouer comme un joueur appliqué. Le témoin de vibration compte les appels.
  const lancer = (p, duree) => p.evaluate(d => { window.fin = null; window.fois = 0; window.vibs = window.vibs || {}; window.PharmacoVibre = n => { window.vibs[n] = (window.vibs[n] || 0) + 1; }; window.stop = PharmacoJeux.natation(document.querySelector('#z'), { duree: d, graine: 4242, espion: s => { window.etat = s; }, onFin: (n, t, brut, ch) => { window.fois++; window.fin = [n, t, brut, ch]; } }); }, duree);
  const fin = async p => { await p.waitForFunction(() => window.fin, null, { timeout: 200000 }); return p.evaluate(() => window.fin); };
  // Un joueur automatique, par de vrais évènements du navigateur (pointeur ou clavier). Il plonge au bip, reprend la nage quand la coulée
  // retombe dans le vert, nage un bras après l'autre dans le vert, garde l'appui au troisième coup pour respirer, lance la culbute et la
  // touche à bonne distance du mur. marteler : il touche à gauche et à droite sans regarder.
  const joueur = (p, type, marteler) => p.evaluate(([type, marteler]) => {
    const J = PharmacoJeux._coeur, R = J.REGL_NATATION, c = () => document.querySelector('.pj-cv');
    const tenu = [0, 0]; let suivant = 0;
    const pt = (t, cote) => { const r = c().getBoundingClientRect(); c().dispatchEvent(new PointerEvent(t, { pointerId: type === 'touch' ? 5 + cote : 1, pointerType: type, button: 0, buttons: t === 'pointerdown' ? 1 : 0, clientX: r.left + r.width * (cote ? 0.8 : 0.2), clientY: r.top + r.height * 0.8, bubbles: true, cancelable: true })); };
    const touche = (t, cote) => window.dispatchEvent(new KeyboardEvent(t, { key: cote ? 'ArrowRight' : 'ArrowLeft', bubbles: true, cancelable: true }));
    const haut = cote => { if (!tenu[cote]) return; tenu[cote] = 0; if (type === 'clavier') touche('keyup', cote); else pt('pointerup', cote); };
    const bas = (cote, duree) => { if (type === 'mouse') { haut(0); haut(1); } else haut(cote); tenu[cote] = performance.now() / 1000 + duree; window.gestes++; if (type === 'clavier') touche('keydown', cote); else pt('pointerdown', cote); };
    cancelAnimationFrame(window.auto); window.gestes = 0;
    const tour = () => {
      window.auto = requestAnimationFrame(tour);
      const s = window.etat, h = performance.now() / 1000; if (!s) return;
      for (const k of [0, 1]) if (tenu[k] && (h >= tenu[k] || s.fini)) haut(k);
      if (s.fini) return;
      const autre = s.bras === 0 ? 1 : 0;
      if (marteler) { if (h >= suivant) { bas(Math.random() < 0.5 ? 0 : 1, Math.random() < 0.3 ? 0.4 : 0.06); suivant = h + 0.1 + Math.random() * 0.5; } return; }
      if (s.phase === 'fiche') { if (s.tp > R.ficheMin + 0.2 && h >= suivant) { bas(0, 0.05); suivant = h + 0.6; } return; }
      if (s.phase === 'marques') { if (s.parti && s.tm - s.signal > 0.2) bas(0, 0.05); return; }
      if (s.phase === 'coulee') { if (s.sousT >= R.couleeMin && s.v <= 2.1) bas(autre, 0.05); return; }
      if (s.phase !== 'nage') return;
      const dm = R.bassin - s.d;
      if (dm < R.zone) { if (dm <= 1.15) bas(autre, 0.05); return; }
      if (s.c / R.cycle >= 0.9) bas(autre, s.depuisResp + 1 >= 3 || s.o2 < 30 ? R.respT + 0.12 : 0.05);
    };
    tour();
  }, [type, !!marteler]);
  const etat = p => p.evaluate(() => { const s = window.etat, J = PharmacoJeux._coeur; return { points: Math.round(s.pts), metres: Math.round(J.distNa(s)), arrivee: s.arrivee, temps: +s.tA.toFixed(2), place: s.place, reaction: s.reac === null ? null : +s.reac.toFixed(2), faux: s.faux, coups: s.coups, parfaits: Math.round(100 * s.parfaits / Math.max(1, s.coups)) + ' %', memeBras: s.memes, souffles: s.resp + ' dont ' + s.trois + ' au troisième coup', tasses: s.tasses, chocs: s.chocs, culbutes: s.culs.map(k => (k.parfaite ? 'parfaite' : k.choc ? 'choc' : 'moyenne') + ' à ' + k.dm.toFixed(2) + ' m'), coulees: s.coulees.map(k => (k.belle ? 'belle' : k.tot ? 'tôt' : 'tard') + ' à ' + k.v.toFixed(2) + ' m/s'), comboMax: s.comboMax, gestes: s.gestes, touchers: window.gestes }; });
  // 0. Le cœur seul, dans la page : un coup précipité rend moins qu'un coup parfait, le même bras presque rien ; garder l'appui rend de
  //    l'air ; à bout de souffle les bras rendent moins ; un toucher avant le bip coûte deux secondes ; la barrière arrête la course.
  const p = await ouvrir({ viewport: { width: 390, height: 580 }, deviceScaleFactor: 2 });
  const coeur = await p.evaluate(() => {
    const J = PharmacoJeux._coeur, R = J.REGL_NATATION, pas = (s, t) => { for (let i = 0; i < 120 * t; i++) J.pasNatation(s, 1 / 120, 90); };
    const nage = () => { const s = J.creerNatation(1); s.phase = 'nage'; s.D = 90; s.d = 8; s.v = 1.6; s.bras = 0; return s; };
    const gain = (u, cote, o2) => { const s = nage(); s.c = u * R.cycle; if (o2 !== undefined) s.o2 = o2; J.appuiNatation(s, cote); return +(s.v - 1.6).toFixed(2); };
    const air = tenir => { const s = nage(); s.o2 = 50; s.c = R.cycle; J.appuiNatation(s, 1); if (!tenir) J.relacheNatation(s, 1); pas(s, 0.4); return Math.round(s.o2); };
    const f = J.creerNatation(1); f.tp = 1; J.appuiNatation(f, 0); pas(f, 0.6); J.appuiNatation(f, 0);
    const t = J.creerNatation(1); t.tp = 1; J.appuiNatation(t, 0); for (let i = 0; i < 120 * 4; i++) J.pasNatation(t, 1 / 120, 3);
    const z = J.creerNatation(1); z.tp = 20; pas(z, 30);
    return { gainPrecipiteParfaitMemeBras: [gain(0.3, 1), gain(1, 1), gain(1, 0)], gainABoutDeSouffle: gain(1, 1, 5), airSansTenirPuisEnTenant: [air(false), air(true)], fauxDepart: [f.faux, f.penal, f.phase], barriere: [t.fini, t.arrivee], sansJouer: [z.fini || z.phase, J.brutNatation(z), J.noteNatation(z)] };
  });
  // 1. Téléphone large, à la souris : un vrai clic fait monter sur le plot, un clic avant le bip est un faux départ, puis le joueur
  //    automatique nage toute l'épreuve.
  await lancer(p, 90);
  await p.waitForTimeout(1100); await p.screenshot({ path: dir + '/natation-1-fiche.png' });
  const chronoEnPause = await p.evaluate(() => [window.etat.phase, window.etat.t]);
  const bx = await p.locator('.pj-cv').boundingBox();
  await p.mouse.click(bx.x + bx.width * 0.3, bx.y + bx.height * 0.7); await p.waitForTimeout(600);
  const apresClic = await p.evaluate(() => [window.etat.phase, window.etat.faux]);
  await p.screenshot({ path: dir + '/natation-2-marques.png' });
  await p.mouse.click(bx.x + bx.width * 0.7, bx.y + bx.height * 0.7, { button: 'right' }); await p.waitForTimeout(150);
  const fauxDepart = await p.evaluate(() => [window.etat.phase, window.etat.faux, window.etat.penal]);
  await joueur(p, 'mouse');
  const vues = {};
  for (let i = 0; i < 30000 && Object.keys(vues).length < 15; i++) {
    const v = await p.evaluate(() => { const s = window.etat, J = PharmacoJeux._coeur, R = J.REGL_NATATION; if (window.fin || s.fini) return 'fin'; const dm = R.bassin - s.d, j = s.journal[s.journal.length - 1], frais = j && s.t - j.t > 0.1 && s.t - j.t < 0.45;
      return s.phase === 'marques' ? (s.parti ? 'bip' : '') : s.phase === 'vol' ? (s.minuteur < 0.3 ? 'plongeon' : '') : s.phase === 'coulee' ? (s.L === 0 && s.sousT > 0.5 ? 'coulee-depart' : s.L === 1 && s.sousT > 0.6 ? 'coulee-retour' : '') : s.phase === 'culbute' ? (s.minuteur < s.cul.duree * 0.5 ? 'culbute' : '') : s.phase === 'allonge' ? 'allonge' :
        s.phase === 'nage' ? (s.tete ? 'souffle-' + (s.L % 2 ? 'retour' : 'aller') : dm < R.zone ? 'zone-' + (s.L === 3 ? 'touche' : 'culbute') : dm < 6 && dm > 4.6 ? 'fanions' : s.combo >= 8 && frais && j.type === 'geste' ? 'combo' : s.L === 1 && s.d > 12 && s.d < 13 ? 'nage-retour' : s.L === 0 && s.d > 9 && s.c > 0.15 && s.c < 0.25 ? 'nage-aller' : '') : ''; });
    if (v === 'fin') break;
    if (v && !vues[v]) { vues[v] = 1; await p.screenshot({ path: dir + '/natation-2-' + v + '.png' }); }
    await p.waitForTimeout(10);
  }
  // Le signal de fin du jeu, puis le tableau final commun et ses quatre chiffres.
  await p.waitForFunction(() => window.etat.fini, null, { timeout: 200000 }); await p.waitForTimeout(300); await p.screenshot({ path: dir + '/natation-3-signal.png' });
  const chiffres = await p.waitForSelector('.pj-fin-ch', { timeout: 6000 }).then(async h => { await p.waitForTimeout(500); await p.screenshot({ path: dir + '/natation-3-tableau.png' }); return h.evaluate(d => [...d.children].map(c => c.innerText.replace(/\s+/g, ' '))); }).catch(() => null);
  const souris = await fin(p), etatSouris = await etat(p), vibrations = await p.evaluate(() => window.vibs); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 2. Au clavier : flèches gauche et droite. Le banc vide la réserve d'air pour voir la tasse, puis pose le nageur contre le mur pour
  //    voir le choc (culbute oubliée).
  await lancer(p, 40); await p.mouse.move(2, 2); await joueur(p, 'clavier');
  await p.waitForFunction(() => window.etat.phase === 'nage' && window.etat.d > 8, null, { timeout: 30000 }); await p.screenshot({ path: dir + '/natation-4-clavier.png' });
  await p.evaluate(() => { cancelAnimationFrame(window.auto); window.etat.o2 = 0.5; }); await p.waitForFunction(() => window.etat.phase === 'tasse' && window.etat.minuteur < 1.2, null, { timeout: 10000 }); await p.screenshot({ path: dir + '/natation-4-tasse.png' });
  await p.waitForFunction(() => window.etat.phase === 'nage', null, { timeout: 10000 }); await p.evaluate(() => { window.etat.d = 24.4; window.etat.v = 1.2; window.etat.o2 = 80; });
  await p.waitForFunction(() => window.etat.phase === 'culbute' && window.etat.minuteur < 1.1, null, { timeout: 10000 }); await p.screenshot({ path: dir + '/natation-4-choc.png' });
  await joueur(p, 'clavier');
  const clavier = await fin(p), etatClavier = await etat(p); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 3. Toucher à gauche et à droite sans regarder.
  await lancer(p, 30); await joueur(p, 'mouse', true);
  const martele = await fin(p), etatMartele = await etat(p); await p.evaluate(() => cancelAnimationFrame(window.auto));
  // 4. Arrêt en cours de partie, pendant le signal de fin, puis pendant le tableau final : plus rien ne doit arriver ensuite.
  await lancer(p, 8); await joueur(p, 'mouse'); await p.waitForFunction(() => window.etat.t > 1.5, null, { timeout: 20000 }); await p.evaluate(() => { cancelAnimationFrame(window.auto); window.stop(); }); await p.waitForTimeout(11500);
  const apresArret = await p.evaluate(() => window.fois);
  await lancer(p, 3); await joueur(p, 'mouse'); await p.waitForFunction(() => window.etat.fini, null, { timeout: 30000 }); await p.evaluate(() => cancelAnimationFrame(window.auto)); await p.waitForTimeout(300); await p.evaluate(() => window.stop()); await p.waitForTimeout(5500);
  const apresArretSignal = await p.evaluate(() => window.fois);
  await lancer(p, 3); await joueur(p, 'mouse'); await p.waitForSelector('.pj-fin', { timeout: 30000 }); await p.evaluate(() => cancelAnimationFrame(window.auto)); await p.evaluate(() => window.stop()); await p.waitForTimeout(5000);
  const apresArretTableau = [await p.evaluate(() => window.fois), await p.locator('.pj-fin').count()];
  // 5. Téléphone de 320 px, au doigt (deux pouces), mouvements réduits : la course jusqu'au deuxième virage.
  const tel = await ouvrir({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce' }, 296);
  await lancer(tel, 45); await tel.waitForTimeout(1100); await tel.screenshot({ path: dir + '/natation-5-telephone-320-fiche.png' });
  await joueur(tel, 'touch');
  await tel.waitForFunction(() => window.etat.phase === 'coulee' && window.etat.sousT > 0.6, null, { timeout: 40000 }); await tel.screenshot({ path: dir + '/natation-5-telephone-320-coulee.png' });
  await tel.waitForFunction(() => window.etat.phase === 'nage' && window.etat.d > 10 && window.etat.tete, null, { timeout: 40000 }); await tel.screenshot({ path: dir + '/natation-5-telephone-320-nage.png' });
  await tel.waitForFunction(() => window.etat.phase === 'nage' && window.etat.d > 23.2, null, { timeout: 40000 }); await tel.screenshot({ path: dir + '/natation-5-telephone-320-mur.png' });
  await tel.waitForFunction(() => window.etat.L === 1 && window.etat.phase === 'nage' && window.etat.d > 6, null, { timeout: 40000 }); await tel.screenshot({ path: dir + '/natation-5-telephone-320-retour.png' });
  const telephone = [await fin(tel), await tel.evaluate(() => document.documentElement.scrollWidth), await etat(tel)];
  // 6. Largeur PC, sans jouer : le nageur monte sur le plot d'office, plonge d'office, et ne nage pas ; la note et le score brut doivent être 0.
  const pc = await ouvrir({ viewport: { width: 1280, height: 800 } }, 640);
  await lancer(pc, 5); await pc.waitForTimeout(2500); await pc.screenshot({ path: dir + '/natation-6-pc-fiche.png' });
  await pc.evaluate(() => { window.etat.tp = 11.5; });
  const pcSansJouer = (await fin(pc)).slice(0, 3);
  await lancer(pc, 60); await joueur(pc, 'mouse'); await pc.waitForFunction(() => window.etat.phase === 'nage' && window.etat.d > 12, null, { timeout: 40000 }); await pc.screenshot({ path: dir + '/natation-6-pc-nage.png' });
  await pc.waitForFunction(() => window.etat.L === 1 && window.etat.phase === 'coulee' && window.etat.sousT > 0.5, null, { timeout: 40000 }); await pc.screenshot({ path: dir + '/natation-6-pc-coulee.png' });
  const pcJoue = [(await fin(pc)).slice(0, 3), await etat(pc)];
  console.log(JSON.stringify({ coeur, souris, chiffres, etatSouris, vibrations, chronoEnPause, apresClic, fauxDepart, capturesEnJeu: Object.keys(vues), clavier: clavier.slice(0, 3), etatClavier, martele: martele.slice(0, 3), etatMartele, telephone, pcSansJouer, pcJoue, appelsApresArret: apresArret, appelsApresArretPendantLeSignal: apresArretSignal, appelsApresArretPendantLeTableau: apresArretTableau, erreurs: errs }, null, 1));
  await b.close();
})();
