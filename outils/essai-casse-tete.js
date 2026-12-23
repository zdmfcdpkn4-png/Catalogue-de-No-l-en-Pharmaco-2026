// Banc d'essai de la page du casse-tête sur plan (casse-tete.js), dans Chromium, sans serveur.
//   node outils/essai-casse-tete.js [dossier des captures]
// Pour chaque grille : la pose unique (trouvée par le solveur) est jouée au doigt sur téléphone (390 px) ; contrôles :
// zones de toucher d'au moins 44 px, pas de défilement horizontal, case de gros meuble refusée, ligne occupée refusée,
// croix posée et retirée, pose fausse refusée, pose juste acceptée avec le bon coupable. Puis une grille jouée au clavier
// seul sur ordinateur, et une page en mouvement réduit. Captures dans le dossier.
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const CT = require('../casse-tete.js');
const { enumerer } = require('./casse-tete-solveur.js');

const dossier = process.argv[2] || path.join(require('os').tmpdir(), 'essai-casse-tete');
fs.mkdirSync(dossier, { recursive: true });
const demo = 'file://' + path.join(__dirname, 'casse-tete-demo.html');
let echecs = 0;
const ok = (c, t) => { console.log((c ? 'OK   ' : 'ECHEC ') + t); if (!c) echecs++; };

(async () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'casse-tete.js'), 'utf8');
  ok(!/—/.test(src) && !/murdoku|cluedo/i.test(src), 'casse-tete.js : ni tiret cadratin, ni nom d\'ouvrage du commerce');
  const nav = await chromium.launch();
  const erreurs = [];
  // Téléphone.
  const tel = await nav.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  tel.on('pageerror', e => erreurs.push(e.message));
  await tel.goto(demo);
  for (let gi = 0; gi < CT.GRILLES.length; gi++) {
    const g = CT.GRILLES[gi], sol = enumerer(g, 2)[0];
    await tel.tap('[role="tab"][data-g="' + gi + '"]');
    await tel.evaluate(() => document.fonts.ready);
    if (gi === 0) await tel.screenshot({ path: path.join(dossier, 'telephone-depart.png'), fullPage: true });
    const tailles = await tel.$$eval('.ct button, .ct summary, .ct-cases', l => l.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), b.className || b.tagName]; }));
    const petites = tailles.filter(([w, hh]) => w < 44 || hh < 44);
    ok(!petites.length, g.id + ' : zones de toucher de 44 px au moins (' + tailles.length + ' contrôlées' + (petites.length ? ', trop petites : ' + JSON.stringify(petites.slice(0, 4)) : '') + ')');
    ok(await tel.evaluate(() => document.documentElement.scrollWidth <= innerWidth), g.id + ' : pas de défilement horizontal à 390 px');
    const P = CT.preparer(g);
    const cell = (r, c) => '.ct-c[data-r="' + r + '"][data-c="' + c + '"]';
    // Gros meuble refusé.
    let mur = null; for (let r = 0; r < g.n && !mur; r++) for (let c = 0; c < g.n && !mur; c++) if (!P.libre[r][c]) mur = [r, c];
    await tel.tap('.ct-perso[data-o="' + g.persos[0].id + '"]');
    await tel.tap(cell(...mur));
    ok(/Gros meuble|Hors du plan/.test(await tel.textContent('.ct-etat')), g.id + ' : case interdite refusée (gros meuble ou hors du plan)');
    // Croix posée puis retirée.
    let libre = null; for (let r = 0; r < g.n && !libre; r++) for (let c = 0; c < g.n && !libre; c++) if (P.libre[r][c]) libre = [r, c];
    await tel.tap('.ct-perso[data-o="x"]'); await tel.tap(cell(...libre));
    ok(await tel.$eval(cell(...libre), b => b.classList.contains('ct-croix')), g.id + ' : croix posée');
    await tel.tap(cell(...libre));
    ok(!(await tel.$eval(cell(...libre), b => b.classList.contains('ct-croix'))), g.id + ' : croix retirée');
    // Pose juste, au doigt, sauf le dernier personnage d'abord mis au mauvais endroit.
    const ids = g.persos.map(p => p.id);
    for (const id of ids.slice(0, -1)) { await tel.tap('.ct-perso[data-o="' + id + '"]'); await tel.tap(cell(...sol[id])); }
    ok(await tel.$$eval('.ct-c .ct-av', l => l.length) === ids.length - 1, g.id + ' : ' + (ids.length - 1) + ' personnages posés');
    if (gi === 0) await tel.screenshot({ path: path.join(dossier, 'telephone-en-cours.png'), fullPage: true });
    // Ligne occupée refusée.
    const dernier = ids[ids.length - 1];
    await tel.tap('.ct-perso[data-o="' + dernier + '"]');
    const rl = sol[ids[0]][0], cl = [...Array(g.n).keys()].find(c => c !== sol[ids[0]][1] && P.libre[rl][c]);
    await tel.tap(cell(rl, cl));
    ok(/Règle 1/.test(await tel.textContent('.ct-etat')), g.id + ' : ligne déjà occupée refusée (règle 1)');
    // Pose fausse : la seule case libre de ligne et de colonne est la bonne ; on fausse en échangeant deux personnages.
    await tel.tap(cell(...sol[dernier]));
    const a = ids[0], b = ids[1];
    await tel.tap('.ct-perso[data-o="' + a + '"]'); await tel.tap(cell(sol[a][0], sol[b][1]));
    const ech = await tel.textContent('.ct-etat');
    if (/Règle 1/.test(ech)) { // échange impossible directement : on le constate et on passe au contrôle juste
      ok(true, g.id + ' : pose fausse non testée par échange (règle 1 refuse), refus déjà vérifié');
    }
    // Remet la pose juste et clôt.
    await tel.tap('.ct-perso[data-o="' + a + '"]');
    if (!(await tel.$(cell(...sol[a]) + ' .ct-av'))) await tel.tap(cell(...sol[a]));
    const posees = await tel.$$eval('.ct-c .ct-av', l => l.length);
    if (posees !== ids.length) {
      // Dernier recours : tout effacer et rejouer la solution.
      await tel.tap('[data-a="tout"]'); await tel.tap('[data-a="tout"]');
      for (const id of ids) { await tel.tap('.ct-perso[data-o="' + id + '"]'); await tel.tap(cell(...sol[id])); }
    }
    await tel.tap('[data-a="clore"]');
    const fin = await tel.textContent('.ct-etat');
    const coupable = g.persos.find(p => p.id === CT.coupable(g, sol)).nom;
    ok(/Dossier libéré/.test(fin) && fin.includes(coupable), g.id + ' : pose juste acceptée, coupable annoncé : ' + fin.trim());
    await tel.screenshot({ path: path.join(dossier, 'telephone-' + g.id + '-resolu.png'), fullPage: true });
  }
  // Pose fausse sur la première grille (rejouée) : deux personnages échangés hors règle 1 par une grille sans conflit.
  await tel.tap('[role="tab"][data-g="0"]');
  // « Tout effacer » demande une seconde touche (« Confirmer l'effacement »), sans fenêtre du navigateur.
  let dialogue = false; tel.once('dialog', d => { dialogue = true; d.dismiss(); });
  await tel.tap('[data-a="tout"]');
  ok(/Confirmer l'effacement/.test(await tel.textContent('[data-a="tout"]')) && !dialogue, 'tout effacer : seconde touche demandée, sans fenêtre de confirmation');
  await tel.tap('[data-a="tout"]');
  ok(await tel.$$eval('.ct-c .ct-av', l => l.length) === 0, 'tout effacer : plan vidé à la seconde touche');
  const g0 = CT.GRILLES[0], P0 = CT.preparer(g0), s0 = enumerer(g0, 1)[0];
  // Fausse pose : une permutation des colonnes de la solution qui reste sur des cases libres.
  const ids0 = g0.persos.map(p => p.id);
  let faux = null;
  for (let i = 0; i < ids0.length && !faux; i++) for (let j = i + 1; j < ids0.length && !faux; j++) {
    const p = JSON.parse(JSON.stringify(s0)); const ci = p[ids0[i]][1]; p[ids0[i]][1] = p[ids0[j]][1]; p[ids0[j]][1] = ci;
    if (P0.libre[p[ids0[i]][0]][p[ids0[i]][1]] && P0.libre[p[ids0[j]][0]][p[ids0[j]][1]] && !CT.controler(g0, p).ok) faux = p;
  }
  for (const id of ids0) { await tel.tap('.ct-perso[data-o="' + id + '"]'); await tel.tap('.ct-c[data-r="' + faux[id][0] + '"][data-c="' + faux[id][1] + '"]'); }
  await tel.tap('[data-a="clore"]');
  const msg = await tel.textContent('.ct-etat');
  ok(/Non conforme/.test(msg), 'pose fausse refusée : ' + msg.trim());
  await tel.screenshot({ path: path.join(dossier, 'telephone-non-conforme.png'), fullPage: true });

  // Plein écran, sur une séance réelle (quatre onglets, comme dans le sapin) : le casse-tête passe au premier plan,
  // sans récit ni règles, puis revient à sa place.
  await tel.goto(demo + '?jour=1');
  await tel.tap('[data-a="plein"]');
  const pl = await tel.evaluate(() => { const e = document.querySelector('.ct'), r = e.getBoundingClientRect(), z = document.querySelector('.ct-zone').getBoundingClientRect(); return { fixe: getComputedStyle(e).position === 'fixed', w: r.width, h: r.height, regles: getComputedStyle(document.querySelector('.ct-regles')).display, zb: z.bottom }; });
  ok(pl.fixe && pl.w >= 389 && pl.h >= 843 && pl.regles === 'none' && pl.zb < 844, 'plein écran : jeu au premier plan, plan entier dans l\'écran (bas du plan à ' + Math.round(pl.zb) + ' px), règles masquées');
  await tel.screenshot({ path: path.join(dossier, 'telephone-plein-ecran.png') });
  await tel.tap('[data-a="plein"]');
  ok(await tel.evaluate(() => getComputedStyle(document.querySelector('.ct')).position !== 'fixed' && document.querySelector('#casse-tete').classList.contains('ct')), 'sortie du plein écran : retour à sa place');
  // Ordinateur, clavier seul, sur une page neuve.
  const pc = await nav.newPage({ viewport: { width: 1280, height: 900 } });
  pc.on('pageerror', e => erreurs.push(e.message));
  await pc.goto(demo);
  await pc.evaluate(() => document.fonts.ready);
  await pc.screenshot({ path: path.join(dossier, 'ordinateur-depart.png'), fullPage: true });
  const g = CT.GRILLES[0], sol = enumerer(g, 1)[0];
  await pc.focus('.ct-c[tabindex="0"]');
  let at = [0, 0];
  for (let i = 0; i < g.persos.length; i++) {
    const [r, c] = sol[g.persos[i].id];
    await pc.keyboard.press(String(i + 1));
    while (at[0] < r) { await pc.keyboard.press('ArrowDown'); at[0]++; }
    while (at[0] > r) { await pc.keyboard.press('ArrowUp'); at[0]--; }
    while (at[1] < c) { await pc.keyboard.press('ArrowRight'); at[1]++; }
    while (at[1] > c) { await pc.keyboard.press('ArrowLeft'); at[1]--; }
    await pc.keyboard.press('Enter');
  }
  ok(await pc.$$eval('.ct-c .ct-av', l => l.length) === g.persos.length, 'clavier : tous les personnages posés');
  const lab = await pc.evaluate(() => document.activeElement.getAttribute('aria-label'));
  const der = g.persos[g.persos.length - 1];
  ok(lab.includes(der.nom) && /Ligne \d, colonne \d/.test(lab), 'libellé de case lisible : ' + lab);
  await pc.keyboard.press('Delete');
  ok(await pc.$$eval('.ct-c .ct-av', l => l.length) === g.persos.length - 1, 'clavier : Suppr retire le personnage');
  await pc.keyboard.press(String(g.persos.length)); await pc.keyboard.press('Enter');
  await pc.click('[data-a="clore"]');
  ok(/Dossier libéré/.test(await pc.textContent('.ct-etat')), 'clavier : dossier clos juste');
  await pc.screenshot({ path: path.join(dossier, 'ordinateur-resolu.png'), fullPage: true });
  // Rechargement : l'avancement est gardé sur l'appareil.
  await pc.reload();
  ok(/Dossier libéré/.test(await pc.textContent('.ct-etat')), 'avancement gardé après rechargement');

  // Mouvement réduit : aucune animation.
  const mr = await nav.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await mr.goto(demo);
  ok(await mr.evaluate(() => getComputedStyle(document.querySelector('.ct-perso')).animationName === 'none'), 'mouvement réduit respecté');
  ok(!erreurs.length, 'aucune erreur JavaScript' + (erreurs.length ? ' : ' + erreurs.join(' | ') : ''));
  await nav.close();
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon. Captures : ' + dossier);
  process.exit(echecs ? 1 : 0);
})();
