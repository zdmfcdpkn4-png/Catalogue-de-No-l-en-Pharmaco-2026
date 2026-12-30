// Banc de la porte mixte (cinq questions puis un jeu d'adresse dans la même porte, demande du pharmacien, 9 décembre)
// et de la prolongation des portes doubles (demande du 6 décembre) : api/enigme.js et enigme.js.
//   node outils/essai-porte-mixte.js "$PWD" <dossier de captures>
// Le banc copie le dépôt dans un dossier temporaire, y fabrique une banque factice (portes inventées, aucune vraie question),
// la chiffre avec un code d'essai par outils/banque.js de la copie, et monte le vrai api/enigme.js de la copie sur un
// magasin simulé, horloge réglable. Le api/_banque.js du dépôt n'est jamais écrit (contrôlé à la fin).
// Portes de la banque factice : 12 case de questions, 13 jeu, 14 mixte (questions puis haltérophilie), 15 porte double
// (deux jeux), 17 mixte (questions puis handball), 25 finale (deux jeux) ; les autres, une question seule.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const [, , repo0, outDir] = process.argv;
if (!repo0 || !outDir) { console.error('Usage : node outils/essai-porte-mixte.js "$PWD" <dossier de captures>'); process.exit(2); }
const repoReel = path.resolve(repo0);
fs.mkdirSync(outDir, { recursive: true });
const empreinte = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const banqueAvant = empreinte(path.join(repoReel, 'api/_banque.js'));

// Copie du dépôt (sans .git ni atelier), modules partagés par un lien.
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'porte-mixte-'));
fs.cpSync(repoReel, repo, { recursive: true, filter: s => !/[\\/](\.git|node_modules|atelier)([\\/]|$)/.test(path.relative(repoReel, s) ? '/' + path.relative(repoReel, s) : '') });
fs.symlinkSync(path.join(repoReel, 'node_modules'), path.join(repo, 'node_modules'), 'dir');

// Banque factice.
const ILL = '<svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#ECD567"/></svg>';
const qcm = (t, bonne) => ({ type: 'qcm', titre: t, question: 'Question factice : ' + t + ' ?', explication: 'Explication factice de ' + t + '.', options: ['Flacon un', 'Flacon deux', 'Flacon trois', 'Flacon quatre'].map(x => ({ t: x })), bonne, duree: 30 });
const dose = (t, bonne) => ({ type: 'dose', titre: t, question: 'Dosage factice : ' + t + ' ?', explication: 'Explication factice de ' + t + '.', bonne, unite: 'mL', duree: 30 });
const CASE = t => [qcm(t + ' A', 1), qcm(t + ' B', 2), dose(t + ' C', 40), qcm(t + ' D', 0), qcm(t + ' E', 3)];
const jeu = (jeu, duree, t) => ({ type: 'jeu', titre: t, ill: ILL, jeu, question: 'Jeu factice : ' + t + '.', detail: 'Points : règle factice\nNote : de 0 à 10', explication: 'Mot de la fin factice.', essais: 2, duree });
const portes = Array.from({ length: 25 }, (_, i) => Object.assign({ n: i + 1, titre: 'Porte factice ' + (i + 1), ill: ILL }, qcm('Seule ' + (i + 1), 1)));
portes[11] = { n: 12, titre: 'Case factice', ill: ILL, type: 'quiz', sym: 'quiz', questions: CASE('Case') };
portes[12] = Object.assign({ n: 13 }, jeu('bowling', 60, 'Jeu factice'), { titre: 'Jeu factice' });
portes[13] = { n: 14, titre: 'Mixte factice', ill: ILL, type: 'duo', jeux: [{ type: 'quiz', titre: 'Case de la mixte', sym: 'quiz', ill: ILL, questions: CASE('Mixte') }, jeu('halterophilie', 120, 'Haltérophilie factice')] };
portes[14] = { n: 15, titre: 'Double factice', ill: ILL, type: 'duo', jeux: [jeu('bowling', 60, 'Premier jeu factice'), jeu('tir', 60, 'Second jeu factice')] };
portes[16] = { n: 17, titre: 'Mixte du handball', ill: ILL, type: 'duo', jeux: [{ type: 'quiz', titre: 'Case du 17', ill: ILL, questions: CASE('Dix-sept') }, jeu('handball', 90, 'Handball factice')] };
portes[24] = { n: 25, titre: 'Finale factice', ill: ILL, type: 'duo', jeux: [jeu('tir', 60, 'Hotte factice'), jeu('badminton', 90, 'Badminton factice')] };
const CODE_ADMIN = 'essai-mixte-' + crypto.randomBytes(4).toString('hex');
fs.writeFileSync(path.join(repo, 'banque-factice.json'), JSON.stringify({ portes }));
execFileSync(process.execPath, [path.join(repo, 'outils/banque.js'), 'chiffrer', path.join(repo, 'banque-factice.json')], { env: Object.assign({}, process.env, { ADMIN_CODE: CODE_ADMIN }), stdio: 'inherit' });

// Serveur : le vrai api/enigme.js de la copie, magasin simulé.
process.env.VOTE_CODE = 'poche-1234'; process.env.BLOB_READ_WRITE_TOKEN = 'x'; process.env.ADMIN_CODE = CODE_ADMIN;
const store = new Map(); let etagN = 0;
const fake = {
  async get(p) { const f = store.get(p); return f ? { statusCode: 200, stream: new Response(f.body).body, headers: new Headers(), blob: { etag: 'W/' + f.etag } } : null; },
  async put(p, body, o) { const g = store.get(p); if (o.ifMatch ? (!g || g.etag !== o.ifMatch) : (g && !o.allowOverwrite)) throw new Error('précondition'); store.set(p, { body: Buffer.isBuffer(body) ? body : String(body), etag: 'e' + (++etagN) }); return { pathname: p }; },
};
const blobId = require.resolve('@vercel/blob', { paths: [repo] });
require.cache[blobId] = { id: blobId, filename: blobId, loaded: true, exports: fake };
const enigme = require(path.join(repo, 'api/enigme.js'));
require(path.join(repo, 'api/enigme.js')).tentatives(2, 2); // banc écrit pour deux tentatives et deux essais libres (trois depuis le 10 décembre)
enigme.sansVerrou = true; // l'ordre des portes et le sapin ont leurs bancs ; ici, rétabli pour le contrôle de la prolongation
let simule = 0; enigme.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    if (u.pathname !== '/api/enigme') { res.statusCode = 404; return res.end('{}'); }
    let raw = ''; for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : undefined; } catch (e) { req.body = undefined; }
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    return enigme(req, res);
  }
  const f = path.join(repo, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
});
const INIT = ([t, qui, jour]) => {
  const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } };
  if (qui) localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: qui, jour }));
};

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  const res = [];
  const ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  const porte = (j, n) => j.portes[n - 1], ligne = (j, qui) => j.classement.find(x => x.p === qui);
  const partie = async (qui, n, brut, note, duree = 20) => {
    const o = await post({ code: C, prenom: qui, n, action: 'ouvrir' });
    if (o.s !== 200) return o;
    simule += duree * 1000;
    return post({ code: C, prenom: qui, n, jeton: o.j.jeton, score: note, brut });
  };
  // Une question de case : lancement puis réponse (`apres` secondes plus tard).
  const question = async (qui, n, i, rep, apres = 5) => {
    const o = await post({ code: C, prenom: qui, n, action: 'ouvrir' });
    if (o.s !== 200) return o;
    simule += apres * 1000;
    return post({ code: C, prenom: qui, n, i, reponse: rep });
  };
  const fiche = qui => JSON.parse(store.get('enigme.json').body)[qui.toLowerCase()];
  const B = enigme.bareme(); // 2 : 4 points par question, 20 par case et par jeu
  const BONNES = [1, 2, 40, 0, 3];

  le('2026-11-27T10:00:00+01:00');
  for (const qui of ['Camille', 'Sacha', 'Dominique', 'Lou', 'Noa']) await post({ code: C, prenom: qui, action: 'profil', avatar: [1, 2, 3] });

  // ---- Formats d'avant : case de questions (12) et jeu (13), le 13 décembre.
  le('2026-12-13T10:00:00+01:00');
  for (let i = 1; i <= 5; i++) await question('Camille', 12, i, BONNES[i - 1]);
  await partie('Camille', 13, 150, 7); await partie('Sacha', 13, 90, 5);
  ok(Array.isArray(fiche('Camille').r[12].q) && fiche('Camille').r[12].q.length === 5 && !fiche('Camille').r[12].g, 'porte quiz : partie gardée au format { q: [5] }, comme avant');
  ok(Array.isArray(fiche('Camille').r[13].e) && !fiche('Camille').r[13].g, 'porte jeu : partie gardée au format { e: [...] }, comme avant');

  // ---- Porte mixte 14, le 14 décembre.
  le('2026-12-14T10:00:00+01:00');
  let r = await post({ code: C, prenom: 'Camille' }), p = porte(r.j, 14);
  ok(p.etat === 'ouverte' && p.type === 'qcm' && p.quiz && p.quiz.i === 1 && p.quiz.nb === 5 && p.etape && p.etape.i === 1 && p.etape.nb === 2 && p.etape.quoi === 'quiz', 'mixte ouverte : étape 1 sur 2, servie comme une case de questions (question 1 sur 5)');
  ok(p.question === undefined && p.options === undefined && p.bonne === undefined, 'énoncé et propositions sous scellé tant que le chrono n\'est pas lancé');
  ok(p.titre === 'Mixte factice' && p.jusqu === '2027-01-04' && p.mixte === true, 'titre de la porte, annonce de la prolongation du jeu, drapeau « mixte »');
  r = await post({ code: C, prenom: 'Camille', n: 14, action: 'libre' });
  ok(r.s === 400, 'pas d\'essai libre pendant l\'étape des questions');
  r = await post({ code: C, prenom: 'Camille', n: 14, jeton: 'abc', score: 5, brut: 10 });
  ok(r.s === 403 && r.j.error === 'nondemarre', 'pas de note de jeu avant l\'étape du jeu');
  let o = await post({ code: C, prenom: 'Camille', n: 14, action: 'ouvrir' }); p = porte(o.j, 14);
  ok(o.s === 200 && p.question && p.options && p.options.length === 4 && p.bonne === undefined && p.reste > 0, 'chrono lancé : l\'énoncé sort, pas la solution');
  r = await post({ code: C, prenom: 'Camille', n: 14, action: 'ouvrir' });
  ok(r.s === 200 && r.j.dejaLance, 'second lancement : le chrono déjà parti continue');
  simule += 5000;
  r = await post({ code: C, prenom: 'Camille', n: 14, i: 1, reponse: 1 });
  ok(r.s === 200 && porte(r.j, 14).quiz.i === 2 && porte(r.j, 14).bonne === undefined, 'réponse 1 scellée, sans verdict ; question 2 en attente');
  r = await post({ code: C, prenom: 'Camille', n: 14, i: 1, reponse: 2 });
  ok(r.s === 409 && r.j.error === 'deja', 'une seule tentative : la réponse 1 ne se change pas');
  r = await post({ code: C, prenom: 'Camille', n: 14, i: 2, reponse: 2 });
  ok(r.s === 403 && r.j.error === 'nondemarre', 'réponse à une question pas encore lancée : refusée');
  await question('Camille', 14, 2, 2); await question('Camille', 14, 3, 40); await question('Camille', 14, 4, 0);
  r = await question('Camille', 14, 5, 1); p = porte(r.j, 14); // dernière réponse fausse : 16 points de questions attendus
  ok(p.type === 'jeu' && p.jeu === 'halterophilie' && p.duo && p.duo.i === 2 && p.etape && p.etape.i === 2 && p.etape.quoi === 'jeu', 'case finie : étape 2 sur 2, le jeu d\'adresse');
  ok(p.duo.avant.length === 1 && p.duo.avant[0].type === 'quiz' && p.duo.avant[0].scellees === 5 && p.duo.avant[0].nb === 5 && p.duo.avant[0].bonne === undefined, 'rappel « questions scellées » : 5 réponses sur 5, sans verdict');
  r = await post({ code: C, prenom: 'Camille', n: 14, i: 5, reponse: 3 });
  ok(r.s === 409, 'réponse déjà scellée : refusée après le passage au jeu');
  r = await post({ code: C, prenom: 'Camille', n: 14, action: 'libre' });
  ok(r.s === 200 && r.j.libres['14-2'] === 1, 'essai libre du jeu accepté, décompté sous « 14-2 » (clé de la page)');
  o = await post({ code: C, prenom: 'Camille', n: 14, action: 'ouvrir' }); simule += 200 * 1000; // 120 s de chrono + 80 s : dans la marge propre à l'haltérophilie
  r = await post({ code: C, prenom: 'Camille', n: 14, jeton: o.j.jeton, score: 8, brut: 3000 });
  ok(o.s === 200 && o.j.jeton && r.s === 200, 'tentative 1 du jeu : note acceptée 80 s après la fin du chrono (marge propre à l\'haltérophilie gardée)');
  o = await post({ code: C, prenom: 'Camille', n: 14, action: 'ouvrir' }); simule += 20000;
  r = await post({ code: C, prenom: 'Camille', n: 14, jeton: o.j.jeton, score: 9, brut: 9999 });
  ok(r.s === 400, 'score brut au-dessus du plafond du jeu : refusé');
  r = await post({ code: C, prenom: 'Camille', n: 14, jeton: o.j.jeton, score: 6, brut: 2500 }); p = porte(r.j, 14);
  ok(r.s === 200 && p.type === 'duo' && p.fini && p.jeux[0].type === 'quiz' && p.jeux[0].scellees === 5 && p.jeux[1].meilleur === 8 && p.pts === undefined, 'tout joué : porte scellée (5 réponses, meilleure note 8), aucun point avant la clôture');
  r = await post({ code: C, prenom: 'Camille', n: 14, action: 'ouvrir' });
  ok(r.s === 409 && r.j.error === 'essais', 'pas de troisième tentative');
  const f14 = fiche('Camille').r[14];
  ok(Array.isArray(f14.g) && f14.g.length === 2 && f14.g[0].q.length === 5 && !f14.g[0].e && f14.g[1].e.length === 2, 'partie gardée : { g: [ { q: [5] }, { e: [2] } ] }');

  // Sacha : une question laissée filer, puis le jeu, moins bien.
  o = await post({ code: C, prenom: 'Sacha', n: 14, action: 'ouvrir' }); simule += 40000;
  r = await post({ code: C, prenom: 'Sacha', n: 14, i: 1, reponse: 1 });
  ok(r.s === 403 && r.j.error === 'delai' && porte(r.j, 14).quiz.i === 2, 'chrono écoulé : réponse refusée, la case passe à la question 2');
  for (let i = 2; i <= 5; i++) await question('Sacha', 14, i, BONNES[i - 1]);
  await partie('Sacha', 14, 1000, 4, 60); // le jeu factice a 120 s : une partie de 60 s
  // Noa : les questions seulement, pas le jeu. Lou : rien.
  for (let i = 1; i <= 5; i++) await question('Noa', 14, i, BONNES[i - 1]);
  // Porte mixte du 17 : la marge du handball reste la marge commune.
  le('2026-12-17T10:00:00+01:00');
  for (let i = 1; i <= 5; i++) await question('Camille', 17, i, BONNES[i - 1]);
  o = await post({ code: C, prenom: 'Camille', n: 17, action: 'ouvrir' }); simule += 170 * 1000;
  r = await post({ code: C, prenom: 'Camille', n: 17, jeton: o.j.jeton, score: 5, brut: 3000 });
  ok(o.j.jeton && r.s === 403 && r.j.error === 'delai', 'porte 17 : handball, note 80 s après la fin du chrono refusée (marge commune de 45 s)');

  // ---- Porte double 15 (deux jeux) : comme avant.
  le('2026-12-15T10:00:00+01:00');
  await partie('Camille', 15, 200, 8); await partie('Camille', 15, 100, 4);
  r = await post({ code: C, prenom: 'Camille' }); p = porte(r.j, 15);
  ok(p.type === 'jeu' && p.jeu === 'tir' && p.duo && p.duo.i === 2 && !p.etape && !p.mixte && p.duo.avant[0].meilleur === 8, 'porte double : second jeu servi comme avant (« duo », pas d\'« etape »)');
  await partie('Camille', 15, 500, 6); await partie('Camille', 15, 400, 5);
  await partie('Sacha', 15, 300, 9); // Sacha : une tentative sur le premier jeu, puis plus rien avant la clôture
  ok(fiche('Camille').r[15].g.length === 2 && fiche('Camille').r[15].g.every(x => x.e.length === 2 && !x.q), 'porte double : { g: [ { e }, { e } ] }, comme avant');

  // ---- Avant clôture (jour 19) : rien de la mixte au classement.
  le('2026-12-19T12:00:00+01:00');
  r = await post({ code: C, prenom: 'Camille' });
  ok(porte(r.j, 14).etat === 'ouverte' && porte(r.j, 14).pts === undefined && ligne(r.j, 'Camille').pq === 20 && ligne(r.j, 'Camille').pj === 20, 'jour 19 : mixte encore ouverte, seuls la case 12 (20 points) et le jeu 13 (20 points) sont comptés');
  r = await post({ code: C, prenom: 'Lou', n: 14, action: 'ouvrir' });
  ok(r.s === 200 && porte(r.j, 14).question, 'jour 19 (J+5) : la case de la mixte se joue encore');

  // ---- Jour 21 : mixte (close depuis le 20) et porte double classées, jeux prolongés.
  le('2026-12-21T10:00:00+01:00');
  r = await post({ code: C, prenom: 'Camille' }); p = porte(r.j, 14);
  ok(p.etat === 'close' && p.type === 'duo' && p.mixte && p.jeux.length === 2 && p.jeux[0].type === 'quiz' && p.jeux[1].type === 'jeu', 'mixte close : la case puis le jeu');
  ok(p.jeux[0].qs.length === 5 && p.jeux[0].qs.every((x, i) => x.bonne === BONNES[i] && x.explication && x.question) && p.jeux[0].qs[4].rep === 1 && p.jeux[0].qs[4].pts === 0 && p.jeux[0].qs[0].pts === 2 * B, 'case close : énoncés, solutions, explications, réponses et points par question');
  ok(p.jeux[0].pts === 8 * B && p.jeux[1].pts === 10 * B && p.jeux[1].rang === 1 && p.jeux[1].sur === 2 && p.pts === 18 * B, 'Camille : 16 points de questions + 20 au jeu (rang 1 sur 2) = 36');
  ok(p.cours === undefined && p.jusqu === '2027-01-04', 'tout joué : aucun jeu restant (pas de « cours »), prolongation annoncée');
  const lc = ligne(r.j, 'Camille');
  ok(lc.pq === 20 + 8 * B && lc.pj === 20 + 10 * B + porte(r.j, 15).pts && lc.pq + lc.pj + lc.pe === lc.pts, 'classement : la case de la mixte va aux questions (pq), le jeu aux jeux (pj) ; pq + pj + pe = pts');
  r = await post({ code: C, prenom: 'Sacha' }); p = porte(r.j, 14);
  ok(p.jeux[0].pts === 8 * B && p.jeux[0].qs[0].pts === 0 && p.jeux[0].qs[0].rep === undefined && p.jeux[1].pts === B && p.jeux[1].rang === 2, 'Sacha : question 1 sans réponse (0), 16 points de questions, jeu au rang 2 sur 2 (2 points)');
  ok(ligne(r.j, 'Sacha').pq === 8 * B && ligne(r.j, 'Sacha').pq + ligne(r.j, 'Sacha').pj + ligne(r.j, 'Sacha').pe === ligne(r.j, 'Sacha').pts, 'Sacha : pq et pj cohérents');
  r = await post({ code: C, prenom: 'Noa' }); p = porte(r.j, 14);
  ok(p.jeux[0].pts === 10 * B && p.jeux[1].pts === 0 && p.pts === 10 * B && p.cours === 2 && ligne(r.j, 'Noa').pq === 10 * B && ligne(r.j, 'Noa').pj === 0, 'Noa : case complète (20, questions), jeu non joué, encore jouable (« cours » 2)');
  r = await post({ code: C, prenom: 'Lou' }); p = porte(r.j, 14);
  ok(p.cours === 2 && p.jeux[0].qs[0].rep === undefined, 'Lou : sa question lancée le 19 est close sans réponse ; le jeu reste jouable');
  r = await post({ code: C, prenom: 'Lou', n: 14, i: 1, reponse: 1 });
  ok(r.s === 403 && r.j.error === 'close', 'prolongation : la case de questions ferme à J+5 (réponse refusée)');
  // Dominique, jamais venu : sans la goutte, le jeu, directement.
  enigme.sansVerrou = false;
  r = await post({ code: C, prenom: 'Dominique' }); p = porte(r.j, 14);
  ok(p.etat === 'close' && p.verrou === undefined && p.cours === 2, 'Dominique : mixte prolongée sans verrou, jeu 2 annoncé');
  ok(!(r.j.sapin || []).includes(14), 'sa goutte du 14 n\'est pas ouverte : plus exigée');
  await post({ code: C, prenom: 'Dominique', action: 'sapin', jours: [14, 15] });
  enigme.sansVerrou = true;
  r = await post({ code: C, prenom: 'Dominique', n: 14, action: 'libre' });
  ok(r.s === 200 && r.j.libres['14-2'] === 1, 'essai libre tardif du jeu de la mixte, décompté');
  o = await post({ code: C, prenom: 'Dominique', n: 14, action: 'ouvrir' });
  ok(o.s === 200 && o.j.jeton, 'tentative tardive : le jeu se lance directement, la case est sautée');
  simule += 30000;
  r = await post({ code: C, prenom: 'Dominique', n: 14, jeton: o.j.jeton, score: 9, brut: 4000 }); p = porte(r.j, 14);
  ok(r.s === 200 && p.jeux[1].rang === 1 && p.jeux[1].sur === 3 && p.jeux[1].pts === 10 * B && p.jeux[0].pts === 0, 'note tardive classée aussitôt : Dominique premier sur 3, case à 0');
  ok(fiche('Dominique').r[14].g[0] == null && fiche('Dominique').r[14].g[1].e.length === 1, 'partie tardive gardée : case absente, jeu à une tentative');
  r = await post({ code: C, prenom: 'Camille' }); p = porte(r.j, 14);
  ok(p.jeux[1].rang === 2 && p.jeux[1].sur === 3 && p.jeux[1].pts < 10 * B && p.jeux[1].pts > B && ligne(r.j, 'Camille').pj === 20 + p.jeux[1].pts + porte(r.j, 15).pts, 'le classement bouge : Camille passe deuxième sur 3, son pj suit');
  ok(ligne(r.j, 'Dominique').pq === 0 && ligne(r.j, 'Dominique').pj === 10 * B, 'Dominique : 0 point de questions, 20 de jeu');
  await partie('Dominique', 14, 10, 1);
  r = await post({ code: C, prenom: 'Dominique', n: 14, action: 'ouvrir' }); p = porte(r.j, 14);
  ok(r.s === 409 && p.cours === undefined, 'deux tentatives tardives jouées : plus rien, « cours » disparaît');

  // Porte double 15 prolongée : Sacha finit le premier jeu, puis joue le second.
  r = await post({ code: C, prenom: 'Sacha' }); p = porte(r.j, 15);
  ok(p.etat === 'close' && p.cours === 1 && p.jeux[0].rang === 1 && p.jeux[0].pts === 10 * B && p.jeux[1].pts === 0, 'porte double close : Sacha premier au jeu 1, une tentative restante (« cours » 1)');
  r = await post({ code: C, prenom: 'Sacha', n: 15, action: 'libre' });
  ok(r.s === 200 && r.j.libres['15-1'] === 1, 'essai libre tardif sur le jeu 1 de la porte double');
  await partie('Sacha', 15, 10, 1);
  r = await post({ code: C, prenom: 'Sacha' }); p = porte(r.j, 15);
  ok(p.cours === 2 && p.jeux[0].scores.length === 2, 'jeu 1 fini : le jeu 2 devient jouable (« cours » 2)');
  r = await partie('Sacha', 15, 900, 9); p = porte(r.j, 15);
  ok(r.s === 200 && p.jeux[1].rang === 1 && p.jeux[1].sur === 2 && p.pts === 20 * B, 'jeu 2 tardif classé aussitôt : Sacha premier sur 2, porte à 40 points');
  r = await post({ code: C, prenom: 'Camille' });
  ok(porte(r.j, 15).jeux[1].rang === 2 && porte(r.j, 15).pts === 2 * B, 'Camille recule au jeu 2 de la porte double');

  // Finale du 25 : jamais prolongée (elle ferme le 4 janvier, comme la prolongation).
  le('2026-12-30T10:00:00+01:00');
  r = await post({ code: C, prenom: 'Camille' });
  ok(porte(r.j, 25).etat === 'ouverte' && porte(r.j, 25).cours === undefined, 'le 30 : finale encore ouverte normalement, pas de prolongation');
  le('2027-01-05T00:30:00+01:00');
  r = await post({ code: C, prenom: 'Noa', n: 14, action: 'ouvrir' });
  ok(r.s === 403 && r.j.error === 'close', 'le 5 janvier : jeu de la mixte clos');
  r = await post({ code: C, prenom: 'Noa' });
  ok(porte(r.j, 14).cours === undefined && porte(r.j, 25).cours === undefined, 'le 5 janvier : plus de « cours »');

  // Relecture (code d'administration) : tout visible.
  r = await post({ code: CODE_ADMIN });
  p = porte(r.j, 14);
  ok(r.j.relecture && p.type === 'duo' && p.mixte && p.jeux[0].qs.length === 5 && p.jeux[0].qs[0].bonne === 1 && p.jeux[1].jeu === 'halterophilie' && p.pts === undefined && p.jeux[0].pts === undefined, 'relecture : case avec solutions et jeu, sans points');

  // Sans prolongation (réglage des bancs d'avant) : la porte double close refuse toute tentative.
  enigme.finJeux(0); le('2026-12-21T10:00:00+01:00');
  r = await post({ code: C, prenom: 'Noa', n: 14, action: 'ouvrir' });
  const r0 = r; r = await post({ code: C, prenom: 'Noa' });
  ok(r0.s === 403 && r0.j.error === 'close' && porte(r.j, 14).cours === undefined, 'finJeux(0) : comportement d\'avant, mixte close refusée');
  enigme.finJeux(35);

  // ---- La page, à 390 px et 1280 px.
  const { chromium } = require('playwright');
  const br = await chromium.launch();
  const VUES = [['390', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }], ['1280', { viewport: { width: 1280, height: 900 } }]];
  const ouvrirPage = async (dev, qui, iso) => {
    le(iso);
    const ctx = await br.newContext({ ...dev });
    await ctx.addInitScript(INIT, [simule, qui, iso.slice(0, 10)]);
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non&rappel=non#pharmacogames'); await page.waitForTimeout(2500);
    for (let k = 0; k < 2; k++) { const passer = page.locator('.pl-cer button', { hasText: 'Passer' }); if (await passer.count()) await passer.first().click().catch(() => {}); await page.waitForTimeout(300); }
    return { ctx, page, errs };
  };
  const cellule = (page, n) => page.locator('#egGrid .eg-cell[data-n="' + n + '"]');
  // Toucher une porte ; le film d'ouverture de la porte (première visite) est passé.
  const choisir = async (page, n) => {
    await cellule(page, n).click(); await page.waitForTimeout(700);
    const passer = page.locator('button:visible', { hasText: /^Passer$/ });
    if (await passer.count()) { await passer.first().click().catch(() => {}); await page.waitForTimeout(500); }
  };
  // Ordre libre des épreuves (12 décembre) : action « epreuve », côté serveur.
  {
    le('2026-12-14T08:00:00+01:00');
    await post({ code: C, prenom: 'Zoe', action: 'profil', avatar: [2, 3, 4] });
    let z = await post({ code: C, prenom: 'Zoe' });
    ok(porte(z.j, 14).etape && porte(z.j, 14).etape.quoi === 'quiz' && porte(z.j, 14).epreuves.length === 2 && porte(z.j, 14).epreuves.every(x => !x.fini), 'ordre libre : par défaut les questions, deux épreuves annoncées, aucune faite');
    z = await post({ code: C, prenom: 'Zoe', n: 14, action: 'epreuve', i: 1 });
    ok(z.s === 200 && porte(z.j, 14).type === 'jeu' && porte(z.j, 14).duo.i === 2 && !(porte(z.j, 14).scores || []).length, 'ordre libre : le jeu choisi d\'abord, rien de lancé');
    ok((await post({ code: C, prenom: 'Zoe', n: 14, action: 'epreuve', i: 5 })).s === 400, 'ordre libre : épreuve inconnue refusée (400)');
    z = await post({ code: C, prenom: 'Zoe', n: 14, action: 'ouvrir' });
    ok(z.s === 200 && typeof z.j.jeton === 'string' && porte(z.j, 14).scores.length === 1, 'ordre libre : tentative du jeu lancée avant les questions');
    z = await post({ code: C, prenom: 'Zoe', n: 14, action: 'epreuve', i: 0 });
    ok(z.s === 200 && porte(z.j, 14).etape.quoi === 'quiz' && porte(z.j, 14).epreuves[1].scores.length === 1, 'ordre libre : retour aux questions, la tentative du jeu est gardée');
    z = await post({ code: C, prenom: 'Zoe', n: 14, action: 'ouvrir' });
    const z2 = await post({ code: C, prenom: 'Zoe', n: 14, action: 'epreuve', i: 1 });
    ok(z.s === 200 && z2.s === 409 && z2.j.error === 'chrono', 'ordre libre : pas de changement d\'épreuve pendant le chrono d\'une question (409)');
  }
  for (const [nom, dev] of VUES) {
    const qui = nom === '390' ? 'Mael' : 'Iris';
    le('2026-12-14T09:00:00+01:00');
    await post({ code: C, prenom: qui, action: 'profil', avatar: [2, 3, 4] });
    await post({ code: C, prenom: qui, action: 'sapin', jours: [14] });
    // Étape 1 : la case de questions.
    let { ctx, page, errs } = await ouvrirPage(dev, qui, '2026-12-14T09:05:00+01:00');
    await choisir(page, 14);
    let txt = await page.locator('#egPanel').textContent();
    ok(/Dans l'ordre que vous voulez/.test(txt) && await page.locator('#egPanel .eg-epr').count() === 2 && await page.locator('#egPanel .eg-epr.ici.q').count() === 1 && /Lancer la question 1 sur 5/.test(txt), nom + ' : deux tickets, les cinq questions affichées d\'abord, lancement de la question 1');
    // Ordre libre : le joueur choisit le jeu, puis revient aux questions, sans rien lancer.
    await page.locator('#egPanel .eg-epr.j [data-epr]').click(); await page.waitForTimeout(900);
    txt = await page.locator('#egPanel').textContent();
    ok(await page.locator('#egPanel .eg-epr.ici.j').count() === 1 && /Lancer la tentative 1 sur/.test(txt) && !/Lancer la question/.test(txt), nom + ' : « Choisir cette épreuve » affiche le jeu d\'adresse, première tentative');
    ok(await page.evaluate(() => { const g = document.querySelector('#egPanel .eg-epr-g'), a = g.children[0].getBoundingClientRect(), b = g.children[1].getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth + 1 && a.width > 120 && b.width > 120 && (b.top >= a.bottom - 1 || b.left >= a.right - 1); }), nom + ' : tickets sans débordement ni chevauchement');
    await page.screenshot({ path: path.join(outDir, nom + '-0-tickets.png') });
    await page.locator('#egPanel .eg-epr.q [data-epr]').click(); await page.waitForTimeout(900);
    txt = await page.locator('#egPanel').textContent();
    ok(await page.locator('#egPanel .eg-epr.ici.q').count() === 1 && /Lancer la question 1 sur 5/.test(txt), nom + ' : retour aux cinq questions');
    ok(/Ouverte/.test(await cellule(page, 14).textContent()), nom + ' : cellule de la porte 14 « Ouverte »');
    await page.screenshot({ path: path.join(outDir, nom + '-1-etape-questions.png') });
    await page.locator('#egStart').click(); await page.waitForTimeout(200);
    ok(/Chrono de 30 s/.test(await page.locator('#egPanel').textContent()), nom + ' : rappel avant lancement (avertir)');
    await page.locator('#egStart').click(); await page.waitForSelector('#egTime', { timeout: 8000 });
    await page.locator('#egPanel button.eg-opt[data-v="1"]').click();
    await page.locator('#egSend').click(); await page.locator('#egSend').click(); await page.waitForTimeout(800);
    txt = await page.locator('#egPanel').textContent();
    ok(/Question 2 sur 5/.test(txt) && /1 sur 5 répondues/.test(txt), nom + ' : réponse scellée par la page, question 2 annoncée');
    await ctx.close();
    for (let i = 2; i <= 5; i++) await question(qui, 14, i, BONNES[i - 1], 3);
    // Étape 2 : le jeu, rappel des questions scellées.
    ({ ctx, page, errs } = await ouvrirPage(dev, qui, '2026-12-14T09:20:00+01:00'));
    await choisir(page, 14);
    txt = await page.locator('#egPanel').textContent();
    ok(await page.locator('#egPanel .eg-epr.ici.j').count() === 1 && await page.locator('#egPanel .eg-epr.q.fait').count() === 1 && /5 sur 5 scellées/.test(txt) && /1 épreuve faite sur 2/.test(txt), nom + ' : questions finies, le jeu d\'adresse s\'affiche, ticket des questions scellé 5 sur 5');
    ok(await page.locator('#egPlay').innerText() === 'Lancer la tentative 1 sur 2' && await page.locator('#egTry').count() === 1, nom + ' : tentative 1 sur 2 et essai libre proposés');
    ok(/1\/2/.test(await cellule(page, 14).textContent()), nom + ' : cellule « 1/2 »');
    await page.screenshot({ path: path.join(outDir, nom + '-2-etape-jeu.png') });
    await page.locator('#egPlay').click(); await page.waitForTimeout(200);
    ok(/Il vous reste 2 tentatives sur 2/.test(await page.locator('#egPanel').textContent()), nom + ' : rappel des tentatives restantes');
    await page.locator('#egPlay').click(); await page.waitForSelector('#egJbar', { timeout: 15000 });
    ok(await page.evaluate(() => document.documentElement.classList.contains('eg-plein')) && await page.locator('#egSon').count() === 1 && !(await page.locator('#egQuit').count()), nom + ' : tentative classée en plein écran, bouton « Musique », sans « Quitter »');
    await page.screenshot({ path: path.join(outDir, nom + '-3-jeu-plein-ecran.png') });
    r = await post({ code: C, prenom: qui });
    ok(porte(r.j, 14).scores && porte(r.j, 14).scores.length === 1, nom + ' : le serveur a décompté la tentative');
    ok(!errs.length, nom + ' : aucune erreur de page ' + errs.join(' ; '));
    await ctx.close();

    // Clôture : Camille voit le détail ; Noa, la prolongation du jeu.
    const vu = nom === '390' ? 'Camille' : 'Noa';
    ({ ctx, page, errs } = await ouvrirPage(dev, vu, '2026-12-22T10:00:00+01:00'));
    await choisir(page, 14);
    txt = await page.locator('#egPanel').textContent();
    ok(/porte double, cinq questions puis un jeu d'adresse/.test(txt) && /Total de la porte/.test(txt) && /Total de la case/.test(txt) && (txt.match(/Question \d sur 5/g) || []).length === 5 && /provisoire/.test(txt), nom + ' : mixte close, total de la porte, détail des cinq questions, points provisoires');
    if (vu === 'Camille') ok(/Rang 2 sur 3/.test(txt) && /Bon flacon/.test(txt) && /Valeur cible/.test(txt) && !(await page.locator('#egPlay').count()), nom + ' : solutions des questions, rang du jeu, rien à rejouer en classé');
    else ok(/Porte déjà classée/.test(txt) && await page.locator('#egPlay').innerText() === 'Lancer la tentative 1 sur 2' && /Jouable|\+20/.test(await cellule(page, 14).textContent()), nom + ' : jeu de la mixte encore jouable en classé (prolongation)');
    await page.screenshot({ path: path.join(outDir, nom + '-4-close-' + vu + '.png'), fullPage: true });
    if (vu === 'Noa') {
      await page.locator('#egPlay').click(); await page.waitForTimeout(200);
      ok(/Il vous reste 2 tentatives sur 2/.test(await page.locator('#egPanel').textContent()), nom + ' : rappel des tentatives du jeu prolongé');
      await page.locator('#egPlay').click(); await page.waitForSelector('#egJbar', { timeout: 15000 });
      r = await post({ code: C, prenom: 'Noa' });
      ok(porte(r.j, 14).jeux[1].scores.length === 1 && await page.evaluate(() => document.documentElement.classList.contains('eg-plein')), nom + ' : tentative tardive partie de la page, en plein écran, décomptée');
    }
    ok(!errs.length, nom + ' : aucune erreur de page ' + errs.join(' ; '));
    await ctx.close();
  }
  // Porte double prolongée, à la page : Sacha a fini ; on remet une tentative à jouer à Lou sur la 15.
  le('2026-12-15T12:00:00+01:00'); await partie('Lou', 15, 50, 2);
  {
    const { ctx, page, errs } = await ouvrirPage(VUES[1][1], 'Lou', '2026-12-22T11:00:00+01:00');
    await choisir(page, 15);
    const txt = await page.locator('#egPanel').textContent();
    ok(/Porte déjà classée/.test(txt) && /Jeu 1 sur 2/.test(txt) && await page.locator('#egPlay').innerText() === 'Lancer la tentative 2 sur 2' && /provisoire/.test(txt), 'porte double prolongée à la page : tentative 2 du jeu 1, points provisoires');
    await page.screenshot({ path: path.join(outDir, '1280-5-porte-double-prolongee.png'), fullPage: true });
    ok(!errs.length, 'porte double : aucune erreur de page ' + errs.join(' ; '));
    await ctx.close();
  }
  // Relecture à la page.
  {
    const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
    le('2026-12-22T11:00:00+01:00'); await ctx.addInitScript(INIT, [simule, '', '']);
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non&rappel=non#pharmacogames'); await page.waitForTimeout(2000);
    await page.fill('#egCode', CODE_ADMIN); await page.locator('#egOuvrir').click(); await page.waitForTimeout(1500);
    ok(/5 Q \+ jeu/.test(await cellule(page, 14).textContent()) && /2 jeux/.test(await cellule(page, 15).textContent()), 'relecture : cellules « 5 Q + jeu » et « 2 jeux »');
    await choisir(page, 14);
    const txt = await page.locator('#egPanel').textContent();
    ok((txt.match(/Question \d sur 5/g) || []).length === 5 && /Essayer le jeu, sans rien enregistrer/.test(txt) && /Bon flacon/.test(txt), 'relecture : cinq questions avec solutions, essai du jeu');
    await page.locator('[data-try="1"]').click(); await page.waitForSelector('#egJbar', { timeout: 15000 });
    ok(await page.locator('#egQuit').count() === 1, 'relecture : essai du jeu de la mixte, bouton « Quitter l\'essai »');
    await page.screenshot({ path: path.join(outDir, '1280-6-relecture.png') });
    ok(!errs.length, 'relecture : aucune erreur de page ' + errs.join(' ; '));
    await ctx.close();
  }
  await br.close();
  server.close();
  ok(empreinte(path.join(repoReel, 'api/_banque.js')) === banqueAvant, 'api/_banque.js du dépôt intact');
  fs.rmSync(repo, { recursive: true, force: true });
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})().catch(e => { console.error(e); try { fs.rmSync(repo, { recursive: true, force: true }); } catch (x) {} process.exit(1); });
