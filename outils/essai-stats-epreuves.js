const http = require('http'), fs = require('fs'), path = require('path');
const { chromium, devices } = require('playwright');
const [, , repo, outDir] = process.argv;
fs.mkdirSync(outDir, { recursive: true });
process.env.VOTE_CODE = 'poche-1234'; process.env.BLOB_READ_WRITE_TOKEN = 'x'; process.env.ADMIN_JOUEUR = 'Camille'; process.env.STATS_JOURNAL = '1';
const store = new Map(); let etagN = 0;
const fake = {
  async get(p) { const f = store.get(p); return f ? { statusCode: 200, stream: new Response(f.body).body, headers: new Headers(), blob: { etag: 'W/' + f.etag } } : null; },
  async put(p, body, o) { const g = store.get(p); if (o.ifMatch ? (!g || g.etag !== o.ifMatch) : (g && !o.allowOverwrite)) throw new Error('précondition'); store.set(p, { body: Buffer.isBuffer(body) ? body : String(body), etag: 'e' + (++etagN) }); return { pathname: p }; },
};
const blobId = require.resolve('@vercel/blob', { paths: [repo] });
require.cache[blobId] = { id: blobId, filename: blobId, loaded: true, exports: fake };
const enigme = require(path.join(repo, 'api/enigme.js'));
const stats = require(path.join(repo, 'api/stats.js'));
let simule = 0; enigme.maintenant = () => new Date(simule); stats.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const H = { '/api/enigme': enigme, '/api/stats': stats }[u.pathname];
    if (!H) { res.statusCode = 404; return res.end('{}'); }
    let raw = ''; for await (const c of req) raw += c;
    try { req.body = raw ? JSON.parse(raw) : undefined; } catch (e) { req.body = undefined; }
    res.status = c => { res.statusCode = c; return res; };
    res.json = o => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(o)); };
    return H(req, res);
  }
  const f = path.join(repo, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
  if (!f.startsWith(repo) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end('404'); }
  res.setHeader('Content-Type', TYPES[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(res);
});
// Banc du Pharmadoku et du blind test dans le tableau de bord (demande du pharmacien, 21 décembre) :
// ADMIN_CODE=… node outils/essai-stats-epreuves.js "$PWD" <dossier>. Vrais serveurs (api/enigme.js, api/stats.js), vraie banque,
// magasin simulé, joueurs et parties factices posés dans le magasin, code d'équipe factice. Aucun titre n'est affiché.
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port, C = 'poche-1234', A = process.env.ADMIN_CODE;
  const post = async (url, body) => { const r = await fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json() }; };
  const res = [], ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
  const T = iso => new Date(iso).getTime();
  le('2026-11-27T10:00:00+01:00');
  for (const p of ['Camille', 'Elodie', 'Bruno']) await post('/api/enigme', { code: C, prenom: p, action: 'profil', avatar: [1, 2, 3] });
  // Parties factices : Camille finit la séance du 1er sans faute et le blind test du 21 ; Elodie dépose une grille fausse et laisse
  // un blind test en cours ; Bruno ne joue ni l'un ni l'autre.
  const J = JSON.parse(String(store.get('enigme.json').body)), sol = id => enigme.casse.solutionCasse(id);
  const faux = id => { const s = JSON.parse(JSON.stringify(sol(id))), k = Object.keys(s); [s[k[0]], s[k[1]]] = [s[k[1]], s[k[0]]]; return s; };
  for (const k of Object.keys(J)) J[k].l = J[k].p;
  const d1 = T('2026-12-01T12:00:00+01:00'), d21 = T('2026-12-21T09:00:00+01:00');
  J.camille.ct = { ballotin: { p: sol('ballotin'), t: d1 }, guirlande: { p: sol('guirlande'), t: d1 + 6e5 }, buche: { p: sol('buche'), t: d1 + 12e5 }, bascule: { p: faux('bascule'), t: T('2026-12-06T12:00:00+01:00') } };
  J.elodie.ct = { ballotin: { p: faux('ballotin'), t: d1 + 36e5 } };
  // Séance du 21 (troisième entrée de `seances`, clé bt3) : dix airs, 6 justes (2 en 3 s, 2 en 8 s, 2 en 15 s), 3 faux, 1 sans réponse.
  const tps = [3, 3, 8, 8, 15, 15, 4, 4, 4, 0];
  J.camille.bt3 = { t: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], o: Array.from({ length: 10 }, (_, i) => [i, 100, 101, 102]), r: tps.map((s, i) => ({ d: d21 + i * 6e4, c: i < 6 ? 0 : i < 9 ? 1 : -1, v: d21 + i * 6e4 + (s + 1) * 1000 })) };
  J.elodie.bt3 = { t: [10, 11, 12], o: [[10, 100, 101, 102], [100, 11, 101, 102], [12, 100, 101, 102]], r: [{ d: d21, c: 0, v: d21 + 3000 }, { d: d21 + 6e4, c: 0, v: d21 + 64000 }, { d: d21 + 12e4 }] };
  store.set('enigme.json', { body: JSON.stringify(J), etag: 'pose' });
  store.set('participants.json', { body: JSON.stringify({ noms: ['Camille', 'Elodie', 'Bruno', 'Diane'] }), etag: 'l' });

  le('2026-12-21T12:00:00+01:00');
  ok((await post('/api/stats', { admin: 'faux', action: 'stats', profil: { code: C, prenom: 'Camille' } })).s === 401, 'sans le code d\'administration : refus');
  // Journal : modules Pharmadoku et blind test, joueur identifié et appareil anonyme (compteurs anonymes déjà gardés à six rangs).
  store.set('frequentation.json', { body: JSON.stringify({ '2026-12-21': { an: { c: 1, m: [1, 0, 0, 0, 0, 0], a: [1, 0] } } }), etag: 'f' });
  let r = await post('/api/stats', { code: C, prenom: 'Elodie', journal: [{ j: '2026-12-21', c: 1, m: ['sapin', 'pharmadoku', 'blind'], a: 't', h: simule, dc: 1, dm: ['sapin', 'pharmadoku', 'blind'], dh: [12], n: true }] });
  ok(r.s === 200 && r.j.ok, 'journal : un joueur identifié déclare Pharmadoku et blind test');
  r = await post('/api/stats', { code: C, journal: [{ j: '2026-12-21', c: 1, m: ['pharmadoku'], a: 'o', h: simule, dc: 1, dm: ['pharmadoku'], dh: [12], n: true }] });
  ok(r.s === 200 && r.j.ok, 'journal : un appareil sans joueur identifié déclare le Pharmadoku');
  // Vote de la Hype (22 décembre) : gestes de la centrifugeuse et voies de vote, champ vc ; un geste inconnu est écarté, un second envoi s'ajoute.
  r = await post('/api/stats', { code: C, prenom: 'Elodie', journal: [{ j: '2026-12-21', c: 1, m: ['sapin'], a: 't', h: simule, dc: 0, dm: [], dh: [], n: false, vc: ['affiche', 'fenetre', 'v-fen', 'pirate'] }] });
  const r2 = await post('/api/stats', { code: C, prenom: 'Elodie', journal: [{ j: '2026-12-21', c: 1, m: ['sapin'], a: 't', h: simule, dc: 0, dm: [], dh: [], n: false, vc: ['tourne'] }] });
  const r3 = await post('/api/stats', { code: C, prenom: 'Bruno', journal: [{ j: '2026-12-21', c: 1, m: ['palmares'], a: 'o', h: simule, dc: 1, dm: ['palmares'], dh: [12], n: true, vc: ['detail', 'v-bul', 'retrait'] }] });
  ok(r.s === 200 && r2.s === 200 && r3.s === 200, 'journal : gestes du vote de la Hype déclarés');
  r = await post('/api/stats', { admin: A, action: 'stats', profil: { code: C, prenom: 'Camille' } });
  const G = r.j.groupes && r.j.groupes.principal, F = k => G.joueurs.find(f => f.cle === k), E = r.j.epreuves || {};
  ok(r.s === 200 && G && G.joueurs.length === 3, 'lecture des statistiques : trois fiches');
  ok(E.casse.length === 19 && E.blind.map(x => x[0]).join() === '21,23,24,25' && E.blind.find(x => x[0] === 25)[1] === 20, 'épreuves : 19 grilles, séances de blind test du 21, 23, 24 et 25');
  const c = F('camille'), e = F('elodie'), b = F('bruno');
  ok(c.ct.ballotin[1] === 1 && c.ct.guirlande[1] === 1 && c.ct.buche[1] === 1 && c.ct.bascule[1] === 0 && c.ct.ballotin[0] === d1, 'Camille : trois grilles justes le 1er, une fausse le 6, heures de dépôt');
  ok(e.ct.ballotin[1] === 0 && Object.keys(b.ct).length === 0 && Object.keys(b.bt).length === 0, 'Elodie : une grille fausse ; Bruno : rien');
  const x = c.bt[21];
  ok(x && x[0] === d21 && x[1] === 10 && x[2] === 10 && x[3] === 6 && x[4].join() === '2,2,2' && x[8] === 1, 'Camille, blind test du 21 : dix airs, six reconnus, paliers 2, 2, 2, un sans réponse (' + JSON.stringify(x && x.slice(1, 5)) + ')');
  ok(x && x[5] === 8 && x[6] === 20 && x[7].length === 9 && x[7][0] === 3, 'points de la séance ramenés au plafond (' + (x && x[5]) + '/20), neuf temps de réponse');
  const y = e.bt[21];
  ok(y && y[1] === 2 && y[3] === 1 && y[4].join() === '1,0,0' && y[8] === 0, 'Elodie : séance en cours, deux airs scellés, un reconnu');
  ok(c.ah['2026-12-01|12'] >= 3 && c.ah['2026-12-21|9'] >= 20, 'dépôts et airs comptés dans les actions du concours');
  ok(!/"t"\s*:\s*"|titre|notes/.test(JSON.stringify(r.j.epreuves) + JSON.stringify(c.bt) + JSON.stringify(c.ct)), 'ni titre, ni notes, ni pose dans le relevé');
  ok(e.cx['2026-12-21'][1].join() === 'sapin,pharmadoku,blind', 'journal relu : modules de la joueuse');
  ok(e.cx['2026-12-21'][4].join() === 'affiche,fenetre,tourne,v-fen' && b.cx['2026-12-21'][4].join() === 'detail,v-bul,retrait' && e.cx['2026-12-21'][1].join() === 'sapin,pharmadoku,blind', 'journal relu : gestes de vote par joueuse, geste inconnu écarté, modules intacts (' + e.cx['2026-12-21'][4].join() + ')');
  const an = r.j.journal.jours.find(z => z.d === '2026-12-21').an;
  ok(an.m.length === 8 && an.m[6] === 1 && an.m[7] === 0 && an.m[0] === 1 && an.m.every(Number.isFinite), 'compteurs anonymes : huit rangs, Pharmadoku à 1, sans valeur perdue (' + an.m.join() + ')');

  // Page : le tableau de bord, ordinateur puis téléphone.
  const br = await chromium.launch();
  for (const [nom, vp] of [['ordi', { width: 1280, height: 900 }], ['tel', { width: 390, height: 844 }]]) {
    const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 1 });
    await ctx.addInitScript("(" + ((t, code) => { const D = Date, d = t - D.now(); Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() + d])); } static now() { return D.now() + d; } }; localStorage.setItem('pharmacotechnie-enigme-2026', JSON.stringify({ code, prenom: 'Camille' })); }).toString() + ")(" + simule + ",'" + C + "')");
    const p = await ctx.newPage(), err = []; p.on('pageerror', z => err.push(z.message));
    await p.goto(base + '/?ouverture=non&rappel=non&noel=non#tableau-de-bord'); await p.waitForSelector('#tdbCode'); await p.fill('#tdbCode', A); await p.keyboard.press('Enter');
    await p.waitForSelector('#tdb-s-pharmadoku');
    const moi = p.locator('#tdbMoi'); if (await moi.count() && !(await moi.isChecked())) { await moi.evaluate(el => el.click()); await p.waitForTimeout(300); }
    await p.locator('#tdbPer').evaluate(el => { el.value = 'tout'; el.dispatchEvent(new Event('change')); }); await p.waitForTimeout(400);
    const txt = sel => p.locator(sel).innerText();
    const ph = (await txt('#tdb-s-pharmadoku')).replace(/\s+/g, ' '), bl = (await txt('#tdb-s-blind')).replace(/\s+/g, ' ');
    ok(/5 grilles déposées sur la période, dont 3 justes \(60 %\)/.test(ph), nom + ' : section Pharmadoku, 5 grilles déposées dont 3 justes');
    const l1 = await p.locator('#tdb-s-pharmadoku tbody tr').first().innerText();
    ok(/^1er déc\.\s+2\s+1\s+1\s+1\/2 · 50 %\s+1\/1 · 100 %\s+1\/1 · 100 %/.test(l1.replace(/\n/g, ' ')), nom + ' : séance du 1er : 2 joueurs, 1 série finie, 1 sans faute, justes par grille (' + l1.replace(/\s+/g, ' ') + ')');
    ok(/12 airs joués/.test(bl) && /dont 7 reconnus \(58 %\)/.test(bl), nom + ' : section Blind test, 12 airs joués dont 7 reconnus');
    const l2 = (await p.locator('#tdb-s-blind tbody tr').first().innerText()).replace(/\s+/g, ' ');
    ok(/^21 déc\. 2 1 7\/12 · 58 % 6\/10 3 2 2 4 1 4 s 8\/20/.test(l2), nom + ' : séance du 21 : joueurs, séries finies, paliers, faux, sans réponse, médiane, points (' + l2 + ')');
    const vo = (await txt('#tdb-s-centrifugeuse')).replace(/\s+/g, ' ');
    ok(/Utilisateurs 1 /i.test(vo) && /Votants relevés 2 /i.test(vo) && /Votes par la centrifugeuse 50 %/i.test(vo) && /1 sur 2 votes relevés/.test(vo) && /Affiche suivie 100 %/i.test(vo) && /Retraits 1 /i.test(vo), nom + ' : section du vote : repères (' + vo.slice(0, 330) + ')');
    ok(/Type de vote réalisé/i.test(vo) && /fenêtre de l'accueil 1 \(50 %\)/i.test(vo) && /Bulletin détaillé 1 \(50 %\)/i.test(vo) && /page Palmarès 0 \(0 %\)/i.test(vo) && /Fiche du catalogue 0 \(0 %\)/i.test(vo), nom + ' : section du vote : type de vote réalisé');
    const mo = await txt('#tdb-s-modules');
    ok(/Pharmadoku/.test(mo) && /Blind test/.test(mo), nom + ' : « Modules ouverts » porte Pharmadoku et Blind test');
    const lg = (await p.locator('.tdb-joueurs tbody tr[data-k="p:camille"]').innerText()).replace(/\s+/g, ' ');
    ok(/3\/4/.test(lg) && /6\/10/.test(lg), nom + ' : table des joueurs : 3/4 au Pharmadoku, 6/10 au blind test');
    await p.locator('.tdb-joueurs [data-fiche="p:camille"]').first().click(); await p.waitForSelector('.tdb-pan-c');
    const fi = (await txt('.tdb-pan-c')).replace(/\s+/g, ' ');
    ok(/Pharmadoku 3 ?\/4/i.test(fi) && /Blind test 6 ?\/10/i.test(fi) && /Grille 3/.test(fi) && /fausse/.test(fi) && /2 \/ 2 \/ 2/.test(fi) && /8\/20/.test(fi), nom + ' : fiche de la joueuse : repères, grilles et séance de blind test');
    await p.locator('.tdb-pan-c').screenshot({ path: path.join(outDir, 'stats-fiche-' + nom + '.png') }).catch(() => {});
    await p.locator('.tdb-pan-x').click();
    for (const k of ['pharmadoku', 'blind', 'modules', 'centrifugeuse']) { await p.locator('#tdb-s-' + k).scrollIntoViewIfNeeded(); await p.locator('#tdb-s-' + k).screenshot({ path: path.join(outDir, 'stats-' + k + '-' + nom + '.png') }); }
    const large = await p.evaluate(() => { const b = document.querySelector('.tdb-boite'); return b.scrollWidth - b.clientWidth; });
    ok(large <= 1 && !err.length, nom + ' : rien ne déborde, aucune erreur ' + err.join(' | '));
    // Un toucher dans le bloc du Pharmadoku ou du blind test est noté par stats.js (blocs factices).
    if (nom === 'tel') {
      await p.goto(base + '/?ouverture=non&rappel=non&noel=non#sapin'); await p.waitForTimeout(800);
      await p.evaluate(() => { for (const c of ['ct-sapin', 'bt-sapin']) { const d = document.createElement('div'); d.className = c; d.innerHTML = '<button type="button">x</button>'; document.body.appendChild(d); d.querySelector('button').click(); } });
      const m = await p.evaluate(() => { const S = JSON.parse(localStorage.getItem('pm-stats')); return Object.values(S.d)[0].m.join(); });
      ok(/pharmadoku/.test(m) && /blind/.test(m), 'stats.js note les deux modules au toucher (' + m + ')');
    }
    await ctx.close();
  }
  await br.close(); server.close();
  const n = res.filter(Boolean).length; console.log(n + ' / ' + res.length + ' contrôles'); process.exit(n === res.length ? 0 : 1);
})();
