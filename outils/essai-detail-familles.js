// Détail par famille du palmarès (lecture `detail: true` de /api/enigme) : épreuves closes ou provisoires, relevé par joueur,
// sous-totaux de la réflexion, moyennes par brigade. Magasin simulé, codes et noms factices.
// Usage : ADMIN_CODE=… node outils/essai-detail-familles.js <dépôt>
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
const C = 'poche-1234', A = process.env.ADMIN_CODE;
const post = body => new Promise(done => { const res = { status(c) { this.c = c; return this; }, json(o) { done({ s: this.c || 200, j: JSON.parse(JSON.stringify(o)) }); }, setHeader() {} }; h({ method: 'POST', body }, res); });
let ko = 0, n = 0;
const check = (nom, ok, d) => { n++; if (!ok) ko++; console.log((ok ? 'OK   ' : 'ÉCHEC') + ' ' + nom + (ok ? '' : '  -> ' + String(JSON.stringify(d)).slice(0, 600))); };
async function jouer(prenom, porte, brut) {
  const o = await post({ code: C, prenom, n: porte, action: 'ouvrir' });
  simule += 10000;
  return post({ code: C, prenom, n: porte, jeton: o.j.jeton, score: 5, brut });
}
(async () => {
  le('2026-11-26T10:00:00+01:00');
  await post({ code: A, participants: ['Alba', 'Bruno', 'Chloe'] });
  for (const [p, nom] of [['Albator', 'Alba'], ['Brubru', 'Bruno'], ['Clo', 'Chloe']]) await post({ code: C, prenom: p, nom, action: 'profil', avatar: [1, 2, 3] });
  le('2026-12-01T10:00:00+01:00');
  await jouer('Albator', 1, 90); await jouer('Albator', 1, 40); await jouer('Brubru', 1, 30);
  for (const p of ['Albator', 'Brubru']) await post({ code: C, prenom: p, action: 'sapin', jours: [1] });
  const sol = h.casse.solutionCasse('ballotin'), ids = Object.keys(sol), faux = Object.assign({}, sol, { [ids[0]]: sol[ids[1]], [ids[1]]: sol[ids[0]] });
  let d = await post({ code: C, prenom: 'Albator', action: 'casse', grille: 'ballotin', pose: sol });
  const d2 = await post({ code: C, prenom: 'Brubru', action: 'casse', grille: 'ballotin', pose: faux });
  const d3 = await post({ code: C, prenom: 'Brubru', action: 'casse', grille: 'guirlande', pose: h.casse.solutionCasse('guirlande') });
  check('préparation : parties et dépôts acceptés', d.s === 200 && d2.s === 200 && d3.s === 200, [d.s, d2.s, d3.s]);

  le('2026-12-05T10:00:00+01:00');
  let r = await post({ code: C, prenom: 'Albator' });
  check('sans le drapeau : ni épreuves ni relevé', r.s === 200 && r.j.epreuves === undefined && r.j.classement.every(x => x.ev === undefined && x.pqq === undefined) && r.j.brigades.every(t => t.fam === undefined), Object.keys(r.j));
  r = await post({ code: C, prenom: 'Albator', detail: true });
  check('le 5, avant toute clôture : aucune épreuve, relevés vides', r.s === 200 && Array.isArray(r.j.epreuves) && r.j.epreuves.length === 0 && r.j.classement.every(x => Object.keys(x.ev).length === 0 && x.pct === 0 && x.pbt === 0), r.j.epreuves);

  le('2026-12-08T10:00:00+01:00');
  r = await post({ code: C, prenom: 'Albator', detail: true });
  const E = r.j.epreuves, par = id => E.find(e => e.id === id), de = p => r.j.classement.find(x => x.p === p);
  check('le 8 : jeu du 1er, casse-tête du 1er et case du 2, dans l\'ordre des jours', E.map(e => e.id).join(' ') === 'p1 c1 p2', E.map(e => e.id));
  check('jeu du 1er : famille adresse, 20 points au plus, provisoire jusqu\'au 4 janvier', par('p1').f === 'j' && par('p1').max === 20 && par('p1').statut === 'provisoire' && par('p1').clos === '2027-01-04' && par('p1').porte === 1 && typeof par('p1').titre === 'string', par('p1'));
  check('casse-tête du 1er : 9 points au plus, provisoire ; case du 2 : close, 20 points', par('c1').f === 'c' && par('c1').max === 9 && par('c1').statut === 'provisoire' && par('p2').f === 'q' && par('p2').statut === 'close' && par('p2').max === 20, [par('c1'), par('p2')]);
  const a = de('Albator'), b = de('Brubru'), c = de('Clo');
  check('Albator au jeu : 1er sur 2, meilleur brut 90, 20 points, 2 tentatives', a.ev.p1.r === 1 && a.ev.p1.sur === 2 && a.ev.p1.b === 90 && a.ev.p1.p === 20 && a.ev.p1.t === 2, a.ev.p1);
  check('Brubru au jeu : 2e sur 2, brut 30, 2 points, 1 tentative', b.ev.p1.r === 2 && b.ev.p1.b === 30 && b.ev.p1.p === 2 && b.ev.p1.t === 1, b.ev.p1);
  check('casse-tête : Albator 5 points (une juste, deux pas déposées), Brubru 2 points (fausse puis juste)', a.ev.c1.p === 5 && a.ev.c1.ok === 1 && a.ev.c1.sur === 3 && JSON.stringify(a.ev.c1.g) === '[1,null,null]' && b.ev.c1.p === 2 && JSON.stringify(b.ev.c1.g) === '[0,1,null]', [a.ev.c1, b.ev.c1]);
  check('sous-totaux : pq = pqq + pct + pbt, pct 5 et 2, pq + pj + pe = pts', [a, b, c].every(x => x.pq === x.pqq + x.pct + x.pbt && x.pq + x.pj + x.pe === x.pts) && a.pct === 5 && b.pct === 2 && a.pj === 20 && b.pj === 2, [a, b, c].map(x => [x.pts, x.pq, x.pqq, x.pct, x.pbt, x.pj]));
  check('Clo n\'a rien joué : relevé vide, zéro partout', Object.keys(c.ev).length === 0 && c.pts === 0 && c.pct === 0, c);
  check('personne n\'a joué la case du 2 : aucune ligne', [a, b, c].every(x => x.ev.p2 === undefined));
  const T = r.j.brigades.filter(t => t.n > 0);
  check('brigades : fam présent, fam.j = mj et fam.q + fam.c + fam.b = mq', T.length > 0 && T.every(t => t.fam && t.fam.j === t.mj && Math.abs(t.fam.q + t.fam.c + t.fam.b - t.mq) < 0.11), T.map(t => [t.mj, t.mq, t.fam]));
  const anon = await post({ code: C, detail: true });
  check('lecture sans joueur : même détail', anon.s === 200 && anon.j.epreuves.length === 3 && anon.j.classement.find(x => x.p === 'Albator').ev.p1.p === 20, anon.j.epreuves);

  le('2026-12-31T10:00:00+01:00');
  r = await post({ code: C, prenom: 'Albator', detail: true });
  const F = r.j.epreuves;
  check('le 31 : jeu et casse-tête du 1er encore provisoires (ouverts jusqu\'au 4 janvier), portes 24 et 25 absentes', F.find(e => e.id === 'p1').statut === 'provisoire' && F.find(e => e.id === 'c1').statut === 'provisoire' && !F.some(e => e.porte === 24 || e.porte === 25) && F.some(e => e.id === 'p12-1' && e.f === 'q') && F.some(e => e.id === 'p12-2' && e.f === 'j'), F.map(e => e.id + ':' + e.statut).join(' '));
  le('2027-01-05T10:00:00+01:00');
  r = await post({ code: C, prenom: 'Albator', detail: true });
  check('le 5 janvier : la finale en deux jeux et la case du 24 paraissent', r.j.epreuves.some(e => e.id === 'p25-1' && e.f === 'j') && r.j.epreuves.some(e => e.id === 'p25-2') && r.j.epreuves.some(e => e.id === 'p24' && e.f === 'q') && r.j.epreuves.every(e => e.statut === 'close'), r.j.epreuves.filter(e => e.jour >= 24));
  console.log((n - ko) + ' OK, ' + ko + ' échec(s)');
  process.exit(ko ? 1 : 0);
})();
