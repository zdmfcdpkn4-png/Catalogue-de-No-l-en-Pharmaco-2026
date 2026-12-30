// Banc de la prolongation des jeux d'adresse et des casse-tête (api/enigme.js, enigme.js ; demande du pharmacien, 6 décembre) :
// ADMIN_CODE=… node outils/essai-prolongation.js "$PWD" <dossier de captures>.
// Code d'équipe factice, vrai api/enigme.js sur un magasin simulé, horloge simulée. Trois joueurs d'essai.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const [, , repo, outDir] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
process.env.VOTE_CODE = 'poche-1234'; process.env.BLOB_READ_WRITE_TOKEN = 'x';
const store = new Map(); let etagN = 0;
const fake = {
  async get(p) { const f = store.get(p); return f ? { statusCode: 200, stream: new Response(f.body).body, headers: new Headers(), blob: { etag: 'W/' + f.etag } } : null; },
  async put(p, body, o) { const g = store.get(p); if (o.ifMatch ? (!g || g.etag !== o.ifMatch) : (g && !o.allowOverwrite)) throw new Error('précondition'); store.set(p, { body: Buffer.isBuffer(body) ? body : String(body), etag: 'e' + (++etagN) }); return { pathname: p }; },
};
const blobId = require.resolve('@vercel/blob', { paths: [repo] });
require.cache[blobId] = { id: blobId, filename: blobId, loaded: true, exports: fake };
const enigme = require(path.join(repo, 'api/enigme.js'));
require(path.join(repo, 'api/enigme.js')).tentatives(2, 2); // banc écrit pour deux tentatives et deux essais libres (trois depuis le 10 décembre)
let simule = 0; enigme.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg' };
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
  localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code: 'poche-1234', prenom: qui, jour }));
};
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234';
  const post = async body => { const r = await fetch(base + '/api/enigme', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  const res = [];
  const ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  const partie = async (qui, n, brut, note) => {
    const o = await post({ code: C, prenom: qui, n, action: 'ouvrir' });
    if (o.s !== 200) return o;
    simule += 20000;
    return post({ code: C, prenom: qui, n, jeton: o.j.jeton, score: note, brut });
  };
  const porte = (j, n) => j.portes[n - 1], rang = (j, qui) => j.classement.find(x => x.p === qui);
  const B = enigme.bareme();

  le('2026-11-27T10:00:00+01:00');
  for (const qui of ['Camille', 'Sacha', 'Dominique']) await post({ code: C, prenom: qui, action: 'profil', avatar: [1, 2, 3] });
  // Jour 1 : Camille et Sacha jouent la porte 1 (jeu d'adresse). Dominique ne joue pas.
  le('2026-12-01T10:00:00+01:00');
  for (const qui of ['Camille', 'Sacha']) await post({ code: C, prenom: qui, action: 'sapin', jours: [1] });
  await partie('Camille', 1, 120, 8); await partie('Sacha', 1, 60, 5);
  let r = await post({ code: C, prenom: 'Camille' });
  ok(porte(r.j, 1).etat === 'ouverte' && porte(r.j, 1).jusqu === '2027-01-04' && porte(r.j, 1).pts === undefined, 'porte 1 ouverte : « jusqu » annonce le 4 janvier, aucun point avant le premier classement');
  ok(porte(r.j, 2).jusqu === undefined, 'porte 2 (questions) : pas de prolongation annoncée');

  // Jour 10 : la porte 1 est classée (close depuis le 8) et reste jouable.
  le('2026-12-10T10:00:00+01:00');
  r = await post({ code: C, prenom: 'Camille' });
  ok(porte(r.j, 1).etat === 'close' && porte(r.j, 1).pts === 10 * B && porte(r.j, 1).rang === 1 && porte(r.j, 1).sur === 2 && porte(r.j, 1).jusqu === '2027-01-04', 'jour 10 : porte 1 classée, Camille première sur 2 (' + porte(r.j, 1).pts + ' points), encore jouable');
  r = await post({ code: C, prenom: 'Sacha' });
  ok(porte(r.j, 1).pts === B, 'Sacha dernier sur 2 : ' + B + ' points');
  r = await post({ code: C, prenom: 'Dominique' });
  ok(porte(r.j, 1).etat === 'close' && porte(r.j, 1).verrou === undefined && porte(r.j, 1).pts === undefined, 'Dominique, jamais venu : porte 1 sans verrou (ni sapin, ni ordre)');
  r = await post({ code: C, prenom: 'Dominique', n: 1, action: 'libre' });
  ok(r.s === 200, 'essai libre tardif sans la goutte du jour : accepté');
  await post({ code: C, prenom: 'Dominique', action: 'sapin', jours: [1, 2] });
  ok(r.s === 200 && r.j.libres['1'] === 1, 'essai libre tardif accepté et décompté');
  r = await partie('Dominique', 1, 200, 9);
  ok(r.s === 200 && porte(r.j, 1).pts === 10 * B && porte(r.j, 1).rang === 1 && porte(r.j, 1).sur === 3, 'tentative tardive classée : Dominique premier sur 3, points aussitôt');
  r = await post({ code: C, prenom: 'Camille' });
  ok(porte(r.j, 1).pts < 10 * B && porte(r.j, 1).pts > B && porte(r.j, 1).rang === 2 && porte(r.j, 1).sur === 3, 'le classement bouge : Camille passe deuxième sur 3 (' + porte(r.j, 1).pts + ' points)');
  ok(rang(r.j, 'Dominique').pj === 10 * B && rang(r.j, 'Dominique').rang === 1, 'classement général recalculé : Dominique en tête');
  r = await partie('Dominique', 1, 50, 3);
  ok(r.s === 200 && porte(r.j, 1).rang === 1, 'seconde tentative tardive : la meilleure compte toujours');
  r = await post({ code: C, prenom: 'Dominique', n: 1, action: 'ouvrir' });
  ok(r.s === 409 && r.j.error === 'essais', 'pas de troisième tentative');
  r = await post({ code: C, prenom: 'Dominique', n: 2, action: 'ouvrir' });
  ok(r.s === 403 && r.j.error === 'close', 'porte 2 (questions), close : toujours refusée');

  // Casse-tête du 1er : dépôt tardif accepté, points aussitôt, solution retenue jusqu'à la fin.
  const sol = enigme.casse.solutionCasse('ballotin');
  r = await post({ code: C, prenom: 'Dominique', action: 'casse', grille: 'ballotin' });
  ok(r.j.casse.etat === 'ouverte' && !r.j.casse.verdict, 'casse-tête du 1er, jour 10 : dépôt encore ouvert, rien de montré');
  const avant = rang((await post({ code: C, prenom: 'Dominique' })).j, 'Dominique').pts;
  r = await post({ code: C, prenom: 'Dominique', action: 'casse', grille: 'ballotin', pose: sol });
  ok(r.s === 200 && r.j.casse.verdict.juste === true && r.j.casse.verdict.solution === undefined, 'dépôt tardif juste : verdict immédiat, sans la solution');
  ok(rang((await post({ code: C, prenom: 'Dominique' })).j, 'Dominique').pts === avant + 5, 'ses 5 points entrent aussitôt au classement');
  const faux = JSON.parse(JSON.stringify(sol)), ks = Object.keys(faux); [faux[ks[0]], faux[ks[1]]] = [faux[ks[1]], faux[ks[0]]];
  await post({ code: C, prenom: 'Sacha', action: 'casse', grille: 'ballotin', pose: faux });
  r = await post({ code: C, prenom: 'Sacha', action: 'casse', grille: 'ballotin' });
  ok(r.j.casse.verdict && r.j.casse.verdict.juste === false && r.j.casse.verdict.solution === undefined, 'dépôt faux : la solution n\'est pas montrée avant la fin');

  // La page : Camille (une tentative restante sur la porte 3 ? non : porte 1 jouée une fois) voit sa tentative tardive.
  const br = await chromium.launch();
  for (const [nom, dev] of [['tel', devices['Pixel 7']], ['ordi', { viewport: { width: 1280, height: 900 } }]]) {
    const qui = nom === 'tel' ? 'Camille' : 'Sacha';
    const ctx = await br.newContext({ ...dev });
    await ctx.addInitScript(INIT, [simule, qui, '2026-12-10']);
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    await page.goto(base + '/?ouverture=non&rappel=non#pharmacogames'); await page.waitForTimeout(3000);
    const passer = page.locator('.pl-cer button', { hasText: 'Passer' }); if (await passer.count()) await passer.first().click().catch(() => {});
    await page.locator('#egGrid .eg-cell[data-n="1"]').click(); await page.waitForTimeout(800);
    const txt = await page.locator('#egPanel').innerText();
    ok(/Porte déjà classée/.test(txt) && /4 janvier/.test(txt) && /provisoire/.test(txt), nom + ' : porte 1 classée, annonce de la prolongation et points provisoires');
    ok(await page.locator('#egPlay').innerText() === 'Lancer la tentative 2 sur 2', nom + ' : bouton de la seconde tentative, classée');
    await page.screenshot({ path: path.join(outDir, nom + '-1-prolongee.png'), fullPage: false });
    await page.locator('#egPlay').click(); await page.waitForTimeout(300);
    await page.locator('#egPlay').click(); await page.waitForSelector('#egJbar', { timeout: 15000 });
    ok(!(await page.locator('#egQuit').count()), nom + ' : la tentative tardive part, classée (pas de bouton « Quitter »)');
    r = await post({ code: C, prenom: qui });
    ok(porte(r.j, 1).scores.length === 2, nom + ' : le serveur a décompté la tentative');
    ok(!errs.length, nom + ' : aucune erreur de page ' + errs.join(' ; '));
    await ctx.close();
  }
  await br.close();

  // Jour 35 (4 janvier) : dernier jour. Jour 36 : tout est clos, la solution du casse-tête sort.
  le('2027-01-04T22:00:00+01:00');
  await post({ code: C, prenom: 'Sacha', action: 'sapin', jours: [3] });
  r = await post({ code: C, prenom: 'Sacha', n: 3, action: 'ouvrir' });
  ok(r.s === 200 && r.j.jeton, 'le 4 janvier au soir : la porte 3 se joue encore');
  le('2026-12-31T00:30:00+01:00');
  r = await post({ code: C, prenom: 'Sacha', action: 'casse', grille: 'ballotin' });
  ok(r.j.casse.etat === 'ouverte' && !(r.j.casse.verdict && r.j.casse.verdict.solution), 'le 31 : casse-tête encore ouvert, pas de solution');
  le('2027-01-05T00:30:00+01:00');
  r = await post({ code: C, prenom: 'Camille', n: 3, action: 'ouvrir' });
  ok(r.s === 403 && r.j.error === 'close', 'le 5 janvier : jeux d\'adresse clos');
  r = await post({ code: C, prenom: 'Camille' });
  ok(porte(r.j, 1).jusqu === undefined && r.j.portes.filter(p => p.etat === 'close').length === 25 && porte(r.j, 25).ferme === '2027-01-04' && porte(r.j, 25).jusqu === undefined, 'le 5 janvier : plus de prolongation annoncée, les 25 portes closes');
  r = await post({ code: C, prenom: 'Camille', action: 'casse', grille: 'ballotin', pose: sol });
  ok(r.s === 403 && r.j.error === 'close', 'le 5 janvier : dépôt de casse-tête refusé');
  r = await post({ code: C, prenom: 'Sacha', action: 'casse', grille: 'ballotin' });
  ok(r.j.casse.etat === 'close' && r.j.casse.verdict.solution && r.j.casse.verdict.juste === false, 'le 5 janvier : la solution du casse-tête est montrée');

  // Sans prolongation (réglage des bancs d'avant) : la porte classée refuse toute tentative.
  enigme.finJeux(0); le('2026-12-10T10:00:00+01:00');
  r = await post({ code: C, prenom: 'Camille', n: 3, action: 'ouvrir' });
  ok(r.s === 403 && r.j.error === 'close', 'finJeux(0) : comportement d\'avant, porte close refusée');

  server.close();
  console.log(res.filter(Boolean).length + ' sur ' + res.length);
  process.exit(res.every(Boolean) ? 0 : 1);
})();
