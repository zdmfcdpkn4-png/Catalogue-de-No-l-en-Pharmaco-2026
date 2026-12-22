// Banc du relevé de minuit par fiche (demande du pharmacien, 22 décembre : un joueur renommé dans la journée paraissait
// « nouveau au classement »). Vrai api/enigme.js, vraie banque, magasin simulé, joueurs factices.
// ADMIN_CODE=… node outils/essai-veille-pseudo.js "$PWD"
const path = require('path'), repo = process.argv[2] || path.join(__dirname, '..');
process.env.VOTE_CODE = 'poche-1234'; process.env.BLOB_READ_WRITE_TOKEN = 'x';
const store = new Map(); let etagN = 0;
const fake = {
  async get(p) { const f = store.get(p); return f ? { statusCode: 200, stream: new Response(f.body).body, headers: new Headers(), blob: { etag: 'W/' + f.etag } } : null; },
  async put(p, body, o) { const g = store.get(p); if (o.ifMatch ? (!g || g.etag !== o.ifMatch) : (g && !o.allowOverwrite)) throw new Error('précondition'); store.set(p, { body: Buffer.isBuffer(body) ? body : String(body), etag: 'e' + (++etagN) }); return { pathname: p }; },
};
const blobId = require.resolve('@vercel/blob', { paths: [repo] });
require.cache[blobId] = { id: blobId, filename: blobId, loaded: true, exports: fake };
const enigme = require(path.join(repo, 'api/enigme.js'));
let simule = 0; enigme.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const post = body => new Promise(ok => { const res = { setHeader() {}, status(c) { this.c = c; return this; }, json(j) { ok({ s: this.c || 200, j }); }, end() { ok({ s: this.c || 200, j: {} }); } }; enigme({ method: 'POST', body, headers: {} }, res); });
const res = [], ok = (c, t) => { res.push(Boolean(c)); console.log((c ? 'OK   ' : 'ÉCHEC ') + t); };
const C = 'poche-1234', F = 'classement-veille.json';
(async () => {
  le('2026-11-27T10:00:00+01:00');
  for (const p of ['Camille', 'Elodie', 'Bruno']) await post({ code: C, prenom: p, action: 'profil', avatar: [1, 2, 3] });
  const J = JSON.parse(String(store.get('enigme.json').body));
  for (const k of Object.keys(J)) J[k].l = 'Nom ' + J[k].p; // nom de liste factice, distinct du pseudo
  store.set('enigme.json', { body: JSON.stringify(J), etag: 'pose' });
  const lire = async prenom => { const r = await post({ code: C, prenom }); return r.j.classement || []; };
  const de = (L, p) => L.find(x => x.p === p);
  const fichier = () => JSON.parse(String(store.get(F).body));

  // 1. Relevé natif : rangs par fiche gardés, et un joueur renommé dans la journée garde son évolution.
  le('2026-12-20T09:00:00+01:00');
  let L = await lire('Camille');
  ok(L.length === 3 && L.every(x => x.av !== undefined), 'le 20 : les trois joueurs ont un rang de la veille');
  let v = fichier();
  ok(v.ji && v.ji['l:' + 'nom elodie'.normalize('NFD').replace(/[\u0300-\u036f]/g, '')] !== undefined && Object.keys(v.ji).length === 3 && v.jsi && Object.keys(v.jsi).length === 3, 'relevé gardé avec les rangs par fiche (' + Object.keys(v.ji || {}).join(', ') + ')');
  let r = await post({ code: C, prenom: 'Elodie', action: 'renommer', pseudo: 'Zelda' });
  ok(r.s === 200, 'Elodie devient Zelda (' + r.s + ' ' + (r.j.error || '') + ')');
  L = await lire('Camille');
  ok(de(L, 'Zelda') && de(L, 'Zelda').av !== undefined && Array.isArray(de(L, 'Zelda').avs) && !de(L, 'Elodie'), 'renommée dans la journée : rang de la veille et rangs par épreuve gardés, plus de « nouveau »');
  ok(!JSON.stringify(L).includes('Nom ') && !JSON.stringify(L).includes('l:nom'), 'ni nom de liste ni identifiant de fiche dans le classement servi');
  r = await post({ code: C, prenom: 'Diane', action: 'profil', avatar: [2, 2, 2] });
  L = await lire('Camille');
  ok(de(L, 'Diane') && de(L, 'Diane').av === undefined, 'vraie nouvelle venue du jour : pas de rang de la veille (pastille « nouveau »)');

  // 2. Relevé du jour au format d'avant (par pseudo seulement), joueuse renommée depuis minuit : complété par fiche.
  le('2026-12-21T09:00:00+01:00');
  store.set(F, { body: JSON.stringify({ jour: 21, j: { Camille: 1, Elodie: 2, Bruno: 3, Diane: 4 }, b: {}, js: { Camille: [1, 1, 1], Elodie: [2, 2, 2], Bruno: [3, 3, 3], Diane: [4, 4, 4] }, bs: {} }), etag: 'ancien' });
  L = await lire('Camille');
  ok(de(L, 'Camille').av === 1 && de(L, 'Bruno').av === 3 && de(L, 'Diane').av === 4, 'ancien format : rangs de minuit gardés pour les pseudos inchangés');
  ok(de(L, 'Zelda').av !== undefined, 'ancien format, joueuse renommée depuis minuit : rang recalculé, plus de « nouveau » (' + de(L, 'Zelda').av + ')');
  v = fichier();
  ok(v.jour === 21 && v.ji && Object.keys(v.ji).length === 4 && v.j.Elodie === 2, 'fichier complété une fois, rangs par pseudo conservés');

  // 3. Ancien format sans personne de renommé : une nouvelle venue reste nouvelle.
  le('2026-12-22T09:00:00+01:00');
  store.set(F, { body: JSON.stringify({ jour: 22, j: { Camille: 1, Zelda: 2, Bruno: 3, Diane: 4 }, b: {}, js: { Camille: [1, 1, 1], Zelda: [2, 2, 2], Bruno: [3, 3, 3], Diane: [4, 4, 4] }, bs: {} }), etag: 'ancien2' });
  L = await lire('Camille');
  ok(de(L, 'Zelda').av === 2, 'ancien format sans renommage : rang de minuit inchangé');
  await post({ code: C, prenom: 'Fanny', action: 'profil', avatar: [3, 3, 3] });
  L = await lire('Camille');
  ok(de(L, 'Fanny') && de(L, 'Fanny').av === undefined && de(L, 'Zelda').av === 2, 'nouvelle venue : toujours sans rang de la veille');

  // 4. Brigades : inchangées (rang de la veille servi).
  const e = (await post({ code: C, prenom: 'Camille' })).j;
  ok((e.brigades || []).length > 0 ? (e.brigades || []).every(t => 'rang' in t) : true, 'brigades servies comme avant');
  const n = res.filter(Boolean).length; console.log(n + ' / ' + res.length + ' contrôles'); process.exit(n === res.length ? 0 : 1);
})().catch(e => { console.log('ARRÊT', e.stack.split('\n').slice(0, 4).join(' ')); process.exit(1); });
