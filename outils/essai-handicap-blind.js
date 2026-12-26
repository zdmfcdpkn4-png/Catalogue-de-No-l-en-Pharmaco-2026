// Handicap au blind test pour un joueur, par l'administration (action `handicapBlind` de /api/enigme).
// Magasin simulé, codes et noms factices. Usage : ADMIN_CODE=… node outils/essai-handicap-blind.js <dépôt>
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
(async () => {
  le('2026-11-26T10:00:00+01:00');
  await post({ code: A, participants: ['Alba', 'Bruno'] });
  await post({ code: A, restreint: { code: R, noms: ['Tess'], aussi: ['Alba'] } });
  await post({ code: C, prenom: 'Albator', nom: 'Alba', action: 'profil', avatar: [1, 2, 3] });
  await post({ code: C, prenom: 'Bruno', nom: 'Bruno', action: 'profil', avatar: [1, 2, 3] });
  // Séance du 21 (seance 3, dix airs, 20 points) : les deux joueurs trouvent tout en 2 s (palier 3), d'après les titres du verdict.
  le('2026-12-21T10:00:00+01:00');
  const serie = async (prenom, seance, nb) => {
    for (let i = 0; i < nb; i++) {
      const l = await post({ code: C, prenom, action: 'blind', seance, lancer: true }); simule += 2000;
      // la bonne réponse se lit dans le magasin du banc (jamais servie avant le scellé)
      const f = fichier('enigme.json')[prenom.toLowerCase()], bt = f[seance === 1 ? 'bt' : 'bt' + seance], k = bt.r.length - 1;
      await post({ code: C, prenom, action: 'blind', seance, rep: bt.o[k].indexOf(bt.t[k]) }); simule += 1000;
      if (!l.j.blind) throw new Error('lancement');
    }
  };
  await serie('Albator', 3, 10); await serie('Bruno', 3, 10);
  const etat = async (code, prenom) => (await post({ code, prenom, detail: true })).j;
  const ligne = (e, p) => e.classement.find(x => x.p === p);
  let e = await etat(C, 'Albator');
  check('sans handicap : dix airs au palier 3 valent 20 points pour les deux', ligne(e, 'Albator').pbt === 20 && ligne(e, 'Bruno').pbt === 20, e.classement.map(x => [x.p, x.pbt]));
  let r = await post({ code: C, handicapBlind: { joueur: 'albator', cap: 2 } });
  check('avec le code d\'équipe : rien', !fichier('enigme.json').albator.hb && !(r.j && r.j.handicap), r);
  r = await post({ code: A, handicapBlind: { joueur: 'albator', cap: 3 } });
  check('cap hors valeurs : 400', r.s === 400, r);
  r = await post({ code: A, handicapBlind: { joueur: 'albator', cap: 2, essai: true } });
  check('essai : lecture seule, 20 points sur 20 rendus', r.j.handicap === false && r.j.avant.cap === 0 && JSON.stringify(r.j.avant.seances.find(x => x[0] === 21)) === '[21,20,20]' && !fichier('enigme.json').albator.hb, r);
  r = await post({ code: A, handicapBlind: { joueur: 'Alba', cap: 2 } });
  check('handicap posé par le nom de liste : séance jouée recalculée à 13 sur 13 possibles', r.j.handicap === true && JSON.stringify(r.j.apres.seances.find(x => x[0] === 21)) === '[21,13,13]', r);
  e = await etat(C, 'Albator');
  check('classement : 13 points pour le joueur à handicap, 20 toujours pour l\'autre ; pq suit', ligne(e, 'Albator').pbt === 13 && ligne(e, 'Bruno').pbt === 20 && ligne(e, 'Albator').pq === ligne(e, 'Albator').pqq + ligne(e, 'Albator').pct + 13, e.classement.map(x => [x.p, x.pbt, x.pq]));
  check('détail : possible du joueur servi dans son relevé (m: 13), rien pour l\'autre, plafond de l\'épreuve inchangé (20)', ligne(e, 'Albator').ev.b21.m === 13 && ligne(e, 'Bruno').ev.b21.m === undefined && e.epreuves.find(x => x.id === 'b21').max === 20 && JSON.stringify(ligne(e, 'Albator').ev.b21.v) === '[0,10,0]', [ligne(e, 'Albator').ev.b21, ligne(e, 'Bruno').ev.b21]);
  const g = await etat(R, 'Albator');
  check('groupe restreint : la même fiche y porte le même handicap', ligne(g, 'Albator') && ligne(g, 'Albator').pbt === 13, g.classement && g.classement.map(x => [x.p, x.pbt]));
  r = await post({ code: C, prenom: 'Albator', action: 'blind', seance: 3 });
  check('vue du joueur : cap servi, lignes à 2 points, séance à 13', r.j.blind.cap === 2 && r.j.blind.pts === 13 && r.j.blind.detail.every(x => x.pts === 2), [r.j.blind.cap, r.j.blind.pts]);
  r = await post({ code: C, prenom: 'Bruno', action: 'blind', seance: 3 });
  check('vue de l\'autre joueur : pas de cap, lignes à 3 points', r.j.blind.cap === undefined && r.j.blind.detail.every(x => x.pts === 3), r.j.blind.cap);
  // Séance à venir : le handicap suit le tirage.
  le('2026-12-23T10:00:00+01:00');
  await serie('Albator', 4, 10);
  check('séance tirée après la pose : handicap repris (13 points)', fichier('enigme.json').albator.bt4.h === 2 && ligne(await etat(C, 'Albator'), 'Albator').pbt === 26);
  r = await post({ code: A, handicapBlind: { joueur: 'albator', cap: 0 } });
  check('handicap levé : 20 points par séance de nouveau', r.j.handicap === true && !fichier('enigme.json').albator.hb && !fichier('enigme.json').albator.bt3.h && ligne(await etat(C, 'Albator'), 'Albator').pbt === 40, r);
  console.log(`\n${n - ko} OK, ${ko} échec(s)`);
  process.exit(ko ? 1 : 0);
})();
