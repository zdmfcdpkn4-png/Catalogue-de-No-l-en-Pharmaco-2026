// Banc d'essai du bloc d'enquête des brigades (enquete.js), sans serveur : un faux serveur vit dans la page.
// Tout est factice ici (titre, fiches, énigmes) : le vrai scénario reste dans la banque chiffrée du serveur.
//   node outils/essai-enquete.js [dossier des captures]
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const dossier = process.argv[2] || path.join(require('os').tmpdir(), 'essai-enquete');
fs.mkdirSync(dossier, { recursive: true });
const racine = path.join(__dirname, '..');
let echecs = 0;
const ok = (cond, texte) => { console.log((cond ? 'OK   ' : 'ECHEC ') + texte); if (!cond) echecs++; };

(async () => {
  const source = fs.readFileSync(path.join(racine, 'enquete.js'), 'utf8');
  // Le fichier ne doit porter aucun texte du scénario : ni constante de titre ou de fiches, ni nom propre entre guillemets.
  ok(!/const (CRIME|FICHES|TITRE)\b/.test(source) && !/nom: "/.test(source) && !/\u2014/.test(source), 'enquete.js ne déclare ni titre, ni fiche, ni tiret cadratin');

  // La notice reprend les classes de la notice des Pharmacogames : leurs règles sont lues dans enigme.js, les couleurs
  // du site (variables de index.html) sont remplacées par des valeurs d'essai.
  const regles = fs.readFileSync(path.join(racine, 'enigme.js'), 'utf8').split('\n').filter(l => /^\.eg-(notice|bd|panel\{)/.test(l) || /^@media.*\.eg-(bd|notice)/.test(l)).join('\n').replace(/\\\\/g, '\\');
  const habit = ':root{--surface:#FFFBF2;--on-surface:#26076D;--line:#26076D;--shadow:#26076D;--mu:#F3D95B;--muted:#5B4A8A}' + regles;
  ok(/\.eg-bd\{[^}]*overflow-x:auto/.test(regles) && /\.eg-notice>summary/.test(regles), 'enigme.js porte bien les styles de la notice que le bloc réutilise');
  const nav = await chromium.launch();
  const page = await nav.newPage({ viewport: { width: 390, height: 844 } });
  const erreurs = [];
  page.on('pageerror', e => erreurs.push(e.message));
  await page.setContent('<!doctype html><html lang="fr"><meta charset="utf-8"><body style="margin:0;font-family:sans-serif"><section id="zone"></section></body></html>');
  await page.addStyleTag({ content: habit });
  await page.addScriptTag({ path: path.join(racine, 'enquete.js') });
  await page.evaluate(() => {
    const cats = ['Personnages', 'Lieux', 'Objets'];
    const fiches = []; cats.forEach((cat, c) => { for (let i = 1; i <= 6; i++) fiches.push({ id: 'f' + c + i, cat, nom: cat.slice(0, -1) + ' factice ' + i }); });
    const A = [{ n: 1, titre: 'Message factice', texte: 'Une surprise demain.' }, { n: 2, titre: 'Synopsis factice', texte: 'Le synopsis.' }, { n: 3, titre: 'Tableaux factices', texte: 'Voici la fiche.', fiche: true }];
    const S = window.S = {
      fiche: true, envois: [], A,
      Q: {
        titre: 'Affaire factice', fiction: true, points: 1, max: 30, amorces: A, fiches,
        enigmes: [
          { k: 1, jour: 4, etat: 'close', titre: 'Factice un', enonce: 'Énoncé factice un.', saisie: 'choix', options: ['A', 'B'], repondu: true, juste: true, resolue: true, revelation: 'Une carte factice sort du jeu.', elimine: 'f21' },
          { k: 2, jour: 5, etat: 'close', titre: 'Factice deux', enonce: 'Énoncé factice deux.', saisie: 'texte', repondu: true, juste: true, resolue: false, revelation: 'Un indice factice, donné d\'office.' },
          { k: 3, jour: 6, etat: 'ouverte', titre: 'Factice trois', enonce: 'Combien font 1 + 1 ?', saisie: 'choix', options: ['1', '2', '3'], repondu: false },
          { k: 4, jour: 7, etat: 'ouverte', titre: 'Factice quatre', enonce: 'Écrivez le nombre 7 en lettres.', saisie: 'texte', repondu: false },
          { k: 5, jour: 8, etat: 'avenir' },
        ],
        classement: [{ b: 0, points: 1 }, { b: 1, points: 2 }, { b: 2, points: 0 }],
      },
    };
    // Faux serveur : une réponse par membre, enregistrée sans dire si elle est juste.
    S.envoyer = async (k, reponse) => {
      S.envois.push([k, reponse]);
      const e = S.Q.enigmes.find(x => x.k === k);
      if (!e || e.etat !== 'ouverte') return { status: 403, j: { error: 'close' } };
      if (e.repondu) return { status: 409, j: { error: 'deja', enquete: S.Q } };
      e.repondu = true; e.reponse = reponse; e.deposes = 1;
      return { status: 200, j: { ok: true, enquete: S.Q } };
    };
    S.bloc = window.PharmacoEnquete.monter(document.getElementById('zone'), {
      envoyer: (k, r) => S.envoyer(k, r), peutRepondre: () => S.fiche, identifier: () => { S.demandeFiche = true; }, brigade: b => 'Brigade ' + (b + 1), mienne: () => 0,
    });
    S.bloc.maj(S.Q);
  });
  const txt = async sel => ((await page.locator(sel).first().textContent()) || '').replace(/\u00A0/g, ' ').trim();
  const zone = () => page.locator('#zone').innerText();

  ok((await txt('.enq-fic')) === 'Fiction' && (await txt('#zone h3')) === 'Affaire factice', 'titre et mention « Fiction » viennent du serveur');
  ok(await page.locator('#enqT1').innerText() === '2 énigmes à résoudre' && await page.locator('li[data-k="3"] [data-rep]').count() === 1, 'deux énigmes ouvertes à résoudre');
  ok(await page.locator('.enq-cols li').count() === 18 && await page.locator('.enq-cols h5').count() === 3, 'fiche de suivi : dix-huit fiches en trois colonnes, venues du serveur');
  ok(await page.locator('.enq-cols li.x').count() === 1 && (await txt('.enq-cols li.x')).includes('Objet factice 1'), 'fiche de suivi : la carte éliminée est cochée');
  ok((await txt('.enq-ind')).includes('donné d\'office'), 'carnet d\'indices : la révélation d\'office y figure');
  ok((await txt('details li[data-k="2"]')).includes('non acquise'), 'énigme close non acquise : dite comme telle, même si ma réponse était juste');
  ok((await txt('details li[data-k="1"]')).includes('acquise') && (await txt('details li[data-k="1"]')).includes('Votre réponse était juste'), 'énigme close acquise : majorité juste');
  ok(await page.locator('li[data-k="5"]').count() === 0 && (await txt('.enq-next')).includes('8 décembre'), 'énigme à venir : rien que sa date');
  await page.screenshot({ path: path.join(dossier, '1-accueil.png'), fullPage: true });

  // Répondre sans rien choisir : erreur, aucun envoi.
  await page.click('[data-rep="3"]');
  ok((await txt('li[data-k="3"] .enq-err')).includes('Choisissez'), 'réponse vide refusée par la page');
  await page.check('input[name="enq3"][value="0"]');
  await page.click('[data-rep="3"]');
  ok((await txt('li[data-k="3"] .enq-warn')).includes('réponse majoritaire') && (await txt('li[data-k="3"] .enq-warn')).includes('définitive'), 'avertissement avant le dépôt : réponse unique, majorité de la brigade');
  await page.screenshot({ path: path.join(dossier, '2-avertissement.png'), fullPage: true });
  await page.click('[data-non="3"]');
  ok((await page.evaluate(() => window.S.envois.length)) === 0, 'renoncer n\'envoie rien');
  // Dépôt confirmé : scellé, sans dire juste ou faux, plus de formulaire.
  await page.click('[data-rep="3"]');
  await page.click('[data-envoi="3"]');
  await page.waitForSelector('#enqT6');
  const t3 = await txt('li[data-k="3"]');
  ok(t3.includes('déposée et scellée') && t3.includes('« 1 »') && t3.includes('le 9 décembre') && !/juste|bonne|fausse/i.test(t3), 'après le dépôt : réponse rappelée, date du résultat, aucun indice sur sa justesse');
  ok(await page.locator('li[data-k="3"] [data-rep]').count() === 0 && await page.locator('#enqT1').innerText() === '1 énigme à résoudre', 'après le dépôt : plus de formulaire, l\'énigme passe en « réponses scellées »');
  ok(JSON.stringify(await page.evaluate(() => window.S.envois)) === '[[3,0]]', 'un choix part sous forme d\'indice entier');
  await page.fill('#enq4', ' Sept ');
  await page.click('[data-rep="4"]');
  await page.click('[data-envoi="4"]');
  await page.waitForFunction(() => document.querySelector('#enqT6').textContent.includes('2 réponses'));
  ok(JSON.stringify(await page.evaluate(() => window.S.envois[1])) === '[4,"Sept"]', 'un texte part tel que saisi, espaces de bord retirés');
  ok((await txt('.enq-pts')).includes('1 point'), 'aucun point avant la clôture');
  // Clôture de la 3 : majorité juste, la carte se coche.
  await page.evaluate(() => { const Q = window.S.Q, e = Q.enigmes[2]; Object.assign(e, { etat: 'close', resolue: true, juste: false, revelation: 'Une autre carte factice sort du jeu.', elimine: 'f12' }); Q.points = 2; window.S.bloc.maj(Q); });
  ok(await page.locator('.enq-cols li.x').count() === 2 && (await txt('details li[data-k="3"]')).includes('Votre réponse ne l\'était pas'), 'clôture : la fiche de suivi suit, et ma réponse fausse est dite');
  // Sans fiche ni brigade : énoncé visible, pas de formulaire.
  await page.evaluate(() => { const Q = window.S.Q; Q.enigmes[4] = { k: 5, jour: 8, etat: 'ouverte', titre: 'Factice cinq', enonce: 'Énoncé factice cinq.', saisie: 'texte', repondu: false }; window.S.fiche = false; window.S.bloc.maj(Q); });
  ok((await txt('li[data-k="5"]')).includes('Énoncé factice cinq') && await page.locator('li[data-k="5"] [data-rep]').count() === 0, 'sans fiche : énoncé visible, pas de réponse possible');
  await page.click('[data-fiche]');
  ok(await page.evaluate(() => window.S.demandeFiche === true), 'sans fiche : le bouton renvoie à l\'identification');
  // Refus du serveur.
  await page.evaluate(() => { window.S.fiche = true; window.S.envoyer = async () => ({ status: 403, j: { error: 'close' } }); window.S.bloc.maj(window.S.Q); });
  await page.fill('#enq5', 'essai');
  await page.click('[data-rep="5"]');
  await page.click('[data-envoi="5"]');
  await page.waitForSelector('li[data-k="5"] .enq-err');
  ok((await txt('li[data-k="5"] .enq-err')).includes('close'), 'refus du serveur affiché');
  await page.evaluate(() => { window.S.Q.denouement = 'Texte de dénouement factice.'; window.S.bloc.maj(window.S.Q); });
  ok((await txt('#enqT4 + p')).includes('factice'), 'dénouement affiché quand le serveur le donne');
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.screenshot({ path: path.join(dossier, '3-large.png'), fullPage: true });
  const large = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await page.setViewportSize({ width: 320, height: 700 });
  ok(large && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'pas de défilement horizontal à 320 px ni à 1100 px');
  ok(!/—/.test(await page.content()), 'aucun tiret cadratin affiché');

  // Amorce stricte : on ne montre que ce que les étapes reçues autorisent, même si des énigmes sont ouvertes.
  const amorce = n => page.evaluate(n => { const Q = window.S.Q; Q.amorces = window.S.A.slice(0, n); window.S.bloc.maj(Q); }, n);
  await amorce(0);
  ok(await page.locator('#zone').isHidden() && (await page.locator('#zone').innerHTML()) === '', 'aucune étape reçue : le bloc ne montre rien, énigmes ouvertes ou non');
  await amorce(1);
  const t1 = await zone();
  ok(t1.includes('Une surprise demain') && !/Affaire|Fiction|Fiche de suivi|nigme|point/i.test(t1), 'étape 1 : le message seul');
  await amorce(2);
  const t2 = await zone();
  ok(t2.includes('Affaire factice') && t2.includes('Le synopsis.') && await page.locator('.enq-cols').count() === 0 && await page.locator('.enq-l').count() === 0, 'étape 2 : titre et synopsis, ni fiche ni énigme');
  await amorce(3);
  ok(await page.locator('.enq-cols li').count() === 18 && (await txt('.enq-am')).includes('Tableaux factices') && await page.locator('li[data-k="5"]').count() === 1, 'étape 3 : fiche de suivi et énigmes');
  // Notice en BD : en tête du bloc dès l'étape de la fiche, dépliée, jamais repliée par le script.
  const N = '#zone > details#enqNotice';
  ok(await page.locator(N).isVisible() && await page.locator('#zone > :first-child').evaluate(n => n.id === 'enqNotice' && !n.open) && await page.locator(N + ' .eg-bd img').count() === 6
    && (await page.locator(N + ' .eg-bd img').evaluateAll(L => L.map(i => i.getAttribute('src')).join())) === [1, 2, 3, 4, 5, 6].map(i => 'img/notice-enquete-' + i + '.svg').join()
    && (await page.locator(N + ' .eg-bd img').evaluateAll(L => L.every((i, n) => i.alt.startsWith('Case ' + (n + 1) + ',') && i.alt.length > 60))), 'notice : en tête du bloc, repliée à l\'arrivée, six cases dans l\'ordre avec leur texte alternatif');
  ok(await page.locator(N + ' .eg-bd').evaluate(n => n.getAttribute('role') === 'region' && n.tabIndex === 0 && Boolean(document.getElementById(n.getAttribute('aria-labelledby')))), 'notice : bande nommée et atteignable au clavier');
  await page.click(N + ' > summary');
  await page.evaluate(() => window.S.bloc.maj(window.S.Q));
  ok(await page.locator(N).evaluate(n => n.open) && /Case 1 sur 6/.test(await page.locator(N + ' .enq-pg').innerText()), 'notice : dépliée par le joueur, elle le reste quand l\'état est redessiné ; repère « Case 1 sur 6 »');
  await page.evaluate(() => { window.S.bloc.maj(null); window.S.bloc.maj(window.S.Q); });
  ok(await page.locator(N).evaluate(n => n.open), 'notice : laissée comme le joueur l\'a mise quand le bloc se rouvre');
  await amorce(2);
  ok(await page.locator(N).isHidden() && (await zone()).indexOf('Notice') < 0, 'notice : absente tant que la fiche de suivi n\'est pas acquise');
  await amorce(3);
  await page.screenshot({ path: path.join(dossier, '4-amorce.png'), fullPage: true });
  await page.evaluate(() => { const Q = window.S.Q; delete Q.amorces; delete Q.titre; delete Q.fiches; window.S.bloc.maj(Q); });
  ok(await page.locator('#zone h3').count() === 0 && await page.locator('.enq-cols').count() === 0 && await page.locator('li[data-k="5"]').count() === 1, 'sans titre ni fiches envoyés : rien n\'est inventé par la page');
  // Dé d'aide, aides déguisées, retours à la ligne, révélation décalée, album de la brigade.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const cats = ['Personnages', 'Lieux', 'Objets'], fiches = [];
    cats.forEach((cat, c) => { for (let i = 1; i <= 6; i++) fiches.push({ id: 'f' + c + i, cat, nom: cat.slice(0, -1) + ' factice ' + i, vue: c * 6 + i }); });
    const o = (k, de, aide, plus) => Object.assign({ k, jour: 7 + k, etat: 'ouverte', titre: 'Factice ' + k, enonce: 'Ligne un.\nLigne <deux>.', saisie: 'texte', repondu: false, de }, aide ? { aide } : {}, plus || {});
    window.S.envoyer = async () => ({ status: 200, j: {} });
    window.S.Q = { titre: 'Affaire factice', points: 0, max: 30, fiches, jour: 9, classement: [], enigmes: [
      { k: 1, jour: 4, etat: 'close', titre: 'Close juste', enonce: 'Énoncé.', saisie: 'texte', resolue: true, revelation: 'Carte factice hors de cause.', elimine: 'f01', de: 6 },
      { k: 2, jour: 5, etat: 'close', titre: 'Close en attente', enonce: 'Énoncé.', saisie: 'texte', resolue: false, attente: '2026-12-09' },
      { k: 10, jour: 6, etat: 'close', titre: 'Close libre', enonce: 'Énoncé.', saisie: 'texte', resolue: true, libre: true, revelation: 'Texte factice sans rapport.' },
      { k: 11, jour: 6, etat: 'close', titre: 'Close indice', enonce: 'Énoncé.', saisie: 'texte', resolue: true, revelation: 'Indice factice.' },
      o(3, 1), o(4, 3, { forme: 'clair', texte: 'Aide en clair.\nSuite.' }), o(5, 4, { forme: 'miroir', texte: 'Aide en miroir' }), o(6, 5, { forme: 'envers', texte: 'srevne' }),
      o(7, 6, { forme: 'morse', texte: '.- .. -.. . / -- --- .-. ... .' }), o(8, 5, { forme: 'decalage', texte: 'BJEF', cle: 1 }), o(9, 3, { forme: 'emoji', texte: 'Aide telle quelle' }),
    ] };
    window.S.bloc.maj(window.S.Q);
  });
  const li = k => 'li[data-k="' + k + '"]';
  ok(await page.locator(li(3) + ' .enq-de u.p').count() === 1 && (await txt(li(3) + ' .enq-de')).includes("pas d'aide") && await page.locator(li(3) + ' .enq-aide').count() === 0, 'dé à 1 : un point, pas d\'aide');
  ok(await page.locator(li(7) + ' .enq-de u.p').count() === 6 && (await page.locator(li(7) + ' .enq-de i').getAttribute('aria-label')) === 'Dé : 6' && (await txt(li(7) + ' .enq-de')).includes('aide forte'), 'dé à 6 : six points, aide forte, lisible par un lecteur d\'écran');
  ok((await page.locator(li(4) + ' .enq-aide p').innerHTML()).includes('Aide en clair.<br>Suite.') && (await txt(li(4) + ' .enq-de')).includes('aide légère'), 'aide en clair, retours à la ligne rendus');
  const enonce = await page.locator(li(4) + ' > p').first().innerHTML();
  ok(enonce.includes('Ligne un.<br>Ligne &lt;deux&gt;.'), 'énoncé : retours à la ligne rendus, texte toujours échappé');
  ok((await page.locator(li(5) + ' .miroir').evaluate(n => getComputedStyle(n).transform)) === 'matrix(-1, 0, 0, 1, 0, 0)' && (await txt(li(5) + ' .enq-aide small')).includes('miroir'), 'aide en miroir : retournée par la feuille de styles');
  ok((await txt(li(6) + ' .enq-aide p')) === 'srevne' && (await txt(li(6) + ' .enq-aide small')).includes("l'envers"), 'aide à l\'envers : servie telle que reçue');
  ok((await txt(li(7) + ' .enq-aide p')) === '.- .. -.. . / -- --- .-. ... .' && await page.locator(li(7) + ' .enq-morse li').count() === 36 && !(await page.locator(li(7) + ' details').evaluate(n => n.open)), 'aide en Morse : texte intact, table de 36 signes repliée');
  ok((await txt(li(8) + ' .enq-aide small')).includes('avancée de 1 rang'), 'aide décalée : la clé est dite');
  ok((await txt(li(9) + ' .enq-aide p')) === 'Aide telle quelle' && await page.locator(li(9) + ' .enq-aide small').count() === 0, 'forme inconnue : affichée telle quelle');
  const t2b = await txt('details ' + li(2));
  ok(t2b.includes('Révélation le 9 décembre') && t2b.includes('0 point') && !t2b.includes("d'office") && await page.locator('details ' + li(1) + ' .enq-de').count() === 0, 'révélation décalée : la date est annoncée, pas de révélation vide');
  const carnet = await txt('.enq-ind');
  ok(carnet.includes('Indice factice') && !carnet.includes('sans rapport') && (await txt('details ' + li(10) + ' .enq-rev b')) === 'Rien de neuf au dossier' && (await txt('details ' + li(11) + ' .enq-rev b')) === 'Indice', 'énigme libre : étiquette neutre, hors du carnet d\'indices');
  await page.waitForFunction(() => document.querySelectorAll('.enq-v img').length === 0);
  ok((await txt('#enqT2')) === 'Album de la brigade' && await page.locator('.enq-v').count() === 18 && await page.locator('.enq-v.dos').count() === 9 && (await txt('.enq-alb')).includes('9 cartes reçues sur 18'), 'album : dix-huit vignettes, de face jusqu\'au jour courant, de dos ensuite');
  ok((await txt('.enq-v[data-carte="f01"]')) === 'Personnage factice 1' && (await txt('.enq-v.dos')) === '?' && (await txt('.enq-cols.alb li:has(.dos)')).includes('Carte à venir'), 'album sans image : pavé de repli, nom au recto, point d\'interrogation au dos');
  ok(await page.locator('.enq-cols.alb li.x').count() === 1 && (await txt('.enq-cols.alb li.x')).includes('Hors de cause'), 'album : la carte éliminée porte la mention « Hors de cause »');
  const apres = sel => page.locator(sel).first().evaluate(n => getComputedStyle(n, '::after').content);
  ok((await apres('.enq-cols.alb li.x .enq-v')).includes('HORS') && (await apres('.enq-v[data-carte="f02"]')) === 'none', 'album : tampon « Hors de cause » sur la vignette éliminée, et sur elle seule');
  ok(!(await page.locator('.enq-cols.alb li.x > span').evaluate(n => getComputedStyle(n).textDecorationLine)).includes('line-through') && (await page.locator('.enq-v[data-carte="f01"]').getAttribute('aria-label')).endsWith(', hors de cause'), 'album : nom de la carte éliminée lisible, non barré ; l\'état est dit au lecteur d\'écran');
  const forme = await page.locator('.enq-v').first().evaluate(n => n.offsetWidth / n.offsetHeight);
  ok(Math.abs(forme - 680 / 1024) < 0.02 && await page.locator('button.enq-v').count() === 9 && await page.locator('.enq-v.dos[data-carte]').count() === 0, 'album : vignettes au rapport des cartes, seules les cartes parues s\'ouvrent');
  await page.screenshot({ path: path.join(dossier, '5-de-aide-album.png'), fullPage: true });
  // Sans image en grand : la fenêtre le dit, Échap la referme et rend le focus à la vignette.
  await page.click('.enq-v[data-carte="f02"]');
  await page.waitForFunction(() => document.querySelector('.enq-zoom p').textContent.includes('pas encore'));
  ok(await page.locator('.enq-zoom .enq-zi').count() === 0 && (await page.locator('.enq-zoom').getAttribute('aria-label')) === 'Personnage factice 2', 'carte en grand sans image : dit, sans image cassée');
  await page.keyboard.press('Escape');
  ok(await page.locator('.enq-zoom').count() === 0 && await page.evaluate(() => document.activeElement.dataset.carte === 'f02'), 'Échap referme la carte et rend le focus à sa vignette');
  // Carte de l'affaire : une seule, en tête de l'album, faite de ce que le serveur a déjà livré au joueur.
  const AF = '.enq-sec:has(#enqT2) > .enq-rvl.aff';
  ok(await page.locator(AF).count() === 1 && await page.locator('#enqT2 + *').evaluate(n => n.classList.contains('aff')) && await page.locator('[data-aff]').count() === 1
    && (await page.locator('[data-aff]').getAttribute('aria-label')) === "Voir en grand : l'affaire, Affaire factice" && (await txt(AF + ' li')).includes('Affaire factice'), 'carte de l\'affaire : unique, en tête de l\'album, au nom de l\'affaire');
  await page.evaluate(() => { const Q = window.S.Q; Q.amorces = [{ n: 1, titre: 'Message factice', texte: 'Une surprise demain.' }, { n: 2, titre: 'Synopsis factice', texte: 'Synopsis factice : qui, où, avec quoi ?\nSeconde ligne.' }, { n: 3, titre: 'Tableaux factices', texte: 'Voici la fiche.', fiche: true }]; window.S.bloc.maj(Q); });
  await page.click('[data-aff]');
  const za = await txt('.enq-zoom .enq-zt');
  ok((await page.locator('.enq-zoom').getAttribute('aria-label')) === "L'affaire, Affaire factice" && za.includes('Synopsis factice : qui, où, avec quoi ?') && !za.includes('surprise') && !za.includes('Voici la fiche')
    && (await page.locator('.enq-zoom .enq-zt').innerHTML()).includes('<br>') && (await txt('.enq-zoom .enq-rt b')) === 'Affaire factice' && await page.locator('.enq-zoom img').count() === 0, 'carte de l\'affaire en grand : titre et texte de l\'étape qui dévoile l\'affaire, rien d\'autre, sans image');
  ok((await txt('.enq-zn span')).startsWith('1/') && await page.locator('.enq-zn [data-va="-1"]').isDisabled(), 'carte de l\'affaire : première du feuilletage');
  const la = await page.locator('.enq-zi').evaluate(n => n.offsetWidth);
  await page.click('.enq-zi');
  ok(Math.abs((await page.locator('.enq-zi').evaluate(n => n.offsetWidth)) - 2 * la) <= 2, 'carte de l\'affaire : un second toucher la double');
  await page.keyboard.press('ArrowRight');
  ok((await txt('.enq-zn span')).startsWith('2/') && (await page.locator('.enq-zoom').getAttribute('aria-label')).startsWith('Personnage factice 1'), 'carte de l\'affaire : la flèche mène à la première fiche');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  ok(await page.locator('.enq-zoom').count() === 0 && await page.evaluate(() => document.activeElement.dataset.aff === '1'), 'carte de l\'affaire : Échap la referme et rend le focus à sa vignette');
  await page.evaluate(() => { const Q = window.S.Q; Q.affaire = 'Rappel factice, ' + 'très long. '.repeat(60); window.S.bloc.maj(Q); });
  await page.setViewportSize({ width: 320, height: 700 });
  await page.click('[data-aff]');
  const zb = await txt('.enq-zoom .enq-zt');
  ok(zb.includes('Rappel factice') && !zb.includes('Synopsis') && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth) && await page.locator('.enq-zoom .enq-rt').evaluate(n => n.getBoundingClientRect().width <= n.parentNode.getBoundingClientRect().width), 'carte de l\'affaire : le champ affaire prime sur l\'amorce, texte long sans débordement à 320 px');
  await page.screenshot({ path: path.join(dossier, '9-affaire-grand-320.png') });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.enq-sec:has(#enqT2)').screenshot({ path: path.join(dossier, '9-affaire-album.png') });
  await page.evaluate(() => { const Q = window.S.Q; delete Q.affaire; delete Q.amorces; const t = Q.titre; delete Q.titre; window.S.bloc.maj(Q); window.S.sansTitre = document.querySelectorAll('[data-aff]').length; Q.titre = t; window.S.bloc.maj(Q); });
  ok(await page.evaluate(() => window.S.sansTitre === 0) && await page.locator('[data-aff]').count() === 1, 'carte de l\'affaire : absente si le serveur n\'a livré ni titre ni texte');
  // Avec des images servies : la vignette porte img/enquete/<id>.webp, le dos img/enquete/dos.webp.
  const pixel = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64');
  const demandes = [];
  await page.route('**/img/enquete/**/*.webp', r => { demandes.push(r.request().url().split('/img/enquete/')[1]); r.fulfill({ contentType: 'image/webp', body: pixel }); });
  await page.route('**/img/notice-enquete-*.svg', r => r.fulfill({ contentType: 'image/svg+xml', body: fs.readFileSync(path.join(racine, 'img', r.request().url().split('/').pop())) }));
  await page.route('http://essai.invalid/', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="fr"><meta charset="utf-8"><body><section id="zone"></section></body></html>' }));
  await page.goto('http://essai.invalid/');
  await page.addStyleTag({ content: habit });
  await page.addScriptTag({ path: path.join(racine, 'enquete.js') });
  await page.evaluate(() => {
    const fiches = [{ id: 'f01', cat: 'Personnages', nom: 'Personnage factice 1', vue: 1 }, { id: 'f02', cat: 'Personnages', nom: 'Personnage factice 2', vue: 20 }];
    window.PharmacoEnquete.monter(document.getElementById('zone'), { jour: () => 5 }).maj({ fiches, enigmes: [{ k: 1, jour: 4, etat: 'ouverte', titre: 'Factice', enonce: 'Énoncé.', saisie: 'texte' }, { k: 2, jour: 1, etat: 'close', titre: 'Factice', enonce: 'Énoncé.', saisie: 'texte', resolue: true, revelation: 'Hors de cause.', elimine: 'f01' }] });
  });
  await page.waitForFunction(() => [...document.querySelectorAll('.enq-v img')].every(i => i.complete));
  ok(await page.locator('.enq-v img').count() === 2 && demandes.sort().join() === 'vignettes/carte-revelation.webp,vignettes/dos.webp,vignettes/f01.webp' && await page.locator('.enq-v.dos').count() === 1, 'album avec images : img/enquete/vignettes/<id>.webp de face, dos.webp de dos, jour pris dans l\'option jour()');
  await page.click('.enq-v[data-carte="f01"]');
  await page.waitForFunction(() => { const i = document.querySelector('.enq-zoom img'); return i && i.complete; });
  const l1 = await page.locator('.enq-zi').evaluate(n => n.offsetWidth);
  await page.click('.enq-zi');
  const l2 = await page.locator('.enq-zi').evaluate(n => n.offsetWidth);
  ok(demandes.includes('f01.webp') && Math.abs(l2 - 2 * l1) <= 2 && (await page.locator('.enq-zi').getAttribute('aria-pressed')) === 'true', 'toucher une carte parue : image en grand img/enquete/<id>.webp, un second toucher la double');
  ok(await page.locator('.enq-zi.x').count() === 1 && (await apres('.enq-zi')).includes('HORS') && (await txt('.enq-zoom p')).startsWith('Hors de cause.') && (await page.locator('.enq-zoom').getAttribute('aria-label')).endsWith(', hors de cause'), 'carte éliminée en grand : toujours consultable, avec le tampon et la mention');
  await page.screenshot({ path: path.join(dossier, '7-carte-en-grand.png') });
  await page.click('.enq-zi');
  ok((await page.locator('.enq-zi').evaluate(n => n.offsetWidth)) === l1, 'un troisième toucher la ramène à sa taille');
  await page.click('.enq-zoom [data-fin]');
  ok(await page.locator('.enq-zoom').count() === 0, 'le bouton « Fermer » referme la carte');
  // Cartes révélation : rangées dans l'album une fois acquises, ouvertes en grand, feuilletées avec les flèches.
  ok(await page.locator('.enq-rvl .enq-rv').count() === 1 && (await txt('.enq-rvl li')).includes('Jour 1') && (await txt('.enq-rvl li small')) === 'Carte éliminée', 'album : la révélation acquise a sa carte dans la section « Cartes révélation »');
  await page.click('.enq-v[data-carte="f01"]');
  ok((await txt('.enq-zn span')) === '1/2' && await page.locator('.enq-zn [data-va="-1"]').isDisabled(), 'carte en grand : compteur et flèches, la première sans carte précédente');
  await page.click('.enq-zn [data-va="1"]');
  await page.waitForFunction(() => { const i = document.querySelector('.enq-zi.rv img'); return i && i.complete; });
  ok(demandes.includes('carte-revelation.webp') && (await txt('.enq-zt')).includes('Hors de cause.') && (await txt('.enq-rt')).includes('Hors de cause.') && (await txt('.enq-zn span')) === '2/2' && await page.evaluate(() => document.activeElement.dataset.va === '1' || document.activeElement.dataset.fin === '1'), 'flèche suivante : la carte révélation en grand, son texte sur la carte et repris dessous');
  ok(await page.locator('.enq-rt').evaluate(n => n.scrollHeight <= n.clientHeight + 1), 'carte révélation : le texte tient dans le parchemin');
  await page.screenshot({ path: path.join(dossier, '7b-revelation-en-grand.png') });
  await page.keyboard.press('ArrowLeft');
  ok((await page.locator('.enq-zoom').getAttribute('aria-label')).startsWith('Personnage factice 1'), 'flèche gauche du clavier : retour à la carte précédente');
  await page.keyboard.press('Escape');
  await page.click('.enq-rv[data-rev="2"]');
  ok((await page.locator('.enq-zoom').getAttribute('aria-label')) === 'Révélation, Jour 1', 'toucher une carte révélation l\'ouvre en grand');
  await page.keyboard.press('Escape');
  ok(await page.locator('.enq-zoom').count() === 0 && await page.evaluate(() => document.activeElement.dataset.rev === '2'), 'Échap rend le focus à la vignette de la révélation');
  await page.screenshot({ path: path.join(dossier, '6-album-images.png'), fullPage: true });
  // La notice avec ses vraies images, aux trois largeurs : pas de débordement de page, une case à la fois sur téléphone, trois sur grand écran.
  const mesure = [];
  await page.evaluate(() => { document.querySelector('#enqNotice').open = true; }); // repliée à l'arrivée : on la déplie comme le joueur
  for (const w of [320, 390, 1280]) {
    await page.setViewportSize({ width: w, height: 844 });
    await page.locator('#enqNotice .eg-bd img').first().scrollIntoViewIfNeeded();
    await page.waitForFunction(() => [...document.querySelectorAll('#enqNotice img')].every(i => i.complete && i.naturalWidth > 0));
    mesure.push(await page.evaluate(() => { const b = document.querySelector('#enqNotice .eg-bd'), i = b.querySelector('img'); return { page: document.documentElement.scrollWidth <= window.innerWidth, vues: b.clientWidth / i.offsetWidth, glisse: b.scrollWidth > b.clientWidth, forme: i.offsetWidth / i.offsetHeight }; }));
    await page.locator('#enqNotice').screenshot({ path: path.join(dossier, '8-notice-' + w + '.png') });
  }
  ok(mesure.every(m => m.page && m.glisse && Math.abs(m.forme - 4 / 3) < 0.02) && mesure[0].vues < 1.3 && mesure[1].vues < 1.3 && mesure[2].vues > 2.9, 'notice à 320, 390 et 1280 px : pas de débordement, images entières, une case visible sur téléphone et trois sur grand écran ' + JSON.stringify(mesure.map(m => +m.vues.toFixed(2))));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  // Animations de l'album : arrivée des cartes à la première vue, tampon des cartes nouvellement éliminées, une fois par appareil.
  const albumAnime = async (nom, elimine) => page.evaluate(([nom, elimine]) => {
    const z = document.createElement('section'); z.id = nom; document.body.prepend(z);
    const fiches = [1, 2, 3, 4, 5, 6].map(i => ({ id: 'a' + i, cat: 'Personnages', nom: 'Personnage factice ' + i, vue: i < 6 ? 1 : 20 }));
    const enigmes = elimine.map((id, i) => ({ k: i + 1, jour: 1, etat: 'close', titre: 'Factice', enonce: 'Énoncé.', saisie: 'texte', resolue: true, revelation: 'Hors de cause.', elimine: id }));
    const b = window.PharmacoEnquete.monter(z, { jour: () => 5 }); b.maj({ fiches, enigmes }); window.anim = { b, fiches, enigmes };
    z.querySelector('.enq-cols.alb').scrollIntoView(); // la notice précède l'album : on l'amène à l'écran, comme un joueur qui fait défiler
  }, [nom, elimine]);
  const memo = () => page.evaluate(() => JSON.parse(localStorage.getItem('pharmacoEnqueteAlbum') || 'null'));
  await page.evaluate(() => localStorage.clear());
  await albumAnime('zA', ['a2']);
  await page.waitForFunction(() => document.querySelectorAll('#zA li.arr').length > 0);
  const m1 = await memo();
  ok(await page.locator('#zA li.arr').count() === 5 && await page.locator('#zA li.dos, #zA li:has(.dos).arr').count() === 0 && m1.v.length === 5 && m1.x.join() === 'a2', 'animation : les cinq cartes reçues arrivent (pas la carte de dos), mémorisées sur l\'appareil');
  const dt = await page.locator('#zA li[data-f="a2"]').evaluate(n => [n.classList.contains('tam'), parseFloat(n.style.getPropertyValue('--dt')), parseFloat(n.style.getPropertyValue('--d'))]);
  ok(dt[0] && dt[1] > dt[2] + 0.5, 'animation : la carte éliminée est tamponnée après son arrivée');
  const durees = await page.evaluate(() => document.getAnimations().map(a => a.effect.getComputedTiming().endTime));
  ok(durees.length > 0 && Math.max(...durees) < 2000, 'animation : arrivée en moins de 2 s (' + Math.round(Math.max(...durees)) + ' ms)');
  const h0 = await page.locator('#zA .enq-cols.alb').evaluate(n => { document.getAnimations().forEach(a => { a.pause(); a.currentTime = 0; }); return [n.offsetHeight, [...n.querySelectorAll('li')].map(l => l.offsetTop).join()]; });
  const h1 = await page.locator('#zA .enq-cols.alb').evaluate(n => { document.getAnimations().forEach(a => a.finish()); return [n.offsetHeight, [...n.querySelectorAll('li')].map(l => l.offsetTop).join()]; });
  ok(h0.join('|') === h1.join('|'), 'animation : aucun saut de mise en page entre le début et la fin');
  await page.evaluate(() => window.anim.b.maj({ fiches: window.anim.fiches, enigmes: window.anim.enigmes }));
  ok(await page.locator('#zA li.arr, #zA li.tam').count() === 0 && (await page.locator('#zA li.x .enq-v').evaluate(n => getComputedStyle(n, '::after').content)).includes('HORS'), 'animation : rien ne rejoue au rendu suivant, l\'état final ne dépend pas de l\'animation');
  await albumAnime('zB', ['a2', 'a4']);
  await page.evaluate(() => document.querySelector('#zB li[data-f="a4"]').scrollIntoView({ block: 'nearest', inline: 'center' })); // sur téléphone l'album est en rangées à faire glisser : le tampon se joue quand la carte arrive à l'écran
  await page.waitForFunction(() => document.querySelectorAll('#zB li.tam').length > 0);
  ok(await page.locator('#zB li.arr').count() === 0 && (await page.locator('#zB li.tam').evaluate(n => n.dataset.f)) === 'a4' && await page.locator('#zB li.tam').count() === 1, 'animation : sur un appareil qui a déjà vu l\'album, seule la carte nouvellement éliminée reçoit le tampon');
  const tdur = await page.evaluate(() => Math.max(...document.getAnimations().map(a => a.effect.getComputedTiming().endTime)));
  ok(tdur < 1000, 'animation : tampon en moins de 1 s (' + Math.round(tdur) + ' ms)');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => localStorage.clear());
  await albumAnime('zC', ['a3']);
  await page.waitForTimeout(100);
  ok(await page.evaluate(() => document.getAnimations().length) === 0 && (await memo()).v.length === 5, 'mouvement réduit : aucune animation, état final direct (et l\'album est tout de même noté comme vu)');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => { Storage.prototype.getItem = () => { throw new Error('bloqué'); }; Storage.prototype.setItem = () => { throw new Error('bloqué'); }; });
  await albumAnime('zD', []);
  await page.waitForFunction(() => document.querySelectorAll('#zD li.arr').length === 5);
  ok(true, 'stockage bloqué : l\'animation joue tout de même, sans erreur');
  await page.evaluate(() => ['zA', 'zB', 'zC', 'zD'].forEach(id => document.getElementById(id).remove()));
  // Tampons des joueurs (« hors de cause ? », « coupable ? ») et hypothèse finale du trio.
  const fichesT = [];
  [['Personnages', 'p'], ['Lieux', 'l'], ['Objets', 'o']].forEach(([cat, c]) => [1, 2, 3].forEach(i => fichesT.push({ id: c + i, cat, nom: cat.slice(0, -1) + ' factice ' + i, vue: 1 })));
  await page.evaluate(fichesT => {
    const z = document.createElement('section'); z.id = 'zT'; document.body.prepend(z); window.scrollTo(0, 0);
    const Q = { titre: 'Affaire factice', max: 40, fiches: fichesT, tampons: { p1: { h: 2, c: 1, moi: 'h' }, l2: { h: 0, c: 1 } }, enigmes: [
      { k: 1, jour: 4, etat: 'ouverte', titre: 'Factice', enonce: 'Énoncé.', saisie: 'choix', options: ['Personnage factice 3', 'Autre'], repondu: true, reponse: 0, deposes: 1 },
      { k: 25, jour: 4, etat: 'ouverte', titre: 'Lot factice', enonce: 'Énoncé.', saisie: 'texte', quete: true, pts: 5, prime: 2, ferme: '2026-12-24' },
      { k: 26, jour: 18, etat: 'ouverte', titre: 'Trio factice', enonce: 'Énoncé.', saisie: 'trio', quete: true, pts: 0, prime: 3, ferme: '2026-12-27', resultat: '2026-12-28' },
    ] };
    const T = window.tp = { Q, appels: [], envois: [] };
    T.b = window.PharmacoEnquete.monter(z, {
      jour: () => 18,
      tamponner: async (id, t) => {
        T.appels.push([id, t]);
        if (T.refus) return { status: 403, j: { error: T.refus } };
        const o = T.Q.tampons[id] || (T.Q.tampons[id] = { h: 0, c: 0 });
        if (o.moi) o[o.moi]--; if (t) { o[t]++; o.moi = t; } else delete o.moi;
        return { status: 200, j: { ok: true, enquete: T.Q } };
      },
      envoyer: async (k, r) => { T.envois.push([k, r]); const e = T.Q.enigmes.find(x => x.k === k); Object.assign(e, { repondu: true, reponse: r, deposes: 1 }); return { status: 200, j: { ok: true, enquete: T.Q } }; },
    });
    T.b.maj(Q);
  }, fichesT);
  const apresT = sel => page.locator(sel).first().evaluate(n => getComputedStyle(n, '::after').content);
  ok(await page.locator('#zT li.mh[data-f="p1"]').count() === 1 && (await apresT('#zT li[data-f="p1"] .enq-v')).includes('?') && (await txt('#zT li[data-f="p1"] .enq-cpt')) === '2 hors de cause · 1 coupable' && (await txt('#zT li[data-f="l2"] .enq-cpt')) === '1 coupable' && (await page.locator('#zT .enq-v[data-carte="p1"]').getAttribute('aria-label')).includes('votre tampon : hors de cause ?'), 'tampons : mon tampon sur la vignette, décompte de la brigade, état dit au lecteur d\'écran');
  ok(await page.locator('#zT li.x').count() === 0 && (await page.locator('#zT li[data-f="p1"] .enq-v').evaluate(n => getComputedStyle(n, '::after').borderTopStyle)) === 'dashed', 'tampons : le tampon du joueur (pointillés, point d\'interrogation) ne se confond pas avec l\'officiel, absent sans révélation');
  await page.click('#zT .enq-v[data-carte="l2"]');
  ok(await page.locator('.enq-zoom [data-tp="l2"]').count() === 2 && (await txt('.enq-zoom .enq-tpz')).includes('Brigade : 1 coupable'), 'tampons : la carte en grand propose « Hors de cause ? » et « Coupable ? » avec le décompte');
  await page.focus('.enq-zoom [data-tp="l2"][data-t="c"]'); await page.keyboard.press('Enter');
  ok((await page.locator('.enq-zoom [data-t="c"]').getAttribute('aria-pressed')) === 'true' && await page.locator('.enq-zoom .enq-zi.mc').count() === 1 && await page.evaluate(() => document.activeElement.dataset.t === 'c') && await page.locator('#zT li.mc[data-f="l2"]').count() === 1 && (await txt('.enq-zoom .enq-tpz')).includes('2 coupables'), 'tampons : « Coupable ? » posé au clavier, tampon violet en grand et dans l\'album, focus gardé');
  await page.click('.enq-zoom [data-t="c"]');
  ok(await page.locator('.enq-zoom .enq-zi.mc').count() === 0 && JSON.stringify(await page.evaluate(() => window.tp.appels)) === '[["l2","c"],["l2",null]]', 'tampons : un second toucher retire le tampon (t = null)');
  await page.evaluate(() => { window.tp.refus = 'close'; });
  await page.click('.enq-zoom [data-t="h"]');
  ok((await txt('.enq-zoom .enq-err')).includes('dossier est clos') && await page.locator('.enq-zoom [data-t="h"][aria-pressed="false"]').count() === 1, 'tampons : refus du serveur dit en clair, rien ne change');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { delete window.tp.refus; });
  ok(await page.locator('#zT .enq-tpi').count() === 0 && (await txt('#zT li[data-k="1"] .enq-next')).includes('Reportez votre déduction dans l\'album') && !(await txt('#zT li[data-k="1"] .enq-next')).includes('Personnage factice'), 'lors de la réponse : invitation à tamponner dans l\'album, sans nommer de carte');
  await page.click('#zT [data-carte="p3"]'); await page.waitForSelector('.enq-zoom [data-tp="p3"][data-t="c"]'); await page.click('.enq-zoom [data-tp="p3"][data-t="c"]'); await page.keyboard.press('Escape');
  ok(await page.locator('#zT li.mc[data-f="p3"]').count() === 1, 'tampon posé depuis la carte en grand : il apparaît dans l\'album');
  // Hypothèse finale du trio et quête du lot, présentées comme des hypothèses à verrouiller.
  const t26 = await txt('#zT li[data-k="26"]');
  ok(t26.includes('Hypothèse finale') && t26.includes('3 points à la première brigade juste') && !/\b0 point/.test(t26) && await page.locator('#zT li[data-k="26"] select').count() === 3 && (await txt('#zT li[data-k="26"] label')) === 'Personnages', 'trio : trois choix, un par catégorie, barème sans « 0 point »');
  ok((await txt('#zT li[data-k="25"] [data-rep]')) === 'Verrouiller mon hypothèse' && (await txt('#zT li[data-k="26"] [data-rep]')) === 'Verrouiller mon hypothèse' && (await txt('#zT li[data-k="25"] .enq-bar')).includes('5 points pour une hypothèse juste, plus 2'), 'lot et trio : même bouton « Verrouiller mon hypothèse », barème dit');
  await page.click('#zT li[data-k="26"] [data-rep]');
  ok((await txt('#zT li[data-k="26"] .enq-err')).includes('Choisissez'), 'trio : impossible de verrouiller sans les trois choix');
  await page.evaluate(() => { const T = window.tp; T.Q.enigmes.push({ k: 3, jour: 5, etat: 'close', titre: 'Factice', enonce: 'Énoncé.', saisie: 'texte', resolue: true, revelation: 'Hors de cause.', elimine: 'p2' }); T.b.maj(T.Q); });
  await page.selectOption('#zT [data-trio="26-0"]', 'p2'); await page.selectOption('#zT [data-trio="26-1"]', 'l1'); await page.selectOption('#zT [data-trio="26-2"]', 'o3');
  ok((await page.locator('#zT [data-trio="26-0"] option[value="p2"]').textContent()).includes('(hors de cause)') && (await txt('#zT li[data-k="26"] .enq-warn')).includes('déjà hors de cause'), 'trio : une carte déjà écartée reste choisissable mais signalée');
  await page.selectOption('#zT [data-trio="26-0"]', 'p1');
  await page.click('#zT li[data-k="26"] [data-rep]');
  ok((await txt('#zT li[data-k="26"] .enq-warn')).includes('hypothèse majoritaire') && (await txt('#zT [data-envoi="26"]')) === 'Je confirme, je verrouille' && await page.locator('#zT [data-trio="26-0"][disabled]').count() === 1, 'trio : avertissement habituel, choix figés avant confirmation');
  await page.click('#zT [data-envoi="26"]');
  const t26b = await txt('#zT li[data-k="26"]');
  ok(JSON.stringify(await page.evaluate(() => window.tp.envois)) === '[[26,["p1","l1","o3"]]]' && t26b.includes('Votre hypothèse est verrouillée : « Personnage factice 1 · Lieu factice 1 · Objet factice 3 »') && t26b.includes('1 hypothèse verrouillée dans la brigade') && t26b.includes('le 28 décembre') && !t26b.includes('Hypothèse juste') && !t26b.includes('non retenue'), 'trio : envoi du tableau d\'identifiants, rappel du trio et des dépôts, aucun verdict avant la clôture');
  // Révélations : l'officiel confirme ou dément mon tampon ; le trio juge les tampons restants.
  ok(await page.locator('#zT li.x[data-f="p2"]').count() === 1 && await page.locator('#zT li[data-f="p1"] .enq-vd').count() === 0, 'tampons : pas de verdict tant que rien n\'est révélé sur la carte');
  await page.evaluate(() => { const T = window.tp; T.Q.tampons.o1 = { h: 1, c: 0, moi: 'h' }; T.Q.tampons.o2 = { h: 0, c: 1, moi: 'c' }; T.Q.enigmes.push({ k: 4, jour: 6, etat: 'close', titre: 'F', enonce: 'É.', saisie: 'texte', resolue: true, revelation: 'Hors de cause.', elimine: 'o1' }, { k: 5, jour: 7, etat: 'close', titre: 'F', enonce: 'É.', saisie: 'texte', resolue: true, revelation: 'Hors de cause.', elimine: 'o2' }); T.b.maj(T.Q); });
  ok((await txt('#zT li[data-f="o1"] .enq-vd.ok')).includes('confirmé') && (await txt('#zT li[data-f="o2"] .enq-vd.ko')).includes('« coupable » : démenti') && await page.locator('#zT li.x[data-f="o1"]').count() === 1 && await page.locator('#zT li.mh[data-f="o1"]').count() === 0, 'révélation : tampon officiel automatique, mon « hors de cause » confirmé, mon « coupable » démenti');
  await page.evaluate(() => { const T = window.tp; const e = T.Q.enigmes.find(x => x.k === 26); Object.assign(e, { etat: 'close', resolue: true, premiere: true, trio: ['p1', 'l2', 'o3'], revelation: 'Trio factice.' }); T.Q.denouement = 'Dénouement factice.'; T.b.maj(T.Q); });
  const t26c = await txt('#zT li[data-k="26"]');
  ok((await txt('#zT li[data-f="p1"] .enq-vd.ko')).includes('« hors de cause » : démenti') && (await txt('#zT li[data-f="l2"]')).includes('Lieu factice 2') && await page.locator('#zT li[data-f="p3"] .enq-vd.ok').count() === 0 && (await txt('#zT li[data-f="p3"] .enq-vd.ko')).includes('« coupable » : démenti'), 'dénouement : le trio juge les tampons restants');
  ok(t26c.includes('Hypothèse juste') && t26c.includes('Première brigade : +3 points') && !/\b0 point/.test(t26c) && await page.locator('#zT [data-tp]').count() === 0, 'trio clos : hypothèse juste et prime dites, plus de bouton de tampon après le dénouement');
  // Relecture (sans option tamponner) : les tampons se voient, rien ne se pose.
  await page.evaluate(() => { const T = window.tp; delete T.Q.denouement; T.b2 = window.PharmacoEnquete.monter(document.getElementById('zT'), { jour: () => 18, peutRepondre: () => false }); T.b2.maj(T.Q); });
  await page.click('#zT .enq-v[data-carte="l3"]');
  ok(await page.locator('.enq-zoom [data-tp]').count() === 0 && await page.locator('#zT [data-tp]').count() === 0, 'relecture : aucun bouton de tampon, ni dans l\'album ni en grand');
  await page.keyboard.press('Escape');
  await page.evaluate(() => document.getElementById('zT').remove());
  // Mode individuel (enquete.solo, groupe restreint) : le joueur est sa propre équipe ; aucun mot de brigade, de majorité,
  // de concertation ni de membre ; pas de classement des brigades, pas de décompte des tampons. Seule la notice en BD,
  // montrée telle quelle sur décision du pharmacien, garde ses mots de brigade : elle est mise de côté pour ce contrôle.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const z = document.createElement('section'); z.id = 'zS'; z.setAttribute('aria-label', "L'enquête des brigades"); document.body.prepend(z);
    const cats = ['Personnages', 'Lieux', 'Objets'], fiches = [];
    cats.forEach((cat, c) => { for (let i = 1; i <= 6; i++) fiches.push({ id: 's' + c + i, cat, nom: cat.slice(0, -1) + ' factice ' + i, vue: 1 }); });
    const c = (k, x) => Object.assign({ k, jour: 3 + k, etat: 'close', titre: 'Factice ' + k, enonce: 'Énoncé factice.', saisie: 'texte', deposes: 1 }, x);
    const Q = { solo: true, titre: 'Affaire factice', points: 4, max: 40, jour: 12, fiches, tampons: { s02: { h: 1, moi: 'h' } },
      classement: [{ b: 0, points: 9 }, { b: 1, points: 2 }],
      enigmes: [
        c(1, { repondu: true, juste: true, resolue: true, revelation: 'Personnage factice 1 est hors de cause.', elimine: 's01' }),
        c(2, { repondu: true, juste: false, resolue: false, attente: '2026-12-13' }),
        c(3, { repondu: false, resolue: false, deposes: 0, revelation: 'Indice factice.' }),
        c(30, { quete: true, prime: 2, pts: 5, repondu: true, juste: true, resolue: true, premiere: true, revelation: 'Révélation factice de quête.' }),
        c(31, { quete: true, saisie: 'trio', prime: 3, repondu: true, juste: true, resolue: true, premiere: false, trio: ['s02', 's12', 's22'] }),
        { k: 5, jour: 11, etat: 'ouverte', titre: 'Factice 5', enonce: 'Énoncé factice.', saisie: 'texte', repondu: true, reponse: 'essai', deposes: 1, de: 4 },
        { k: 6, jour: 12, etat: 'ouverte', titre: 'Factice 6', enonce: 'Énoncé factice.', saisie: 'choix', options: ['A', 'B'], repondu: false, deposes: 0 },
        { k: 32, jour: 12, etat: 'ouverte', quete: true, prime: 2, pts: 5, ferme: '2026-12-24', titre: 'Quête factice', enonce: 'Énoncé factice.', saisie: 'texte', repondu: false, deposes: 0 },
        { k: 7, jour: 13, etat: 'avenir' },
      ] };
    window.solo = { Q, refus: null, fiche: true };
    window.solo.bloc = window.PharmacoEnquete.monter(z, {
      envoyer: async () => (window.solo.refus ? { status: window.solo.refus[0], j: { error: window.solo.refus[1] } } : { status: 200, j: {} }),
      tamponner: async () => ({ status: 403, j: { error: 'scellee' } }),
      peutRepondre: () => window.solo.fiche, identifier: () => {}, brigade: b => 'Brigade ' + (b + 1), mienne: () => 0,
    });
    window.solo.bloc.maj(Q);
    z.querySelectorAll('details').forEach(d => { d.open = true; });
  });
  const interdit = /brigade|majorit|concert|membre/i;
  const lu = async () => page.locator('#zS').evaluate(z => { const n = z.cloneNode(true), N = n.querySelector('#enqNotice'); if (N) N.remove(); return n.textContent + ' ' + [...n.querySelectorAll('[aria-label],[title],[alt]')].map(x => (x.getAttribute('aria-label') || '') + ' ' + (x.getAttribute('title') || '') + ' ' + (x.getAttribute('alt') || '')).join(' ') + ' ' + (z.getAttribute('aria-label') || ''); });
  const s1 = (await lu()).replace(/ /g, ' ');
  ok(!interdit.test(s1), 'individuel : aucun mot de brigade, de majorité, de concertation ni de membre dans le bloc, hors notice (textes et libellés)' + (interdit.test(s1) ? ' : « ' + s1.match(new RegExp('.{0,40}(' + interdit.source + ').{0,40}', 'i'))[0] + ' »' : ''));
  ok((await page.locator('#zS').getAttribute('aria-label')) === "L'enquête" && s1.includes("Vos points d'enquête : 4 points sur 40.") && s1.includes('Votre album') && await page.locator('#zS #enqT5').count() === 0, 'individuel : « Vos points d\'enquête », « Votre album », pas de classement des brigades');
  ok(await page.locator('#zS > #enqNotice').isVisible() && await page.locator('#zS #enqNotice').evaluate(n => n.open) && await page.locator('#zS #enqNotice img').count() === 6, 'individuel : la notice en BD est montrée telle quelle, dépliée');
  const zs = k => '#zS li[data-k="' + k + '"]';
  ok((await txt(zs(1) + ' .enq-etat')) === 'Énigme résolue.' && (await txt(zs(2) + ' .enq-etat')) === 'Réponse fausse : pas de point.' && (await txt(zs(3) + ' .enq-etat')) === 'Aucune réponse : pas de point.', 'individuel : énigme résolue, réponse fausse, aucune réponse');
  ok((await txt(zs(30) + ' .enq-etat')) === 'Hypothèse juste. Premier joueur juste : +2 points.' && (await txt(zs(31) + ' .enq-etat')) === 'Hypothèse juste. Un autre joueur a été plus rapide : pas de prime.', 'individuel : la prime se joue entre joueurs');
  ok((await txt(zs(32) + ' .enq-bar')).includes('plus 2 au premier joueur juste'), 'individuel : prime annoncée « au premier joueur juste »');
  const t5s = (await txt(zs(5))).replace(/ /g, ' ');
  ok(t5s.includes('Votre réponse est déposée et scellée : « essai ». Résultat à la clôture') && !/déposées?\s+dans/.test(t5s) && (await txt(zs(5) + ' .enq-de small')) === 'Votre dé', 'individuel : réponse scellée sans décompte, « Votre dé »');
  ok(await page.locator('#zS li[data-f="s02"] .enq-cpt').count() === 0 && (await page.locator('#zS [data-carte="s02"]').getAttribute('aria-label')).includes('votre tampon : hors de cause ?'), 'individuel : son tampon se voit, sans décompte');
  await page.check('#zS input[name="enq6"][value="0"]');
  await page.click('#zS [data-rep="6"]');
  ok((await txt(zs(6) + ' .enq-warn')) === 'Une seule réponse, définitive.', 'individuel : avertissement avant le dépôt, sans majorité ni concertation');
  await page.evaluate(() => { window.solo.refus = [409, 'deja']; });
  await page.click('#zS [data-envoi="6"]');
  await page.waitForSelector(zs(6) + ' .enq-err');
  ok((await txt(zs(6) + ' .enq-err')) === 'Votre réponse est déjà déposée : une seule par énigme.', 'individuel : refus du serveur redit sans « membre »');
  await page.fill('#zS #enq32', 'essai');
  await page.click('#zS [data-rep="32"]');
  ok((await txt(zs(32) + ' .enq-warn')) === 'Une seule hypothèse, définitive.', 'individuel : avertissement de la quête, sans majorité');
  await page.click('#zS [data-carte="s03"]');
  await page.click('.enq-zoom [data-tp][data-t="h"]');
  await page.waitForSelector('.enq-zoom .enq-err');
  const zt = await txt('.enq-zoom');
  ok((await txt('.enq-zoom .enq-err')) === "L'album n'est pas encore ouvert." && !interdit.test(zt), 'individuel : carte en grand et refus de tampon sans mot de brigade');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.solo.fiche = false; window.solo.bloc.maj(window.solo.Q); document.querySelectorAll('#zS details').forEach(d => { d.open = true; }); });
  const s2 = (await lu()).replace(/ /g, ' ');
  ok(s2.includes("Pour répondre, il faut votre fiche d'identification.") && !interdit.test(s2), 'individuel : sans fiche, seule la fiche est demandée');
  await page.locator('#zS').screenshot({ path: path.join(dossier, '10-individuel.png') });
  // Le même état sans `solo` retrouve les formules de brigade : le mode individuel ne change rien pour le groupe principal.
  await page.evaluate(() => { window.solo.fiche = true; delete window.solo.Q.solo; window.solo.bloc.maj(window.solo.Q); document.querySelectorAll('#zS details').forEach(d => { d.open = true; }); });
  const s3 = (await lu()).replace(/ /g, ' ');
  ok((await page.locator('#zS').getAttribute('aria-label')) === "L'enquête des brigades" && s3.includes('Votre brigade : 4 points sur 40. La réponse majoritaire compte.') && s3.includes('Album de la brigade') && s3.includes('Énigme acquise par la brigade.') && s3.includes('Première brigade : +2 points.')
    && await page.locator('#zS #enqT5').count() === 1 && await page.locator('#zS li[data-f="s02"] .enq-cpt').count() === 1 && await page.locator('#zS #enqNotice').isVisible(), 'groupe principal : rien ne change (formules de brigade, classement, décompte, notice)');
  await page.evaluate(() => { window.solo.bloc.maj(null); document.getElementById('zS').remove(); });
  // Générique : à la dernière image d'un film de l'enquête, un mini-lecteur flottant lance la chanson. Le fichier n'est
  // demandé qu'à ce moment-là ; un film interrompu ne déclenche rien ; partie ou question au chrono : pause et effacement.
  const sonsDemandes = [];
  let chansonAbsente = false;
  await page.route('**/audio/*.mp3', r => { const f = r.request().url().split('/').pop(); sonsDemandes.push(f); if (chansonAbsente && f.startsWith('generique')) return r.fulfill({ status: 404, body: '' }); r.fulfill({ contentType: 'audio/mpeg', body: fs.readFileSync(path.join(racine, 'audio', f)) }); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    // Un contrôle précédent bloque exprès le stockage du navigateur : on le rétablit à partir d'un cadre neuf.
    const c = document.createElement('iframe'); document.body.append(c);
    ['getItem', 'setItem', 'removeItem', 'clear'].forEach(k => { Storage.prototype[k] = c.contentWindow.Storage.prototype[k]; });
    try { localStorage.clear(); } catch (e) {}
    const A = window.Audio; window.sons = []; window.Audio = function () { const a = new A(); window.sons.push(a); return a; }; // pour suivre les sons créés par le bloc
    const z = document.createElement('section'); z.id = 'zG'; document.body.prepend(z);
    const fiches = [1, 2, 3].map(i => ({ id: 'g' + i, cat: 'Personnages', nom: 'Personnage factice ' + i, vue: 1 }));
    const Q = { titre: 'Affaire factice', points: 0, max: 40, jour: 26, fiches, denouement: 'Dénouement factice.',
      amorces: [{ n: 2, titre: 'Synopsis', texte: 'Synopsis factice.' }, { n: 3, titre: 'Tableaux', texte: 'La fiche.', fiche: true }],
      enigmes: [{ k: 1, jour: 4, etat: 'close', titre: 'Factice', enonce: 'Énoncé.', saisie: 'texte', resolue: true, revelation: 'Indice.' }] };
    window.gen = { Q, bloc: window.PharmacoEnquete.monter(z, { envoyer: async () => ({ status: 200, j: {} }), film: async tete => ({ status: 200, j: { film: tete ? true : '' } }), peutRepondre: () => true }) };
    window.gen.bloc.maj(Q);
    window.gen.son = () => window.sons.find(a => /generique/.test(a.src || ''));
    window.gen.amb = () => window.sons.find(a => /ambiance/.test(a.src || ''));
    window.gen.fin = sel => document.querySelector(sel).dispatchEvent(new Event('ended'));
  });
  // Le film passe en plein écran à la lecture : le banc en sort, sinon le film recouvre toute la page (lecteur compris).
  const sortirDuPleinEcran = async () => { await page.waitForFunction(() => document.fullscreenElement, null, { timeout: 1500 }).catch(() => {}); await page.evaluate(() => (document.fullscreenElement ? document.exitFullscreen() : null)).catch(() => {}); await page.waitForFunction(() => !document.fullscreenElement); };
  await page.click('#zG [data-ouv]');
  await page.waitForSelector('#zG .enq-ouv video');
  await sortirDuPleinEcran();
  // À la dernière image, le film quitte le plein écran : sinon il cache le lecteur.
  const reste = await page.evaluate(async () => { const v = document.querySelector('#zG .enq-ouv video'); try { await v.requestFullscreen(); } catch (e) { return 'refus'; } const avant = document.fullscreenElement === v; window.gen.pleinAvant = avant; return avant ? 'plein' : 'non'; });
  if (reste === 'plein') {
    await page.evaluate(() => { const j = document.createElement('div'); j.className = 'eg-ill jeu'; j.id = 'fauxJeu0'; document.body.append(j); window.gen.fin('#zG .enq-ouv video'); }); // partie en cours : pas de générique, mais le film sort quand même du plein écran
    await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 3000 }).catch(() => {});
    ok(await page.evaluate(() => !document.fullscreenElement) && await page.locator('.enq-gen').count() === 0, 'générique : à sa dernière image, le film quitte le plein écran');
    await page.evaluate(() => document.getElementById('fauxJeu0').remove());
  } else ok(false, 'générique : plein écran indisponible dans ce navigateur d\'essai, sortie non contrôlée');
  await page.evaluate(() => { const v = document.querySelector('#zG .enq-ouv video'); v.dispatchEvent(new Event('play')); v.dispatchEvent(new Event('pause')); });
  await page.waitForTimeout(200);
  ok(await page.locator('.enq-gen').count() === 0 && !sonsDemandes.some(f => f.startsWith('generique')), 'générique : rien avant la fin d\'un film (ni lecteur, ni fichier demandé), film interrompu compris');
  await page.evaluate(() => window.gen.fin('#zG .enq-ouv video'));
  await page.waitForFunction(() => { const b = document.querySelector('.enq-gen [data-gen=jeu]'); return b && b.getAttribute('aria-label') === 'Mettre le générique en pause'; });
  await page.evaluate(() => document.querySelector('.enq-gen').getAnimations().forEach(a => a.finish()));
  const g1 = await page.evaluate(() => { const g = document.querySelector('.enq-gen'), r = g.getBoundingClientRect(), s = getComputedStyle(g); return { fixe: s.position, bas: innerHeight - r.bottom, dedans: r.left >= 0 && r.right <= innerWidth, haut: r.height, corps: g.parentNode === document.body, cale: document.querySelectorAll('.enq-gen-cale').length, joue: !window.gen.son().paused, z: Number(s.zIndex), boutons: [...g.querySelectorAll('button')].map(b => b.offsetWidth).join() }; });
  ok(sonsDemandes.filter(f => f.startsWith('generique')).length === 1 && g1.joue && await page.locator('.enq-gen').count() === 1, 'générique : à la dernière image du film d\'ouverture, la chanson est demandée une fois et part toute seule');
  ok(g1.fixe === 'fixed' && g1.corps && g1.bas >= 8 && g1.bas <= 14 && g1.dedans && g1.haut <= 72 && g1.cale === 1 && g1.boutons === '44,44' && g1.z < 1000 && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'générique : mini-lecteur fixe en bas de l\'écran, sous les fenêtres plein écran du site, boutons de 44 px, pas de défilement horizontal à 390 px ' + JSON.stringify([Math.round(g1.bas), Math.round(g1.haut)]));
  ok((await txt('.enq-gen b')) === "Enquête en Pharmaco" && (await page.locator('.enq-gen').getAttribute('aria-label')) === "Générique de l'enquête" && (await page.locator('.enq-gen [data-gen=fin]').getAttribute('aria-label')) === 'Fermer le lecteur', 'générique : lecteur et boutons nommés');
  await page.waitForFunction(() => window.gen.son().currentTime > 0.3);
  const tAvant = await page.evaluate(() => { const t = window.gen.son().currentTime; window.gen.fin('#zG .enq-ouv video'); return t; });
  await page.waitForTimeout(300);
  ok(await page.locator('.enq-gen').count() === 1 && await page.evaluate(t => window.gen.son().currentTime >= t && !window.gen.son().paused, tAvant), 'générique : film revu jusqu\'au bout pendant la chanson, un seul lecteur, la chanson ne repart pas de zéro');
  // La musique d'ambiance se tait tant que le générique joue, et reprend après.
  await page.click('.enq-gen [data-gen=jeu]');
  await page.waitForFunction(() => document.querySelector('.enq-gen [data-gen=jeu]').getAttribute('aria-label') === 'Lire le générique', null, { timeout: 3000 }).catch(() => {});
  ok(await page.evaluate(() => window.gen.son().paused) && (await page.locator('.enq-gen [data-gen=jeu]').getAttribute('aria-label')) === 'Lire le générique' && (await txt('.enq-gen small')).includes('en pause'), 'générique : pause par le bouton, dite dans le lecteur');
  await page.locator('#zG [data-mus]').scrollIntoViewIfNeeded();
  await page.click('#zG [data-mus]');
  await page.waitForFunction(() => { const a = window.gen.amb(); return a && !a.paused && a.volume > 0.3; }, null, { timeout: 6000 }).catch(async () => console.log('  état :', JSON.stringify(await page.evaluate(() => ({ sons: window.sons.map(a => [a.src.split('/').pop(), a.paused, a.volume, a.error && a.error.code]), bouton: document.querySelector('#zG [data-mus]').textContent, cache: document.hidden, parent: Boolean(document.getElementById('zG').offsetParent) })))));
  await page.click('.enq-gen [data-gen=jeu]');
  await page.waitForFunction(() => { const a = window.gen.amb(); return !window.gen.son().paused && a.paused; }, null, { timeout: 5000 });
  ok(true, 'générique : la musique d\'ambiance se tait tant qu\'il joue');
  // Partie ou question au chrono : pause et effacement, puis retour en pause.
  await page.evaluate(() => { const t = document.createElement('div'); t.id = 'egTime'; document.body.append(t); });
  await page.waitForFunction(() => document.querySelector('.enq-gen').hidden && window.gen.son().paused, null, { timeout: 3000 });
  ok(await page.locator('.enq-gen').isHidden(), 'générique : question au chrono, le lecteur se tait et s\'efface');
  await page.evaluate(() => { document.getElementById('egTime').remove(); const j = document.createElement('div'); j.className = 'eg-ill jeu'; j.id = 'fauxJeu'; document.body.append(j); });
  await page.waitForTimeout(900);
  ok(await page.locator('.enq-gen').isHidden() && await page.evaluate(() => window.gen.son().paused), 'générique : jeu d\'adresse en cours, toujours effacé');
  await page.evaluate(() => { window.gen.fin('#zG .enq-ouv video'); });
  ok(await page.evaluate(() => window.gen.son().paused), 'générique : rien ne repart pendant une partie');
  await page.evaluate(() => document.getElementById('fauxJeu').remove());
  await page.waitForFunction(() => !document.querySelector('.enq-gen').hidden, null, { timeout: 3000 });
  ok(await page.evaluate(() => window.gen.son().paused) && (await page.locator('.enq-gen [data-gen=jeu]').getAttribute('aria-label')) === 'Lire le générique', 'générique : après la partie, le lecteur revient, en pause, reprise au toucher');
  await page.waitForFunction(() => { const a = window.gen.amb(); return a && !a.paused; }, null, { timeout: 5000 });
  ok(true, 'générique : en pause, la musique d\'ambiance reprend');
  // Un autre son de la page démarre : le générique s'efface devant lui.
  await page.click('.enq-gen [data-gen=jeu]');
  await page.waitForFunction(() => !window.gen.son().paused);
  await page.evaluate(() => { const v = document.createElement('audio'); v.id = 'autreSon'; document.body.append(v); Object.defineProperty(v, 'paused', { get: () => false }); v.dispatchEvent(new Event('play')); });
  ok(await page.evaluate(() => window.gen.son().paused), 'générique : un autre son de la page démarre, il se met en pause');
  await page.evaluate(() => document.getElementById('autreSon').remove());
  // Fermer, puis film de clôture : le lecteur revient et repart du début.
  await page.click('.enq-gen [data-gen=fin]');
  ok(await page.locator('.enq-gen').count() === 0 && await page.locator('.enq-gen-cale').count() === 0, 'générique : « Fermer » retire le lecteur et sa cale');
  await page.waitForSelector('#zG .enq-film [data-film]');
  await page.evaluate(() => { const v = document.createElement('video'); v.id = 'fauxFilm'; document.querySelector('#zG .enq-film').append(v); v.dispatchEvent(new Event('ended')); });
  await page.waitForFunction(() => { const b = document.querySelector('.enq-gen [data-gen=jeu]'); return b && b.getAttribute('aria-label') === 'Mettre le générique en pause'; });
  ok(await page.locator('.enq-gen').count() === 1, 'générique : il part aussi à la dernière image du film de clôture');
  await page.setViewportSize({ width: 320, height: 700 });
  ok(await page.evaluate(() => { const r = document.querySelector('.enq-gen').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }), 'générique : tient à 320 px sans défilement horizontal');
  await page.setViewportSize({ width: 390, height: 844 });
  // Poste partagé : le joueur est oublié, le lecteur se ferme.
  await page.evaluate(() => { window.PharmacoAcces = { identite: () => ({ pseudo: 'x' }) }; window.dispatchEvent(new Event('pharmaco-joueur')); });
  const encoreLa = await page.locator('.enq-gen').count();
  await page.evaluate(() => { window.PharmacoAcces = { identite: () => null }; window.dispatchEvent(new Event('pharmaco-joueur')); });
  ok(encoreLa === 1 && await page.locator('.enq-gen').count() === 0, 'générique : déconnexion du joueur, le lecteur se ferme (et seulement alors)');
  // Lecture refusée par le navigateur : le lecteur paraît quand même, bouton de lecture mis en avant.
  await page.evaluate(() => { window.gen.jouer = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException('refus', 'NotAllowedError')); }; document.getElementById('fauxFilm').dispatchEvent(new Event('ended')); });
  await page.waitForSelector('.enq-gen.att');
  ok((await txt('.enq-gen small')) === "Touchez lecture pour l'écouter" && (await page.locator('.enq-gen [data-gen=jeu]').getAttribute('aria-label')) === 'Lire le générique' && (await page.locator('.enq-gen.att .enq-gen-j').evaluate(n => getComputedStyle(n).outlineStyle)) === 'solid', 'générique : lecture refusée, le lecteur s\'affiche avec son bouton de lecture mis en avant');
  await page.evaluate(() => { HTMLMediaElement.prototype.play = window.gen.jouer; });
  await page.click('.enq-gen [data-gen=jeu]');
  await page.waitForFunction(() => !document.querySelector('.enq-gen').classList.contains('att') && !window.gen.son().paused);
  ok(true, 'générique : un toucher sur lecture lance la chanson');
  // La chanson arrive à sa fin : le lecteur se ferme seul.
  await page.evaluate(() => window.gen.son().dispatchEvent(new Event('ended')));
  ok(await page.locator('.enq-gen').count() === 0 && await page.locator('.enq-gen-cale').count() === 0, 'générique : la chanson finie, le lecteur se ferme seul');
  await page.evaluate(() => document.getElementById('fauxFilm').dispatchEvent(new Event('ended')));
  await page.waitForSelector('.enq-gen');
  // Mouvement réduit : le lecteur s'affiche, sans animation.
  await page.click('.enq-gen [data-gen=fin]');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => document.getElementById('fauxFilm').dispatchEvent(new Event('ended')));
  await page.waitForSelector('.enq-gen');
  ok((await page.locator('.enq-gen').evaluate(n => getComputedStyle(n).animationName)) === 'none', 'générique : mouvement réduit, lecteur affiché sans animation');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // Le bloc se vide (plus d'enquête pour ce joueur) : le lecteur se ferme.
  await page.evaluate(() => window.gen.bloc.maj(null));
  ok(await page.locator('.enq-gen').count() === 0, 'générique : le bloc se vide, le lecteur se ferme');
  // La chanson ne se charge pas : rien ne reste à l'écran, le bloc est intact.
  chansonAbsente = true;
  await page.evaluate(() => { window.gen.bloc.maj(window.gen.Q); });
  await page.evaluate(() => { const v = document.querySelector('#zG .enq-ouv video'); v.dispatchEvent(new Event('ended')); }); // le film déjà ouvert est resté dans le bloc
  await page.waitForTimeout(800);
  ok(await page.locator('.enq-gen').count() === 0 && await page.locator('.enq-gen-cale').count() === 0 && await page.locator('#zG #enqT2').count() === 1, 'générique : chanson introuvable, aucun lecteur, le bloc reste comme avant');
  await page.evaluate(() => { window.gen.bloc.maj(null); document.getElementById('zG').remove(); });
  await page.evaluate(() => window.PharmacoEnquete.monter(document.getElementById('zone')).maj(null));
  ok(await page.locator('#zone').isHidden(), 'sans champ enquete : le bloc se cache');
  ok(erreurs.length === 0, 'aucune erreur de script' + (erreurs.length ? ' : ' + erreurs.join(' | ') : ''));
  // Zone du haut : films et chanson. Le film du 25 n'y paraît qu'à partir du 25, le film de clôture avec le dénouement,
  // la chanson (le générique, à la demande) dès que l'album est acquis ; ordre : ouverture, 25, clôture, musique, chanson.
  chansonAbsente = false;
  await page.evaluate(() => {
    document.querySelectorAll('.enq-gen,.enq-gen-cale').forEach(n => n.remove());
    const z = document.createElement('section'); z.id = 'zF'; document.body.prepend(z);
    const Q = { titre: 'Affaire factice', points: 0, max: 40, jour: 24, fiches: [{ id: 'h1', cat: 'Personnages', nom: 'Personnage factice', vue: 1 }],
      amorces: [{ n: 2, titre: 'Synopsis', texte: 'Synopsis factice.' }, { n: 3, titre: 'Tableaux', texte: 'La fiche.', fiche: true }],
      enigmes: [{ k: 1, jour: 4, etat: 'close', titre: 'Factice', enonce: 'Énoncé.', saisie: 'texte', resolue: true, revelation: 'Indice.' }] };
    window.zf = { Q, bloc: window.PharmacoEnquete.monter(z, { envoyer: async () => ({ status: 200, j: {} }), film: async tete => ({ status: 200, j: { film: tete ? true : '' } }), peutRepondre: () => true }) };
    window.zf.bloc.maj(Q);
  });
  const zoneF = () => page.evaluate(() => [...document.querySelectorAll('#zF .enq-ouv,#zF .enq-f25,#zF .enq-film,#zF .enq-mus,#zF .enq-chn')].filter(n => n.offsetParent !== null).map(n => n.className).join(' '));
  ok((await zoneF()) === 'enq-ouv enq-mus enq-chn', 'zone du haut le 24 : film d\'ouverture, musique, chanson ; ni film du 25 ni film de clôture');
  await page.evaluate(() => { window.zf.Q.jour = 25; window.zf.bloc.maj(window.zf.Q); });
  ok((await zoneF()) === 'enq-ouv enq-f25 enq-mus enq-chn', 'zone du haut le 25 : le film du 25 paraît après le film d\'ouverture');
  await page.evaluate(() => { window.zf.Q.jour = 31; window.zf.Q.denouement = 'Dénouement factice.'; window.zf.bloc.maj(window.zf.Q); });
  await page.waitForSelector('#zF .enq-film [data-film]');
  ok((await zoneF()) === 'enq-ouv enq-f25 enq-film enq-mus enq-chn', 'zone du haut au dénouement : le film de clôture rejoint les deux autres, avant la musique');
  await page.locator('#zF').screenshot({ path: path.join(dossier, 'zone-films.png') }).catch(() => {});
  await page.click('#zF [data-f25]');
  ok(await page.locator('#zF .enq-f25 video').evaluate(v => /enquete-25-banc\.mp4$/.test(v.src)), 'film du 25 : le bouton pose le film de la goutte du 25');
  await page.waitForTimeout(400);
  await page.evaluate(() => { if (document.fullscreenElement) return document.exitFullscreen(); });
  await page.waitForFunction(() => !document.fullscreenElement);
  // Dernier message de l'amorce : repliable, choix gardé d'un rendu à l'autre ; un message plus récent arrive déplié.
  ok(await page.locator('#zF .enq-am details').evaluate(d => d.open) && (await txt('#zF .enq-am summary')) === 'Tableaux', 'amorce : le dernier message arrive déplié, son titre en bouton');
  await page.click('#zF .enq-am summary');
  await page.evaluate(() => window.zf.bloc.maj(window.zf.Q));
  ok(await page.locator('#zF .enq-am details').evaluate(d => !d.open), 'amorce : repliée, elle le reste au rendu suivant');
  await page.evaluate(() => { window.zf.Q.amorces.push({ n: 4, titre: 'Suite', texte: 'Message suivant.', fiche: true }); window.zf.bloc.maj(window.zf.Q); });
  ok(await page.locator('#zF .enq-am details').evaluate(d => d.open) && (await txt('#zF .enq-am summary')) === 'Suite', 'amorce : un message plus récent arrive déplié');
  // Boutons de la zone : compacts (40 px au moins), en relief.
  ok(await page.evaluate(() => [...document.querySelectorAll('#zF .enq-ouv button,#zF .enq-mus button,#zF .enq-chn button')].every(b => { const r = b.getBoundingClientRect(), c = getComputedStyle(b); return r.height >= 40 && r.height <= 46 && c.boxShadow !== 'none'; })), 'zone du haut : boutons compacts, 40 px au moins, en relief');
  await page.locator('#zF').screenshot({ path: path.join(dossier, 'zone-boutons.png') }).catch(() => {});
  // Carte en grand : l'inclinaison suit la souris en douceur (cible lissée image par image) et revient à plat.
  await page.click('#zF [data-carte]');
  await page.waitForSelector('.enq-zoom .enq-zi.tl');
  const bz = await page.locator('.enq-zoom .enq-zi').boundingBox();
  await page.mouse.move(bz.x + bz.width * .9, bz.y + bz.height * .5);
  await page.waitForTimeout(60);
  const ry1 = await page.locator('.enq-zoom .enq-zi').evaluate(e => parseFloat(e.style.getPropertyValue('--ry')) || 0);
  await page.waitForTimeout(700);
  const ry2 = await page.locator('.enq-zoom .enq-zi').evaluate(e => parseFloat(e.style.getPropertyValue('--ry')) || 0);
  ok(ry2 > 8 && ry1 < ry2, 'carte en grand : elle penche vers la souris, progressivement (' + ry1 + ' puis ' + ry2 + ' degrés)');
  await page.mouse.move(2, 2);
  await page.waitForTimeout(1200);
  ok(Math.abs(await page.locator('.enq-zoom .enq-zi').evaluate(e => parseFloat(e.style.getPropertyValue('--ry')) || 0)) < .01, 'carte en grand : elle revient à plat');
  await page.click('.enq-zoom [data-fin]');
  await page.click('#zF [data-chn]');
  await page.waitForSelector('.enq-gen');
  ok(await page.locator('.enq-gen').count() === 1, 'chanson de l\'enquête : le bouton ouvre le lecteur du générique');
  await page.click('.enq-gen [data-gen=fin]');

  await nav.close();
  console.log(echecs ? echecs + ' échec(s)' : 'Tout est bon. Captures : ' + dossier);
  process.exit(echecs ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
