// Remise à zéro d'une porte pour un joueur, par l'administration (action `reinitialiser` de /api/enigme).
// Magasin simulé, codes et noms factices. Usage : ADMIN_CODE=… node outils/essai-reinitialiser.js <dépôt>
const path = require('path');
const repo = process.argv[2] || process.cwd();
process.env.VOTE_CODE = 'poche-1234'; process.env.BLOB_READ_WRITE_TOKEN = 'x';
const store = new Map(); let etagN = 0;
const fake = {
  async get(p) { const f = store.get(p); return f ? { statusCode: 200, stream: new Response(f.body).body, headers: new Headers(), blob: { etag: 'W/' + f.etag } } : null; },
  async put(p, body, o) { const g = store.get(p); if (o.ifMatch ? (!g || g.etag !== o.ifMatch) : (g && !o.allowOverwrite)) throw new Error('précondition'); store.set(p, { body: String(body), etag: 'e' + (++etagN) }); return { etag: 'W/e' + etagN }; },
  async head(p) { const f = store.get(p); if (!f) throw new Error('absent'); return { etag: 'W/' + f.etag }; },
  async del(p) { store.delete(p); },
};
const blobId = require.resolve('@vercel/blob', { paths: [repo] });
require.cache[blobId] = { id: blobId, filename: blobId, loaded: true, exports: fake };
const h = require(path.join(repo, 'api/enigme.js')); h.sansVerrou = true;
let simule = 0; h.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const C = 'poche-1234', R = 'sapin-4242', A = process.env.ADMIN_CODE;
const post = body => new Promise(done => { const res = { status(c) { this.c = c; return this; }, json(o) { done({ s: this.c || 200, j: JSON.parse(JSON.stringify(o)) }); }, setHeader() {} }; h({ method: 'POST', body }, res); });
const fichier = p => (store.get(p) ? JSON.parse(store.get(p).body || 'null') : null);
let ko = 0, n = 0;
const check = (nom, ok, d) => { n++; if (!ok) ko++; console.log((ok ? 'OK   ' : 'ÉCHEC') + ' ' + nom + (ok ? '' : '  -> ' + String(JSON.stringify(d)).slice(0, 500))); };
async function jouer(code, prenom, porte, brut) {
  const o = await post({ code, prenom, n: porte, action: 'ouvrir' });
  simule += 10000;
  return post({ code, prenom, n: porte, jeton: o.j.jeton, score: 0, brut });
}
(async () => {
  le('2026-11-26T10:00:00+01:00');
  await post({ code: A, participants: ['Alba', 'Bruno'] });
  await post({ code: A, restreint: { code: R, noms: ['Tess', 'Ugo'], aussi: [] } });
  await post({ code: C, prenom: 'Albator', nom: 'Alba', action: 'profil', avatar: [1, 2, 3] });
  await post({ code: R, prenom: 'Tessa', nom: 'Tess', action: 'profil', avatar: [1, 2, 3] });
  await post({ code: R, prenom: 'Ugo', nom: 'Ugo', action: 'profil', avatar: [1, 2, 3] });
  le('2026-12-01T10:00:00+01:00');
  for (const [c, p] of [[R, 'Tessa'], [R, 'Ugo'], [C, 'Albator']]) {
    await post({ code: c, prenom: p, n: 1, action: 'libre' });
    for (let i = 0; i < 3; i++) await jouer(c, p, 1, 0);
  }
  let r = await post({ code: R, prenom: 'Tessa', n: 1, action: 'ouvrir' });
  check('trois tentatives jouées : la quatrième est refusée (409 essais)', r.s === 409 && r.j.error === 'essais', r);
  const ugo = JSON.stringify(fichier('enigme-restreint.json').ugo);

  r = await post({ code: C, reinitialiser: { joueur: 'Tess', n: 1, groupe: true } });
  check('avec le code d\'équipe : rien', fichier('enigme-restreint.json').tessa.r[1].e.length === 3 && !(r.j && r.j.reinitialise), r);
  r = await post({ code: R, reinitialiser: { joueur: 'Tess', n: 1, groupe: true } });
  check('avec le code du groupe : rien', fichier('enigme-restreint.json').tessa.r[1].e.length === 3 && !(r.j && r.j.reinitialise), r);
  r = await post({ code: A, reinitialiser: { joueur: 'Tess', n: 99, groupe: true } });
  check('porte hors rang : 400', r.s === 400, r);
  r = await post({ code: A, reinitialiser: { joueur: 'Tess', n: 1 } });
  check('sans `groupe`, la fiche du groupe n\'est pas trouvée', r.j.reinitialise === false && r.j.trouves === 0, r);
  r = await post({ code: A, reinitialiser: { joueur: 'Tess', n: 1, groupe: true, essai: true } });
  check('essai : lecture seule, trois tentatives et un essai libre rendus', r.j.reinitialise === false && r.j.avant.r.e.length === 3 && r.j.avant.libres['1'] === 1 && fichier('enigme-restreint.json').tessa.r[1].e.length === 3, r);
  r = await post({ code: A, reinitialiser: { joueur: 'Tess', n: 1, groupe: true } });
  const T = fichier('enigme-restreint.json').tessa;
  check('remise à zéro par le nom de liste : partie et essais libres effacés', r.j.reinitialise === true && r.j.avant.r.e.length === 3 && !T.r[1] && !(T.l2 || {})['1'], [r, T]);
  check('la fiche garde le reste (pseudo, nom, avatar)', T.p === 'Tessa' && T.l === 'Tess' && Array.isArray(T.a), T);
  check('l\'autre joueur du groupe n\'est pas touché', JSON.stringify(fichier('enigme-restreint.json').ugo) === ugo);
  check('le fichier principal n\'est pas touché', fichier('enigme.json').albator.r[1].e.length === 3);
  r = await post({ code: R, prenom: 'Tessa', n: 1, action: 'libre' });
  check('un essai libre repart', r.s === 200, r);
  r = await jouer(R, 'Tessa', 1, 120);
  check('une tentative classée repart et s\'enregistre', r.s === 200 && fichier('enigme-restreint.json').tessa.r[1].e.length === 1 && fichier('enigme-restreint.json').tessa.r[1].e[0].b === 120, r);
  r = await post({ code: A, reinitialiser: { joueur: 'albator', n: 1 } });
  check('groupe principal, par le pseudo : remise à zéro', r.j.reinitialise === true && !fichier('enigme.json').albator.r[1], r);
  console.log(`\n${n - ko} OK, ${ko} échec(s)`);
  process.exit(ko ? 1 : 0);
})();
