// Vue « Salle d'arcade » du tableau de bord (tableau.js, tableau-arcade.js ; demande du pharmacien, 31 décembre) : vrais serveurs
// (api/arcade.js, api/stats.js) sur un magasin simulé, vraie page dans Chromium. Joueurs et parties factices, code factice, banque jamais ouverte.
// Usage : node outils/essai-tableau-arcade.js <dossier des captures> [tel|petit|ipad|ordi|calme]   (sans format : tous, l'un après l'autre)
const http = require('http'), fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), OUT = process.argv[2] || require('os').tmpdir(), QUOI = process.argv[3];
fs.mkdirSync(OUT, { recursive: true });
Object.assign(process.env, { VOTE_CODE: 'poche-1234', BLOB_READ_WRITE_TOKEN: 'x', ADMIN_CODE: 'administration-factice', ADMIN_JOUEUR: 'Essaia', STATS_JOURNAL: '1' });
const store = new Map(); let etagN = 0;
const fake = {
  async get(p) { const f = store.get(p); return f ? { statusCode: 200, stream: new Response(f.body).body, headers: new Headers(), blob: { etag: 'W/' + f.etag } } : null; },
  async put(p, body, o) { const g = store.get(p); if (o.ifMatch ? (!g || g.etag !== o.ifMatch) : (g && !o.allowOverwrite)) throw new Error('précondition'); store.set(p, { body: String(body), etag: 'e' + (++etagN) }); return { pathname: p }; },
};
const blobId = require.resolve('@vercel/blob', { paths: [R] }); require.cache[blobId] = { id: blobId, filename: blobId, loaded: true, exports: fake };
const arcade = require(path.join(R, 'api/arcade.js')), stats = require(path.join(R, 'api/stats.js'));
arcade.toutOuvert = true; let lots = false; // le calendrier des libérations a son banc (essai-arcade-lots.js) ; ici, seul son affichage est contrôlé
let simule = 0; arcade.maintenant = stats.maintenant = () => new Date(simule); const le = iso => { simule = new Date(iso).getTime(); };
const pose = (f, o) => store.set(f, { body: JSON.stringify(o), etag: 'e' + (++etagN) }), C = 'poche-1234', A = 'administration-factice';
const NOMS = Array.from({ length: 24 }, (_, i) => 'Essai' + String.fromCharCode(97 + i)), JEUX = [...arcade.salle.jeux.keys()];
const appel = b => new Promise(ok => { const res = { status(c) { this.c = c; return this; }, json(o) { ok({ s: this.c || 200, j: JSON.parse(JSON.stringify(o)) }); }, setHeader() {} }; arcade({ method: 'POST', body: b }, res); });
let n = 0; const ko = [], ok = (c, m, d) => { n++; if (!c) { ko.push(m); console.log('KO', m, d === undefined ? '' : JSON.stringify(d).slice(0, 500)); } };
const vider = () => { store.clear(); pose('enigme.json', Object.fromEntries(NOMS.map((p, i) => [p.toLowerCase(), { p, l: p, b: i % 5, a: [1, 2, 3], t: Date.UTC(2026, 10, 27), r: {}, s: {} }]))); pose('participants.json', { noms: NOMS }); };
let g = 7; const al = () => { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; };
const partie = async (i, jeu, niveau) => { const r = await appel({ action: 'partie', code: C, prenom: NOMS[i], jeu, niveau, score: 100 * niveau, duree: 40 + 20 * niveau, stats: {}, initiales: i < 12 ? 'X' + String.fromCharCode(65 + i) + 'Z' : undefined }); if (r.s !== 200) throw new Error('partie refusée ' + JSON.stringify(r)); };
// Une salle vivante. Cas voulus : escalade trop dure, serpent trop facile, voile jamais jouée, rugby joué par deux personnes seulement,
// judo joué seulement le 10 janvier, journée où une seule personne est venue.
async function peupler() {
  vider(); const libres = JEUX.filter(x => !['escalade', 'serpent', 'voile', 'rugby', 'judo'].includes(x));
  for (const d of [6, 7, 8, 9, 12, 13, 15]) { le('2027-01-' + String(d).padStart(2, '0') + 'T12:00:00+01:00'); for (let i = 0; i < 24; i++) if (al() < 0.45) for (let k = 0; k < 4; k++) { let v = 1; while (v < 12 && al() < 0.7) v++; await partie(i, libres[Math.floor(al() * libres.length)], v); } }
  for (let i = 0; i < 6; i++) { await partie(i, 'escalade', 1 + (i === 0)); await partie(i, 'escalade', 1); await partie(i, 'serpent', 10); await partie(i, 'serpent', 9); }
  for (const [i, c] of [[0, 'neiges'], [1, 'neiges'], [2, 'neiges'], [1, 'eaux']]) { const x = await appel({ code: C, prenom: NOMS[i], jeu: 'coupe-' + c, niveau: 1, score: 3000 + 10 * i, initiales: 'X' + String.fromCharCode(65 + i) + 'Z', medaille: 2 }); if (x.s !== 200) throw new Error('coupe refusée ' + JSON.stringify(x.j).slice(0, 200)); }
  await partie(1, 'rugby', 4); await partie(2, 'rugby', 6);
  le('2027-01-10T12:00:00+01:00'); for (let k = 0; k < 5; k++) await partie(3, 'judo', 2); await partie(3, 'escalade', 1);
}

const TY = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };
let panne = false, plus = null, tournois = true; const srv = http.createServer(async (q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]); s.setHeader('Date', new Date(simule).toUTCString());
  if (u.startsWith('/api/')) {
    let d = ''; for await (const c of q) d += c; try { q.body = d ? JSON.parse(d) : undefined; } catch (e) {} s.status = c => { s.statusCode = c; return s; }; s.json = o => { s.setHeader('content-type', 'application/json'); s.end(JSON.stringify(plus && q.body && q.body.tableau ? Object.assign({}, o, plus) : o)); };
    if (u === '/api/arcade') return panne ? s.status(503).json({}) : arcade(q, s); if (u === '/api/stats') return stats(q, s); if (u === '/api/votes') return s.status(200).json(q.method === 'GET' ? { ready: true } : { votes: [] });
    if (u === '/api/enigme') return q.method === 'GET' ? s.status(200).json({ ready: true }) : s.status(503).json({}); return s.status(404).json({});
  }
  if (u === '/arcade/tournois-admin.js') { if (!tournois) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': 'text/javascript' }); return s.end('window.PharmacoTournoisAdmin=(el,code)=>{el.textContent="atelier des tournois "+(code()==="administration-factice");};'); } // doublure : le vrai fichier a son banc (essai-arcade-tournois.js)
  const f = path.join(R, u === '/' ? 'index.html' : u); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TY[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});

const FORMATS = { ordi: [1280, 900], tel: [390, 844], petit: [320, 640], ipad: [820, 1180], calme: [390, 844] };
async function format(QUI, b) {
  const [w, ht] = FORMATS[QUI], doigt = QUI !== 'ordi', ctx = await b.newContext({ viewport: { width: w, height: ht }, deviceScaleFactor: 1, hasTouch: doigt, isMobile: doigt, reducedMotion: QUI === 'calme' ? 'reduce' : 'no-preference' }), base = 'http://127.0.0.1:' + srv.address().port;
  const m = x => QUI + ' ' + x, W = (p, ms) => p.waitForTimeout(ms), txt = (p, s) => p.textContent(s).then(x => x.replace(/[\u00a0\u202f]/g, ' '));
  const ouvrir = async () => {
    const p = await ctx.newPage(); p.on('pageerror', e => ok(false, m('erreur de page : ' + e.message)));
    await p.addInitScript(([dec, j, lots]) => { if (!lots) window.PharmacoArcadeToutOuvert = true; const D = Date, f = D.now.bind(D); window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(f() + dec); } static now() { return f() + dec; } }; localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: j, jour: new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date()) })); }, [simule - Date.now(), NOMS[0], lots]);
    await p.goto(base + '/#tableau-de-bord'); await p.waitForSelector('#tdbCode', { timeout: 9000 }); await p.fill('#tdbCode', A); await p.keyboard.press('Enter'); await p.waitForSelector('.ta-vues', { timeout: 9000 }); await W(p, 900); return p;
  };
  const large = p => p.evaluate(() => { const r = document.querySelector('.tdb'), B = r.querySelector('.tdb-boite').getBoundingClientRect(); return r.scrollWidth <= r.clientWidth && document.documentElement.scrollWidth <= innerWidth && [...r.querySelectorAll('.tdb-corps .tdb-sec,.ta-reps,.ta-vues,.ta-b,.tdb-tuile')].every(e => { const x = e.getBoundingClientRect(); return !x.width || (x.left >= B.left - 1 && x.right <= B.right + 1 && (e.matches('.tdb-sec') || e.scrollWidth <= e.clientWidth + 1)); }); });
  const petites = (p, s) => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.offsetHeight && e.offsetHeight < 44).map(e => (e.id || e.textContent).slice(0, 24) + ' ' + e.offsetHeight), s);
  const photo = async (p, f) => { await p.evaluate(() => { document.querySelectorAll('.tdb img').forEach(i => { i.loading = 'eager'; }); const r = document.querySelector('.tdb'); r.style.position = 'absolute'; r.style.bottom = 'auto'; document.documentElement.style.overflow = ''; document.body.style.height = r.scrollHeight + 'px'; }); await W(p, 500); await p.locator('.tdb-boite').screenshot({ path: path.join(OUT, QUI + '-' + f + '.png') }); };

  // Avant l'ouverture : le concours d'abord, la vue arcade dit la date.
  vider(); le('2027-01-05T18:00:00+01:00'); let p = await ouvrir(); ok(await p.getAttribute('[data-volet="concours"]', 'aria-pressed') === 'true' && await p.$('#tdb-s-joueurs'), m('avant le 6 : le concours d\'office'));
  await p.click('[data-volet="arcade"]'); ok(/ouvre le mercredi 6 janvier 2027/.test(await txt(p, '.tdb-corps')) && await p.evaluate(() => document.activeElement.dataset.volet === 'arcade'), m('avant le 6 : la vue arcade dit la date, le foyer suit')); ok(/atelier des tournois true/.test(await txt(p, '#tdb-s-tournois')), m('avant le 6, sans partie : les tournois se préparent déjà, avec le code en mémoire')); await p.evaluate(() => localStorage.removeItem('pm-tdb-prefs')); await p.close();

  // Bornes libérées par lots : le 9 janvier, neuf ouvertes ; les autres attendent, sans passer pour délaissées.
  vider(); lots = true; const O9 = ['bowling', 'flipper', 'blisters', 'pastilles', 'volley', 'badminton', 'tennis', 'handball', 'basket']; le('2027-01-09T12:00:00+01:00'); for (let i = 0; i < 4; i++) for (const x of O9.slice(0, 7)) await partie(i, x, 3 + i); p = await ouvrir();
  const G = await txt(p, '.tdb-corps'), J0 = await p.evaluate(() => document.querySelector('.ta-al>div').textContent); ok(/^2 Jamais jouées/.test(J0), m('lots : jamais jouées, parmi les seules bornes ouvertes'), J0); ok(/Bornes jouées7 \/ 9/.test(G) && /9 bornes ouvertes sur 47/.test(G), m('lots : bornes jouées sur bornes ouvertes')); ok(/Eaux ?pas encore ouverte/.test(G) && /Ballons et raquettes ?2,4 par borne, 5 bornes/.test(G), m('lots : moyennes sur les bornes ouvertes'), await txt(p, '.ta-dl'));
  await p.click('[data-ta="tout"]'); const Z = await p.evaluate(() => [...document.querySelectorAll('#taB .ta-b')].map(e => /Ouvre le/.test(e.textContent))); ok(Z.length === 47 && Z.indexOf(true) === 9 && Z.slice(9).every(Boolean), m('lots : les bornes fermées en fin de grille, avec leur date')); await p.click('#taB [data-borne="caisses"]'); ok(/elle ouvre le 24 janvier/.test(await txt(p, '.tdb-pan')), m('lots : fiche d\'une borne fermée')); await p.evaluate(() => localStorage.removeItem('pm-tdb-prefs')); await p.close(); lots = false;

  // Salle vivante.
  await peupler(); le('2027-01-16T18:00:00+01:00'); plus = null; p = await ouvrir(); const T = (await appel({ code: A, tableau: true })).j;
  ok(await p.getAttribute('[data-volet="arcade"]', 'aria-pressed') === 'true' && !(await p.$('#tdb-s-joueurs')), m('après le 6 : la vue arcade d\'office, sans la table des joueurs'));
  const X = await txt(p, '.tdb-corps'); ok(!NOMS.some(x => X.toLowerCase().includes(x)), m('aucun nom')); ok(X.includes('Parties' + Object.values(T.jours).reduce((t, x) => t + x.p, 0)) && X.includes('Joueurs venus' + T.joueurs), m('total des parties et joueurs, ceux du serveur'));
  const total = Object.values(T.jours).reduce((t, x) => t + x.p, 0), Hh = await p.evaluate(() => [...document.querySelectorAll('#tdb-s-a-heures .tdb-cols>div')].map(e => e.dataset.tip.replace(/<[^>]+>|\u00a0|\u202f/g, ' ')));
  ok(Hh.length === 24 && Hh[12].includes(total + ' parties') && Hh.filter(x => !/ 0 partie/.test(x)).length === 1, m('heures du vrai serveur : toutes les parties, à midi heure de Paris'), Hh[12]); const Kv = await txt(p, '#tdb-s-a-coupes'); ok(/neiges3 joueurs/.test(Kv) && /Moins de trois joueurs : 1 coupe\./.test(Kv) && /Jamais courues : 11 coupes/.test(Kv) && !/eaux/i.test(Kv), m('coupes du vrai serveur : une à un seul joueur, jamais nommée'), Kv);
  ok(!JSON.stringify((await appel({ code: C, prenom: NOMS[1], action: 'stats' })).j).includes('"heures"'), m('heures et coupes jamais servies à un joueur')); ok(await large(p), m('rien ne déborde'));
  if (doigt) { const q = await petites(p, '.ta-vues button,.ta-ch button,.ta-o select,.ta-o input,.ta-o button,.ta-al button,.ta-b,.ta-m,.tdb-ini button'); ok(!q.length, m('cibles de 44 px'), q); }
  const S = await p.evaluate(() => [...document.querySelectorAll('.ta-al>div')].map(d => d.textContent)); ok(/voile|régate/i.test(S[0]) && /ascension/i.test(S[1]) && /serpent/i.test(S[2]), m('signaux : jamais jouée, trop dure, trop facile'), S); ok(!S.join().match(/L'essai du préparatoire/), m('une borne à deux joueurs n\'est jamais signalée'));

  // Grille : tri, recherche, disciplines, tout voir.
  const noms = () => p.evaluate(() => [...document.querySelectorAll('#taB .ta-b')].map(e => e.dataset.borne)), nb0 = (await noms()).length; ok(nb0 === (w < 680 ? 10 : 18), m('grille : premières bornes seulement'), nb0); await p.click('[data-ta="tout"]'); ok((await noms()).length === 47 && await p.evaluate(k => document.activeElement === document.querySelectorAll('#taB .ta-b')[k], nb0), m('« Voir les 47 bornes » : toutes, le foyer va à la suivante'));
  const vus = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#taB .ta-b')].map(e => [e.dataset.borne, e.textContent.replace(/\u00a0/g, ' ')]))); const attendu = Object.values(T.jours).filter(x => x.j >= 3).reduce((t, x) => t + (x.b.escalade || 0), 0);
  ok(vus.escalade.includes(attendu + ' parties') && attendu === T.jeux.escalade.p - 1, m('borne : la partie de la journée à un seul joueur n\'est pas comptée'), vus.escalade); ok(/Moins de trois joueurs/.test(vus.rugby) && !/\d/.test(vus.rugby) && /Moins de trois joueurs/.test(vus.judo) && !/\d/.test(vus.judo) && /Aucun joueur/.test(vus.voile), m('bornes à un ou deux joueurs : aucun chiffre'), [vus.rugby, vus.judo]);
  await p.selectOption('#taTri', 'd'); ok((await noms())[0] === 'escalade', m('tri : la plus dure en tête')); await p.click('[data-ta="dis"][data-d="0"]'); ok((await noms()).length === T.q[0][1].length && (await noms()).every(x => T.q[0][1].includes(x)), m('une discipline : ses bornes')); await p.click('[data-ta="dis"][data-d="-1"]'); await p.fill('#taQ', 'regate'); ok((await noms()).join() === 'voile', m('recherche sans accent')); await p.fill('#taQ', 'zzz'); ok(/Aucune borne/.test(await txt(p, '#taB')), m('recherche vide dite')); await p.fill('#taQ', '');
  const plusS = await p.$('[data-ta="sig"]'); if (plusS) { const c = await plusS.textContent(); await plusS.click(); await W(p, 700); ok((await noms()).length === Number(c.match(/\d+/)[0]), m('« Voir les n » : le signal filtre la grille')); await p.click('[data-ta="sans-sig"]'); ok((await noms()).length === nb0, m('filtre retiré')); }

  // Fiches.
  await p.click('.ta-al [data-borne="escalade"]'); await p.waitForSelector('.tdb-pan'); let F = await txt(p, '.tdb-pan'); ok(/peut-être trop dure/.test(F) && /Parties par jour/.test(F) && /Niveau où finissent/.test(F), m('fiche : phrase, courbe, niveaux')); ok(await p.evaluate(() => { const e = document.querySelector('.tdb-pan'); return e.scrollWidth <= e.clientWidth; }), m('fiche : rien ne déborde'));
  ok(await p.evaluate(() => [...document.querySelectorAll('.tdb-pan .tdb-cols>div')].some(e => /10 janv/.test(e.dataset.tip) && /masqué/.test(e.dataset.tip) && !/\d+ partie/.test(e.dataset.tip))), m('fiche : la journée à un seul joueur est masquée')); if (doigt) { const q = await petites(p, '.tdb-pan button'); ok(!q.length, m('fiche : cibles de 44 px'), q); }
  await W(p, 450); await p.screenshot({ path: path.join(OUT, QUI + '-fiche.png') }); await p.click('.tdb-pan footer button:not([disabled])'); ok(!/peut-être trop dure/.test(await txt(p, '.tdb-pan h2')) && await p.$$eval('.tdb-pan', x => x.length) === 1, m('fiche suivante ou précédente')); await p.keyboard.press('Escape'); ok(!(await p.$('.tdb-pan')) && await p.$('.tdb') && await p.evaluate(() => document.activeElement.dataset.borne === 'escalade'), m('Échap ferme la fiche, le foyer revient'));
  await p.fill('#taQ', 'essai du'); await p.click('#taB [data-borne="rugby"]'); F = await txt(p, '.tdb-pan'); ok(/ne désigner personne/.test(F) && !(await p.$('.tdb-pan .tdb-cols')) && !(await p.$('.tdb-pan .tdb-reps')), m('fiche à deux joueurs : ni chiffre ni courbe')); await p.keyboard.press('Escape'); await p.fill('#taQ', '');

  // Période réduite à la journée d'une seule personne : rien par borne.
  if (w < 600) await p.click('.tdb-fbtn'); await p.selectOption('#tdbPer', 'perso'); await p.fill('#tdbDu', '2027-01-10'); await p.dispatchEvent('#tdbDu', 'change'); await p.fill('#tdbAu', '2027-01-10'); await p.dispatchEvent('#tdbAu', 'change'); await W(p, 300);
  ok(/parties par borne sont masquées/.test(await txt(p, '.tdb-corps')) && await p.evaluate(() => [...document.querySelectorAll('#taB .c b')].every(e => e.textContent === 'Parties masquées') && !document.querySelector('.ta-dl')), m('une seule personne ce jour-là : aucun chiffre par borne ni par discipline'), await p.evaluate(() => [document.querySelector('.tdb-sous').textContent, document.querySelector('#tdb-s-a-bornes .tdb-note').textContent, [...document.querySelectorAll('#taB .c')].slice(0, 4).map(e => e.textContent), [...document.querySelectorAll('.ta-dl em')].map(e => e.textContent)])); ok(/Temps de jeu–/.test(await txt(p, '.ta-reps')), m('une seule personne : temps masqué'));
  await p.selectOption('#tdbPer', 'tout'); await W(p, 200); await photo(p, 'arcade'); await p.close();

  // Champs facultatifs, tournois absents, puis panne de la salle.
  tournois = false;
  plus = { heures: Array.from({ length: 24 }, (_, k) => (k > 6 ? k : 0)), coupes: [['Coupe des neiges', 6], ['Coupe des eaux', null], ['Coupe du stade', 0]] }; p = await ouvrir(); const K = await txt(p, '#tdb-s-a-coupes'); ok(await p.$('#tdb-s-a-heures') && /neiges6 joueurs/.test(K) && /Moins de trois joueurs : 1 coupe/.test(K) && !/eaux/.test(K), m('heures et coupes, dès que le serveur les sert'), K); ok(await large(p), m('avec ces blocs, rien ne déborde')); plus = { heures: undefined, coupes: undefined }; await p.click('[data-a="maj"]'); await W(p, 900); ok(await p.$('#taB') && !(await p.$('#tdb-s-a-heures')) && !(await p.$('#tdb-s-a-coupes')), m('sans ces champs, les blocs sont absents')); plus = null; ok(!(await p.$('#tdb-s-tournois')), m('sans le fichier des tournois : pas de section, pas d\'erreur')); tournois = true;
  await p.click('[data-volet="concours"]'); await p.waitForSelector('#tdb-s-joueurs'); ok(!/À surveiller/.test(await txt(p, '.tdb-corps')) && (await p.$$('#tdb-s-joueurs tbody tr')).length === 23, m('concours : ses sections, sans l\'arcade')); await p.close();
  panne = true; p = await ouvrir(); ok(await p.$('#tdb-s-joueurs'), m('le dernier choix de vue est gardé ; la panne de la salle ne gêne pas le concours')); await p.click('[data-volet="arcade"]'); ok(/n'a pas répondu/.test(await txt(p, '.tdb-corps')) && !/Jamais jouées/.test(await txt(p, '.tdb-corps')), m('panne : dite, rien de faux n\'est affirmé')); panne = false; await p.click('[data-a="maj"]'); await p.waitForSelector('#taB', { timeout: 6000 }).catch(() => {}); ok(await p.$('#taB'), m('« Actualiser » ramène les chiffres')); await ctx.close();
}
(async () => {
  const { chromium } = require('playwright'), b = await chromium.launch(); await new Promise(r => srv.listen(0, r));
  for (const q of QUOI ? [QUOI] : Object.keys(FORMATS)) { g = 7; await format(q, b); console.log(q + ' : fait'); }
  await b.close(); console.log((n - ko.length) + ' / ' + n + ' contrôles'); process.exit(ko.length ? 1 : 0);
})().catch(e => { console.log('ARRÊT', e.message.split('\n').slice(0, 4).join(' ')); process.exit(1); });
