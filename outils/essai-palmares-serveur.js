// Banc provisoire du vote de la Hype : serveur réel, magasin en mémoire.
const path = require('path'), R = process.argv[2] || require('path').join(__dirname, '..');
const mag = new Map(); let v = 0;
require.cache[require.resolve(path.join(R, 'node_modules/@vercel/blob'))] = { exports: {
  get: async f => mag.has(f) ? { statusCode: 200, stream: new Response(mag.get(f).d).body, blob: { etag: mag.get(f).e } } : null,
  put: async (f, d, o) => { const a = mag.get(f); if (o.ifMatch && (!a || a.e !== o.ifMatch)) throw new Error('conflit'); if (!o.ifMatch && a && !o.allowOverwrite && o.allowOverwrite !== undefined) throw new Error('existe'); mag.set(f, { d, e: '"' + (++v) + '"' }); return {}; },
} };
process.env.VOTE_CODE = 'equipe'; process.env.ADMIN_CODE = 'admin'; process.env.BLOB_STORE_ID = 'x';
const h = require(path.join(R, 'api/votes.js'));
const post = body => new Promise(ok => { const res = { setHeader() {}, status(s) { this.s = s; return this; }, json(j) { ok({ s: this.s, j }); } }; h({ method: 'POST', body }, res); });
let n = 0, ko = 0; const t = (c, m) => { n++; if (!c) { ko++; console.log('ECHEC', m); } };
const le = d => { h.maintenant = () => new Date(d); };
module.exports = { post, mag, le, h };
if (require.main === module) (async () => {
  mag.set('participants.json', { d: JSON.stringify({ noms: ['Alice', 'Bruno', 'Chloé'] }), e: '"p"' });
  const C = { code: 'equipe' };
  le('2026-11-29T12:00:00+01:00');
  let r = await post(C); t(r.s === 200 && r.j.ouvre === '2026-11-30' && r.j.ferme === '2027-01-04' && !r.j.clos, 'lecture avant ouverture');
  r = await post({ ...C, prenom: 'Alice', jeu: 'A' }); t(r.s === 403 && r.j.error === 'scellee', 'scellee');
  le('2026-11-30T08:00:00+01:00');
  r = await post({ ...C, prenom: 'Alice', jeu: 'A' }); t(r.s === 200 && r.j.votes[0].g === 'A' && !r.j.votes[0].c, 'ancien format');
  r = await post({ ...C, prenom: 'Alice', jeu: 'A' }); t(r.j.inchange, 'inchangé ancien format');
  r = await post({ ...C, prenom: 'Alice', jeu: 'A', cats: { E: 'A', X: '' } }); t(r.s === 409 && r.j.error === 'deja', '409 sur ajout de catégories');
  r = await post({ ...C, prenom: 'Alice', jeu: 'A', cats: { E: 'A', X: '' }, remplacer: true }); t(r.s === 200 && r.j.remplace && r.j.votes[0].c.E === 'A' && !('X' in r.j.votes[0].c), 'bulletin complet');
  r = await post({ ...C, prenom: 'Alice', jeu: 'A', cats: { E: 'A' } }); t(r.j.inchange, 'inchangé nouveau format');
  r = await post({ ...C, prenom: 'Alice', jeu: 'B', remplacer: true }); t(r.s === 200 && r.j.votes[0].g === 'B' && r.j.votes[0].c.E === 'A', 'ancien format garde les catégories');
  r = await post({ ...C, prenom: 'Alice', jeu: 'B', cats: { E: 'A' }, remplacer: true }); t(r.s === 400 && r.j.error === 'hype', 'plus grande Hype hors de ses médaillés : refusée');
  r = await post({ ...C, prenom: 'Alice', jeu: 'B', cats: { E: 'A', F: 'B' }, remplacer: true }); t(r.s === 200 && r.j.votes[0].g === 'B', 'plus grande Hype parmi ses médaillés');
  r = await post({ ...C, prenom: 'Alice', jeu: '', cats: { X: 'x9' }, remplacer: true }); t(r.s === 200 && !r.j.votes[0].g && r.j.votes[0].c.X === 'x9', 'médailles sans plus grande Hype');
  r = await post({ ...C, prenom: 'Bruno', jeu: '', cats: { F: 'f1' } }); t(r.s === 200 && !('g' in r.j.votes[1]) && r.j.votes[1].c.F === 'f1', 'catégories sans voix générale');
  r = await post({ ...C, prenom: 'Chloé', jeu: '', cats: {} }); t(r.s === 400 && r.j.error === 'jeu', 'bulletin vide');
  r = await post({ ...C, prenom: 'Chloé', cats: { E: '  ' } }); t(r.s === 400 && r.j.error === 'jeu', 'bulletin blanc');
  for (const cats of [{ Z: 'x' }, [], 'x', null, { E: 3 }, { E: 'x'.repeat(81) }, { E: 'a\u0001' }]) { r = await post({ ...C, prenom: 'Chloé', jeu: '', cats }); t(r.s === 400 && r.j.error === 'cats', 'cats refusé ' + JSON.stringify(cats)); }
  r = await post({ ...C, prenom: 'Zoé', jeu: 'e', cats: { E: 'e' } }); t(r.s === 400 && r.j.error === 'liste', 'hors liste');
  // Champ joueur (pseudo) : le serveur retrouve le nom de liste dans les fiches des Pharmacogames.
  mag.set('enigme.json', { d: JSON.stringify({ capsule: { p: 'Capsule', l: 'Chloé' }, sirop: { p: 'Sirop' } }), e: '"e"' });
  mag.set('votes.json', { d: JSON.stringify({ ...JSON.parse(mag.get('votes.json').d), 'chloé': undefined, chloe: { p: 'Chloé', g: 'Vieux', t: 5 } }), e: '"v0"' });
  r = await post({ ...C, joueur: 'Capsule' }); t(r.s === 200 && r.j.mien && r.j.mien.g === 'Vieux' && !Object.keys(r.j.mien.c).length, 'joueur : lecture de son bulletin, vote à l\'ancien format lu');
  r = await post({ ...C, joueur: 'Sirop' }); t(r.s === 400 && r.j.error === 'joueur', 'joueur sans nom de liste');
  r = await post({ ...C, joueur: 'Capsule', jeu: '', cats: { X: 'x1' }, remplacer: true }); t(r.s === 200 && r.j.moi === 'Chloé' && !r.j.votes.find(v => v.p === 'Chloé').g && r.j.votes.find(v => v.p === 'Chloé').c.X === 'x1', 'joueur : bulletin de catégories seules');
  r = await post({ ...C, joueur: 'Capsule' }); t(r.j.mien.c.X === 'x1' && r.j.mien.g === '', 'joueur : mien rend g et c');
  r = await post({ ...C, joueur: 'Capsule', retirer: true }); t(r.s === 200 && r.j.retire && r.j.moi === 'Chloé', 'joueur : retrait');
  r = await post({ ...C, joueur: 'Capsule' }); t(r.s === 200 && r.j.mien === null, 'joueur : plus de bulletin');
  le('2027-01-04T23:59:30+01:00');
  r = await post({ ...C, prenom: 'Chloé', jeu: 'i1', cats: { I: 'i1' } }); t(r.s === 200, 'dernier jour, 23 h 59');
  r = await post(C); t(!r.j.clos, 'pas clos le 4 janvier');
  le('2027-01-05T00:00:05+01:00');
  r = await post(C); t(r.s === 200 && r.j.clos === true && r.j.votes.length === 3, 'lecture après clôture');
  r = await post({ ...C, prenom: 'Chloé', jeu: 'B', remplacer: true }); t(r.s === 403 && r.j.error === 'close', 'vote clos');
  r = await post({ ...C, prenom: 'Chloé', retirer: true }); t(r.s === 403 && r.j.error === 'close', 'retrait clos');
  r = await post({ ...C, prenom: 'Chloé', retirer: true, admin: 'admin' }); t(r.s === 200 && r.j.retire, 'retrait par administration après clôture');
  t(Object.values(JSON.parse(mag.get('votes.json').d)).every(x => Number.isFinite(x.t)), 'format lisible par le tableau de bord (t)');
  // Évolution depuis la veille : état de minuit gardé à la première modification du jour, lu dans `hier` (avec ou sans code).
  const sauve = mag.get('votes.json'), A = { ...C, admin: 'admin' };
  mag.set('votes.json', { d: '{}', e: '"ev0"' });
  le('2026-12-25T10:00:00+01:00');
  await post({ ...A, prenom: 'Alice', jeu: 'e1', cats: { E: 'e1' } }); await post({ ...A, prenom: 'Bruno', jeu: '', cats: { F: 'f1' } });
  r = await post(C); t(Array.isArray(r.j.hier) && r.j.hier.length === 0, 'évolution : rien la veille du premier bulletin');
  le('2026-12-26T09:00:00+01:00');
  r = await post(C); t(r.j.hier.length === 2 && r.j.votes.every(v => !('av' in v)), "évolution : hier = bulletins de la veille, sans av dans la liste");
  await post({ ...A, prenom: 'Alice', jeu: 'e2', cats: { E: 'e2' }, remplacer: true }); await post({ ...A, prenom: 'Alice', jeu: 'e3', cats: { E: 'e3' }, remplacer: true });
  await post({ ...A, prenom: 'Chloé', jeu: 'x1', cats: { X: 'x1' } });
  const S = JSON.parse(mag.get('votes.json').d);
  t(S.alice.av && S.alice.av.g === 'e1' && S.alice.av.c.E === 'e1' && !S.chloe.av && !S.bruno.av, 'évolution : état de la veille gardé à la première modification du jour seulement');
  r = await post(C); const hj = JSON.stringify(r.j.hier);
  t(r.j.hier.length === 2 && hj.includes('"e1"') && !hj.includes('e3') && !hj.includes('x1'), 'évolution : hier = état de minuit');
  r = await post({ public: true }); t(JSON.stringify(r.j.hier) === hj && !JSON.stringify(r.j).includes('Alice'), 'évolution : hier public et anonyme');
  le('2026-12-27T09:00:00+01:00');
  r = await post(C); t(r.j.hier.length === 3 && JSON.stringify(r.j.hier).includes('e3') && !JSON.stringify(r.j.hier).includes('"e1"'), 'évolution : le lendemain, hier = état de la veille au soir');
  mag.set('votes.json', sauve);
  console.log(n - ko + ' / ' + n + ' contrôles');
  process.exit(ko ? 1 : 0);
})();
// Décompte public, sans code : ni prénom ni bulletin.
module.exports.publicOk = async () => {
  const r = await post({ public: true }), txt = JSON.stringify(r.j), V = JSON.parse((mag.get('votes.json') || { d: '{}' }).d);
  const noms = Object.values(V).map(v => v.p);
  return r.s === 200 && r.j.public === true && r.j.n === noms.length && Array.isArray(r.j.b) && r.j.b.length === noms.length && r.j.b.every(x => Object.keys(x).every(k => k === 'g' || k === 'c')) && !noms.some(p => txt.includes('"' + p + '"')) && !('votes' in r.j) && !('liste' in r.j) && (await post({ public: true, code: 'faux' })).s === 401 && (await post({})).s === 401;
};
