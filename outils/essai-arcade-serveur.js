// Serveur de la salle d'arcade (api/arcade.js) : magasin simulé, codes et noms factices.
// Usage : ADMIN_CODE=… node outils/essai-arcade-serveur.js <dépôt>
const path = require('path');
const repo = process.argv[2] || process.cwd();
process.env.VOTE_CODE = 'poche-1234'; process.env.BLOB_READ_WRITE_TOKEN = 'x';
const store = new Map(); let etagN = 0, course = 0;
const fake = {
  async get(p) { const f = store.get(p); return f ? { statusCode: 200, stream: new Response(f.body).body, headers: new Headers(), blob: { etag: 'W/' + f.etag } } : null; },
  async put(p, body, o) { const g = store.get(p); if (p === 'arcade.json' && course > 0) { course--; throw new Error('précondition (course simulée)'); } if (o.ifMatch ? (!g || g.etag !== o.ifMatch) : (g && !o.allowOverwrite)) throw new Error('précondition'); store.set(p, { body: String(body), etag: 'e' + (++etagN) }); return { etag: 'W/e' + etagN }; },
  async head(p) { const f = store.get(p); if (!f) throw new Error('absent'); return { etag: 'W/' + f.etag }; },
  async del(p) { store.delete(p); },
};
const blobId = require.resolve('@vercel/blob', { paths: [repo] });
require.cache[blobId] = { id: blobId, filename: blobId, loaded: true, exports: fake };
const enigme = require(path.join(repo, 'api/enigme.js')), h = require(path.join(repo, 'api/arcade.js'));
h.toutOuvert = true; // le calendrier des libérations a son banc : essai-arcade-lots.js
let simule = 0; enigme.maintenant = h.maintenant = () => new Date(simule);
const le = iso => { simule = new Date(iso).getTime(); };
const C = 'poche-1234', R = 'sapin-4242', A = process.env.ADMIN_CODE;
const appel = (f, method, body) => new Promise(done => { const res = { status(c) { this.c = c; return this; }, json(o) { done({ s: this.c || 200, j: JSON.parse(JSON.stringify(o)) }); }, setHeader() {} }; f({ method, body }, res); });
const post = b => appel(h, 'POST', b), lire = () => appel(h, 'GET'), conc = b => appel(enigme, 'POST', b);
const fichier = p => (store.get(p) ? JSON.parse(store.get(p).body || 'null') : null);
let ko = 0, n = 0;
const check = (nom, ok, d) => { n++; if (!ok) ko++; console.log((ok ? 'OK   ' : 'ÉCHEC') + ' ' + nom + (ok ? '' : '  -> ' + String(JSON.stringify(d)).slice(0, 500))); };
(async () => {
  check('listes lues dans les fichiers de la salle : 47 bornes, 13 coupes', h.salle.jeux && h.salle.jeux.size === 47 && h.salle.coupes && h.salle.coupes.size === 13, [h.salle.jeux && h.salle.jeux.size, h.salle.coupes && h.salle.coupes.size]);
  le('2026-11-26T10:00:00+01:00');
  await conc({ code: A, participants: ['Alba', 'Bruno', 'Chloé'] });
  await conc({ code: A, restreint: { code: R, noms: ['Tess'], aussi: ['Alba'] } });
  await conc({ code: C, prenom: 'Albator', nom: 'Alba', action: 'profil', avatar: [1, 2, 3] });
  await conc({ code: C, prenom: 'Bruno', nom: 'Bruno', action: 'profil', avatar: [1, 2, 3] });
  await conc({ code: R, prenom: 'Bruno', nom: 'Tess', action: 'profil', avatar: [1, 2, 3] }); // même pseudo dans le groupe restreint
  const concours = () => JSON.stringify([fichier('enigme.json'), fichier('enigme-restreint.json'), fichier('participants.json')]), avant = concours();

  // Avant l'ouverture : rien, pour personne, le 1er janvier compris (l'annonce n'est qu'une affiche).
  const S1 = { code: C, prenom: 'Albator', jeu: 'bowling', score: 2500, niveau: 1, initiales: 'ALB', medaille: 1 };
  for (const d of ['2026-12-26T12:00:00+01:00', '2027-01-01T12:00:00+01:00', '2027-01-05T23:59:30+01:00']) {
    le(d);
    const g = await lire(), p = await post(S1), q = await post({ action: 'partie', code: C, prenom: 'Albator', jeu: 'bowling', score: 2500, niveau: 1, duree: 60, stats: {} }), st = await post({ action: 'stats', code: C, prenom: 'Albator' });
    check(d.slice(0, 10) + ' : lecture, score, partie et statistiques refusés (403 avenir), rien d\'écrit', [g, p, q, st].every(x => x.s === 403 && x.j.error === 'avenir') && !store.has('arcade.json'), [g.s, p.s, q.s, st.s]);
  }
  check('avant l\'ouverture, un mauvais code reste un 401', (await post({ ...S1, code: 'faux' })).s === 401);

  le('2027-01-06T00:00:30+01:00');
  let r = await lire();
  check('6 janvier à minuit, heure de Paris : la salle se lit, vide', r.s === 200 && JSON.stringify([r.j.t, r.j.g, r.j.c, r.j.w.j]) === '[{},[],[],[]]', r);
  r = await post({ ...S1, code: 'faux' }); check('mauvais code : 401', r.s === 401 && r.j.error === 'code', r);
  r = await post({ ...S1, prenom: 'Inconnu' }); check('pseudo sans fiche : 403 joueur', r.s === 403 && r.j.error === 'joueur', r);
  r = await post({ ...S1, code: R, prenom: 'Albator2' }); check('groupe restreint, pseudo sans fiche : 403 joueur', r.s === 403 && r.j.error === 'joueur', r);
  r = await post({ ...S1, jeu: 'belote' }); check('jeu inconnu : 400 jeu', r.s === 400 && r.j.error === 'jeu', r);
  r = await post({ ...S1, jeu: 'coupe-belote' }); check('coupe inconnue : 400 jeu', r.s === 400 && r.j.error === 'jeu', r);
  for (const [nom, o] of [['score non multiple de 10', { score: 2505 }], ['score au-dessus du plafond du niveau 1 (3 000)', { score: 3010 }], ['score négatif', { score: -10 }], ['niveau 0', { niveau: 0 }], ['niveau 31', { niveau: 31 }], ['score en texte', { score: '2500' }]]) { r = await post({ ...S1, ...o }); check(nom + ' : 400 score', r.s === 400 && r.j.error === 'score', r); }
  r = await post({ ...S1, niveau: 2, score: 7500 }); check('niveau 2 : plafond 7 500 (3 000 puis 4 500) accepté', r.s === 200, r);
  r = await post({ ...S1, niveau: 2, score: 7510 }); check('niveau 2 : 7 510 refusé', r.s === 400 && r.j.error === 'score', r);
  for (const i of ['AB', 'ABCD', 'A-B', 'élu', '']) { r = await post({ ...S1, initiales: i }); check('initiales « ' + i + ' » : 400 initiales', r.s === 400 && r.j.error === 'initiales', r); }
  r = await post({ ...S1, initiales: 'CON' }); check('initiales de la liste refusée : 400 initiales', r.s === 400 && r.j.error === 'initiales', r);
  r = await post({ ...S1, initiales: 'alb' }); check('initiales en minuscules : mises en capitales', r.s === 200 && r.j.t.bowling.some(x => x[0] === 'ALB' && x[1] === 2500), r.j.t);
  check('tableau servi : [initiales, score, niveau, médaille], sans clé de joueur, trié', r.j.t.bowling.every(x => x.length === 4) && r.j.t.bowling[0][1] === 7500 && !JSON.stringify(r.j).toLowerCase().includes('albator'), r.j.t);

  // Statistiques d'une partie.
  r = await post({ action: 'partie', code: C, prenom: 'Albator', jeu: 'bowling', score: 2500, niveau: 3, duree: 95, stats: { strikes: 4, spares: 2, pirate: 9, mor: 1, flacons: -3 }, initiales: 'ALB' });
  check('partie : grand chelem rendu (3 points, une borne)', r.s === 200 && JSON.stringify(r.j) === '{"g":[["ALB",3,1]]}', r);
  await post({ action: 'partie', code: C, prenom: 'Albator', jeu: 'bowling', score: 1000, niveau: 1, duree: 40, stats: { strikes: 1 } });
  r = await post({ action: 'stats', code: C, prenom: 'Albator' });
  const b = r.j.s && r.j.s.bowling;
  check('statistiques du joueur : parties, temps, meilleur score et niveau, somme, derniers scores, clés connues seulement', r.s === 200 && b && b.p === 2 && b.t === 135 && b.b === 2500 && b.n === 3 && b.s === 3500 && JSON.stringify(b.d) === '[2500,1000]' && JSON.stringify(b.k) === '{"strikes":[5,4],"spares":[2,2],"mor":[1,1]}', b);
  r = await post({ action: 'stats', code: C, prenom: 'Bruno' }); check('statistiques : jamais celles d\'un autre (vides pour un joueur qui n\'a pas joué)', r.s === 200 && JSON.stringify(r.j) === '{"s":{}}', r);
  for (const [nom, o] of [['durée négative', { duree: -1 }], ['durée absente', { duree: undefined }], ['statistiques en tableau', { stats: [1] }], ['partie de coupe', { jeu: 'coupe-neiges' }]]) { r = await post({ action: 'partie', code: C, prenom: 'Albator', jeu: 'bowling', score: 100, niveau: 1, duree: 10, stats: {}, ...o }); check('partie, ' + nom + ' : 400 partie', r.s === 400 && r.j.error === 'partie', r); }
  r = await post({ action: 'partie', code: C, prenom: 'Bruno', jeu: 'tir', score: 3000, niveau: 12, duree: 30, stats: {} });
  check('joueur sans initiales : absent du grand chelem', r.s === 200 && JSON.stringify(r.j.g) === '[["ALB",3,1]]', r);
  r = await post({ action: 'partie', code: C, prenom: 'Bruno', jeu: 'tir', score: 3000, niveau: 12, duree: 30, stats: {}, initiales: 'BRU' });
  check('grand chelem : dix points au plus par borne, classé', r.s === 200 && JSON.stringify(r.j.g) === '[["BRU",10,1],["ALB",3,1]]', r);

  // Même pseudo dans le groupe restreint : une autre fiche ; la fiche principale qui y compte aussi reste la même.
  r = await post({ action: 'partie', code: R, prenom: 'Bruno', jeu: 'tir', score: 500, niveau: 1, duree: 30, stats: {}, initiales: 'TES' });
  check('groupe restreint : même pseudo, fiche à part', r.s === 200 && r.j.g.length === 3 && Object.keys(fichier('arcade.json').j).sort().join() === 'albator,bruno,r:bruno', [r.j.g, Object.keys(fichier('arcade.json').j)]);
  r = await post({ action: 'stats', code: R, prenom: 'Albator' });
  check('fiche principale qui compte aussi dans le groupe : mêmes statistiques par les deux codes', r.s === 200 && r.j.s.bowling && r.j.s.bowling.p === 2, r);

  // Coupes et championnat.
  r = await post({ code: C, prenom: 'Albator', jeu: 'coupe-neiges', score: 8000, niveau: 1, initiales: 'ALB' });
  check('coupe : entrée au tableau, championnat, hors grand chelem', r.s === 200 && r.j.t['coupe-neiges'].length === 1 && JSON.stringify(r.j.c) === '[["ALB",8000,1]]' && JSON.stringify(r.j.g.find(x => x[0] === 'ALB')) === '["ALB",3,1]', r.j);
  await post({ code: C, prenom: 'Albator', jeu: 'coupe-neiges', score: 6000, niveau: 1, initiales: 'ALB' });
  r = await post({ code: C, prenom: 'Albator', jeu: 'coupe-eaux', score: 52500, niveau: 3, initiales: 'ALB' });
  check('championnat : somme des meilleurs totaux, coupes courues', r.s === 200 && JSON.stringify(r.j.c) === '[["ALB",60500,2]]', r.j.c);
  for (const [niv, sc] of [[1, 9010], [2, 24010], [3, 52510], [4, 100]]) { r = await post({ code: C, prenom: 'Albator', jeu: 'coupe-eaux', score: sc, niveau: niv, initiales: 'ALB' }); check('coupe, circuit ' + niv + ', ' + sc + ' : 400 score', r.s === 400 && r.j.error === 'score', r); }

  // Vingt lignes par jeu, et écritures simultanées.
  for (let i = 0; i < 24; i++) await post({ code: C, prenom: 'Bruno', jeu: 'tennis', score: 100 + 10 * i, niveau: 1, initiales: 'BRU' });
  r = await lire();
  check('vingt lignes au plus par jeu, les meilleures', r.j.t.tennis.length === 20 && r.j.t.tennis[0][1] === 330 && r.j.t.tennis[19][1] === 140, r.j.t.tennis.map(x => x[1]));
  course = 2; r = await post({ code: C, prenom: 'Bruno', jeu: 'tennis', score: 3000, niveau: 1, initiales: 'BRU' });
  check('écriture refusée deux fois par le magasin (course) : reprise, score gardé', r.s === 200 && r.j.t.tennis[0][1] === 3000, r.s);

  // Administration.
  r = await post({ code: C, effacer: { initiales: 'BRU' } }); check('effacement avec le code d\'équipe : rien (traité comme un dépôt incomplet)', r.s !== 200 && fichier('arcade.json').t.tennis.length === 20, r);
  r = await post({ code: A, lire: true }); check('administration : relecture', r.s === 200 && r.j.joueurs === 3 && r.j.lignes > 20, r.j && [r.j.joueurs, r.j.lignes]);
  r = await post({ code: A, effacer: { initiales: 'BRU' } });
  let S = fichier('arcade.json');
  check('administration : initiales effacées des tableaux et du joueur', r.s === 200 && r.j.effaces === 20 && !S.t.tennis.length && S.j.bruno.i === '' && !(await lire()).j.g.some(x => x[0] === 'BRU'), r);
  r = await post({ code: A, refuser: ['TES'] }); S = fichier('arcade.json');
  check('administration : initiales ajoutées à la liste refusée, lignes et joueur nettoyés', r.s === 200 && S.x.join() === 'TES' && S.j['r:bruno'].i === '', r);
  r = await post({ code: R, prenom: 'Bruno', jeu: 'tir', score: 500, niveau: 1, initiales: 'TES' }); check('initiales refusées par l\'administration : 400 initiales', r.s === 400 && r.j.error === 'initiales', r);
  r = await post({ code: A, effacer: { joueur: 'Albator' } }); S = fichier('arcade.json');
  check('administration : un joueur effacé (statistiques et lignes)', r.s === 200 && !S.j.albator && !S.t.bowling.length && !S.t['coupe-neiges'].length, r);
  r = await post({ code: A, effacer: {} }); check('administration, demande vide : 400', r.s === 400, r);

  check('le concours n\'est pas touché : fiches, groupe et liste identiques', concours() === avant);
  check('magasin à part : arcade.json seul écrit', [...store.keys()].sort().join() === 'arcade.json,enigme-restreint.json,enigme.json,participants.json,restreint.json', [...store.keys()]);
  r = await appel(h, 'DELETE'); check('autre méthode : 405', r.s === 405, r);
  console.log(`\n${n - ko} OK, ${ko} échec(s)`);
  process.exit(ko ? 1 : 0);
})();
