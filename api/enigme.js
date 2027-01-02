// Pharmacogames de Noël (ex-grande énigme) : 25 portes, une par jour du 1er au 25 décembre 2026 (heure de Paris).
// Chaque porte reste ouverte son jour, le lendemain et le surlendemain.
// Trois sortes de portes : une question seule (qcm, dose), une case de cinq questions sur un thème (quiz),
// un jeu d'adresse (jeu), ou plusieurs épreuves dans la même porte (duo : deux jeux d'adresse, la finale, ou une case de cinq questions
// puis un jeu, la porte mixte). Dans une case de cinq questions, elles s'enchaînent, chacune avec son chrono.
// Questions : l'énoncé ne sort du serveur qu'au lancement du chrono, et la réponse doit arriver avant sa fin.
// Une seule tentative. Jeux d'adresse : le navigateur renvoie une note de 0 à 10 et un score brut, deux tentatives,
// la meilleure compte. À la clôture, les points d'un jeu d'adresse viennent du rang : 10 au premier, 1 au dernier.
// La bonne réponse et les points ne sortent du serveur qu'à la clôture de la porte ; le classement suit.
// Tout passe par le code d'équipe (VOTE_CODE). Le code d'administration (ADMIN_CODE) déchiffre la banque
// de questions, ouvre la relecture des 25 portes et permet de retirer un joueur.
const crypto = require('crypto');
const { get, put } = require('@vercel/blob');
const COFFRE = require('./_banque.js');
const { composerIndices } = require('./_indices.js');
const Restreint = require('./_restreint.js');

const FILE = 'enigme.json';
const MAX_JOUEURS = 300;
let DELAI = 5; // jours de classement après le jour de la porte (décision du 25 novembre : J+5 ; les bancs le règlent avec handler.delai)
const DELAI_ENQ = 2; // l'enquête des brigades garde son rythme : une énigme reste ouverte son jour et les deux suivants
const GRACE = 4; // secondes tolérées après la fin du chrono d'une question, pour le trajet réseau
let BAREME = 2; // coefficient des points des portes (décision du 30 novembre : doublés, 20 par porte, 40 pour la finale) ; les bancs écrits pour 10 points le règlent avec handler.bareme
let NB_LIBRES = 3; // essais libres par joueur et par jeu d'adresse (demande du pharmacien, 10 décembre : trois, d'abord deux)
let TENT = 3; // tentatives classées par jeu d'adresse (même demande : trois, d'abord deux) ; l'emporte sur le champ `essais` de la banque ; 0 : la banque décide
const nbT = c => TENT || c.essais;
const JEU_MARGE_DE = { halterophilie: 90 }; // l'haltérophilie arrête son chrono devant la fiche de chacune de ses trois manches (15 s au plus chacune)
const JEU_MIN = 3, JEU_MARGE = 45; // une note de jeu n'est acceptée ni trop tôt ni trop longtemps après le départ
// Score brut le plus haut qu'un jeu puisse rendre : au-delà, la note est refusée.
const PLAFOND = { bowling: 300, tir: 1145, flipper: 20000, tennis: 10099, labyrinthe: 1000, pastilles: 3000, penalty: 1500, etageres: 900, basket: 400, volley: 10099, haies: 4400, twirling: 600, tour: 6500, seringue: 1800, minigolf: 2000, badminton: 3000, halterophilie: 4500, handball: 8000, velo: 6000, biathlon: 4500, natation: 3000 };
const JOUR1 = Date.UTC(2026, 11, 1);
const PRENOM = /^\p{L}+(?:[-']\p{L}+)*$/u;
// Participants : cinq brigades, tirées par le serveur ; un avatar est trois numéros [couleur, coiffe, accessoire],
// chacun sous le nombre de choix de sa liste (les listes sont dessinées dans participants.js : garder les longueurs accordées).
const NB_BRIGADES = 5;
const AVATAR = [41, 20, 38, 8, 38]; // couleur, coiffe, accessoire, fleur du logo, second accessoire (les deux derniers facultatifs : les fiches anciennes ont trois ou quatre numéros)
// Paramètres d'une brigade (nom, emblème, devise, jeu emblème) : chaque membre vote du 26 novembre au 10 décembre,
// puis tout est figé. Les brigades sont tirées sans nom (« Brigade 1 » à « Brigade 5 »). L'emblème est un numéro de la liste
// EMBLEMES de participants.js. Le nom est un texte : l'un des noms proposés par la page, ou celui qu'un membre propose.
// Ni un nom (accents et casse ignorés) ni un emblème ne peuvent être portés par deux brigades (voir attribuer).
// La devise est un numéro de la liste DEVISES de participants.js, ou une phrase proposée par un membre (texte, modérée par effacerDevise) ; le jeu emblème, le nom d'un jeu du catalogue
// (même contrôle que le vote du palmarès : la page ne montre que les noms qu'elle connaît).
// L'identification (fiche, avatar, tirage de la brigade, changement de pseudo) ouvre le 26 novembre, avant le calendrier :
// c'est le jour -4 (le jour 1 est le 1er décembre). Le vote de la devise et du jeu emblème ouvre le même jour.
const FICHE_JOUR = -4;
const FICHE_HEURE = 7; // l'identification ouvre ce jour-là à 7 h, heure de Paris
const HEURE_PARIS = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' });
const ficheFermee = (jour, t) => jour < FICHE_JOUR || (jour === FICHE_JOUR && Number(HEURE_PARIS.format(new Date(t))) < FICHE_HEURE);
const NB_DEVISES = 30;
// Devise libre : une phrase courte proposée par un membre, en plus des devises de la liste.
const DEVISE = /^\p{L}[\p{L}\p{N} .,;:!?'"…()«»-]{4,119}$/u;
const deviseOk = d => (typeof d === 'string' ? DEVISE.test(d) : Number.isInteger(d) && d >= 0 && d < NB_DEVISES);
const NB_EMBLEMES = 30;
const TITRE = /^\p{L}[\p{L}\p{N} .,&%'-]{2,39}$/u;
const titreOk = t => typeof t === 'string' && TITRE.test(t) && !/^brigade \d+$/i.test(t); // « Brigade 3 » reste un nom provisoire
const CHOIX_FIN = 10;
// Liste des participants, fournie par l'administration : un fichier à part du magasin privé, jamais dans le dépôt.
// Elle ne sort du serveur qu'avec le code d'équipe. Sans liste, la saisie libre du prénom reste la règle. Avec une liste,
// elle est fermée : une fiche ne se crée que pour un nom de la liste (403 `liste` sinon), sauf avec le code d'administration
// (joueurs d'essai des contrôles). Les fiches déjà créées restent valables.
const FILE_LISTE = 'participants.json';
// Film de clôture de l'enquête : gardé dans le magasin (jamais dans le dépôt, qui est public), servi après le dénouement.
const FILE_FILM = 'film-cloture.mp4', MAX_FILM = 3 * 1024 * 1024;
const MAX_LISTE = 300;
const NOM_LISTE = /^\p{L}[\p{L} .'-]{1,39}$/u;
const propre = s => String(s).replace(/’/g, "'").replace(/\s+/g, ' ').trim();
const avatarOk = a => Array.isArray(a) && a.length >= 3 && a.length <= AVATAR.length && a.every((v, i) => Number.isInteger(v) && v >= 0 && v < AVATAR[i]);
// Tirage équilibré : la brigade la moins fournie, au hasard entre les ex aequo. Les effectifs ne diffèrent jamais de plus d'un.
function tirer(joueurs) {
  const n = new Array(NB_BRIGADES).fill(0);
  for (const cle of Object.keys(joueurs)) if (Number.isInteger(joueurs[cle].b) && joueurs[cle].b >= 0 && joueurs[cle].b < NB_BRIGADES) n[joueurs[cle].b]++;
  const min = Math.min(...n), L = n.map((x, i) => (x === min ? i : -1)).filter(i => i >= 0);
  return L[crypto.randomInt(L.length)];
}

const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const digest = s => crypto.createHash('sha256').update(s).digest();
const codeOk = (c, attendu) =>
  typeof c === 'string' && c.length <= 64 && Boolean(attendu) &&
  crypto.timingSafeEqual(digest(norm(c.trim())), digest(norm(attendu.trim())));

// Banque déchiffrée une fois par instance, tant que le code d'administration ne change pas.
let cache = { code: null, banque: null };
function banque() {
  const code = process.env.ADMIN_CODE;
  if (!code) return null;
  if (cache.code === code) return cache.banque;
  cache = { code, banque: null };
  try {
    const cle = crypto.scryptSync(norm(code).trim(), Buffer.from(COFFRE.sel, 'base64'), 32);
    const d = crypto.createDecipheriv('aes-256-gcm', cle, Buffer.from(COFFRE.iv, 'base64'));
    d.setAuthTag(Buffer.from(COFFRE.tag, 'base64'));
    cache.banque = JSON.parse(Buffer.concat([d.update(Buffer.from(COFFRE.data, 'base64')), d.final()]).toString('utf8'));
  } catch (e) {
    console.error('enigme : la banque ne se déchiffre pas avec ADMIN_CODE');
  }
  return cache.banque;
}
const ready = () => Boolean(process.env.VOTE_CODE && (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) && banque());

// Calendrier : le jour 1 est le 1er décembre 2026 à Paris, le jour 0 la veille, le jour 32 le 1er janvier.
const PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const rangDe = iso => { const [a, m, j] = iso.split('-').map(Number); return Math.round((Date.UTC(a, m - 1, j) - JOUR1) / 864e5) + 1; };
const dateDe = n => new Date(JOUR1 + (n - 1) * 864e5).toISOString().slice(0, 10);
// Dernier jour d'ouverture d'une porte : J+DELAI, et jamais avant le lundi 7 décembre (demande du pharmacien, 3 décembre :
// portes et casse-tête ouverts jusqu'au lundi 7 au moins ; seule la porte 1 en est allongée). Les bancs écrits pour J+2 l'annulent.
let FIN_MIN = 7;
// Journées du 24 et du 25 (demande du pharmacien, 13 décembre) : leurs portes, leurs blind tests et le casse-tête du 25 restent
// ouverts jusqu'au lundi 4 janvier 2027 au soir (jour 35) ; classement final et remise des prix le 5 janvier. Les bancs réglés
// par handler.delai l'annulent ; handler.finPorte(table) la règle.
let FIN_PORTE = { 24: 35, 25: 35 };
const finDe = n => FIN_PORTE[n] || Math.max(n + DELAI, FIN_MIN);
const etatDe = (n, jour) => (jour < n ? 'avenir' : jour <= finDe(n) ? 'ouverte' : 'close');
// Séances de blind test qui ferment autrement que la porte de leur jour (demande du pharmacien, 16 décembre : la séance du 21
// reste jouable jusqu'au 4 janvier au soir, comme celles du 24 et du 25, sans toucher à la porte 21). `handler.delai` l'annule.
let FIN_SEANCE = { 21: 35, 23: 35 }; // le 23 : quatrième séance (demande du pharmacien, 17 décembre), jouable elle aussi jusqu'au 4 janvier
const finSeance = n => FIN_SEANCE[n] || finDe(n);
const etatSeance = (n, jour) => (jour < n ? 'avenir' : jour <= finSeance(n) ? 'ouverte' : 'close');
// Prolongation (demande du pharmacien, 6 décembre) : après son premier classement à J+DELAI, un jeu d'adresse (finale comprise)
// reste jouable en tentatives classées jusqu'au 30 décembre au soir, comme le dépôt d'un casse-tête ; les points des jeux, donnés
// au rang, sont recalculés à chaque partie tardive : le classement peut bouger jusqu'au bout. Les questions gardent J+DELAI,
// l'enquête J+2. La solution d'un casse-tête ne sort qu'après la fin des dépôts. Les bancs écrits avant l'annulent (handler.delai).
let FIN_JEUX = 35; // d'abord 30 ; porté au 4 janvier au soir, clôture commune (demande du pharmacien, 30 décembre)
const tardif = (n, jour) => Boolean(FIN_JEUX) && etatDe(n, jour) === 'close' && jour <= FIN_JEUX;
const prolongee = (q, jour) => (q.type === 'jeu' || q.type === 'duo') && tardif(q.n, jour);
// Libération retenue (demande du pharmacien, 7 décembre) : le mardi 8 décembre, premiers points, classement et cérémonie ne
// sortent qu'à 6 h, heure de Paris. Les portes ferment à minuit comme prévu (lancements refusés), mais jusqu'à 6 h la page les
// reçoit encore « ouvertes », verrouillées (`verrou: 'retenue'`) sauf un jeu d'adresse prolongé, et le classement reste celui de
// la veille. Rien d'autre n'est retardé : porte et goutte du 8, enquête. Les bancs réglés par handler.delai l'annulent.
let RETENUE = { jour: 8, heure: 6 };
const jourPoints = (jour, t) => (RETENUE && jour === RETENUE.jour && Number(HEURE_PARIS.format(new Date(t))) < RETENUE.heure ? jour - 1 : jour);
const etatJ2 = (n, jour) => (jour < n ? 'avenir' : jour <= n + DELAI_ENQ ? 'ouverte' : 'close'); // calendrier de l'enquête

// Ce que le serveur garde par joueur : { p: nom affiché, t: heure d'inscription, r: { porte: réponses },
//   a: avatar [couleur, coiffe, accessoire], b: brigade de 0 à 4, d, g, n, e: ses voix pour la devise, le jeu emblème,
//   le nom et l'emblème de sa brigade, l: son nom dans la liste des participants (absent en saisie libre) }. `a` et `b` manquent chez un joueur d'avant les brigades :
//   la brigade lui est tirée à sa prochaine ouverture de porte, l'avatar quand il remplit sa fiche.
// Ce que le serveur garde par joueur et par porte.
//   question : { d: départ du chrono, v: réponse, t: heure de la réponse }   (v absent : chrono lancé, pas de réponse)
//   jeu      : { e: [ { d: départ, k: jeton de la tentative, s: note de 0 à 10, b: score brut, t: heure de la note } ] }
// Barème : 10 points pour le bon flacon ; au dosage, 10 points pile sur la cible, 1 point de moins par tranche de 2 d'écart ;
// au jeu d'adresse, le rang à la clôture (voir rangs). Avant la clôture, le joueur ne voit que sa meilleure note.
const meilleure = r => Math.max(0, ...r.e.map(a => (a.s === undefined ? 0 : a.s)));
// Performance classée : le meilleur score brut des tentatives (à défaut, la note).
const perf = r => (r ? Math.max(0, ...r.e.map(a => (a.s === undefined ? 0 : a.b !== undefined ? a.b : a.s))) : 0);
// Rangs d'un jeu d'adresse : seuls ceux qui ont marqué sont classés (N joueurs). Le premier a 10 points, le dernier 1 (multipliés par BAREME : 20 et 2),
// les autres sont répartis régulièrement ; les ex aequo partagent rang et points ; un joueur seul a 10. Sans rien marquer : 0.
// `i` désigne un des jeux d'une porte à plusieurs jeux (duo) : chacun a son propre classement.
function rangs(q, joueurs, i) {
  const de = r => (i === undefined ? r : r && r.g && r.g[i]);
  const L = Object.keys(joueurs).map(cle => [cle, perf(de(joueurs[cle].r[q.n]))]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
  const N = L.length, M = {};
  let rang = 0;
  L.forEach((x, i) => { if (!i || x[1] !== L[i - 1][1]) rang = i + 1; M[x[0]] = { rang, sur: N, pts: BAREME * (N === 1 ? 10 : 1 + Math.round(9 * (N - rang) / (N - 1))) }; });
  return M;
}
// Porte à plusieurs jeux (duo, la finale) : { g: [ { e: [tentatives] }, … ] }, un par jeu, joués dans l'ordre.
// Chaque jeu est classé à part et rapporte ses points au rang ; la porte vaut leur somme (20 points pour deux jeux).
// Porte mixte (demande du pharmacien, 9 décembre) : un élément de `jeux` peut être une case de cinq questions
// { type: 'quiz', titre, sym, ill, questions } ; sa partie est alors { q: [ … ] } comme une porte quiz, ses points vont aux
// points de questions (pq) et ne sortent qu'à la clôture. Un élément sans type est un jeu d'adresse (portes duo d'avant).
// Élément en cours : le premier qui n'est pas fini (jeu : tentatives toutes lancées ; case : cinq questions répondues ou
// chronos écoulés). Vaut le nombre d'éléments quand tout est joué. `fin` : porte passée J+DELAI (prolongation des jeux) ;
// la case ferme alors comme toute case, elle compte pour finie et seul le jeu reste jouable.
const estQuiz = c => Boolean(c) && c.type === 'quiz';
function elemFini(c, g, maintenant, fin) {
  if (estQuiz(c)) return Boolean(fin) || rangQuiz(c, g, maintenant) >= c.questions.length;
  return Boolean(g && g.e && g.e.length >= nbT(c));
}
// Ordre libre (demande du pharmacien, 12 décembre) : le joueur choisit l'épreuve qu'il veut faire (`ch`, gardé par joueur dans
// ce: { porte: rang }, action « epreuve ») ; son choix l'emporte tant que cette épreuve n'est pas finie, sinon la première qui reste.
function rangDuo(q, r, maintenant, fin, ch) {
  const g = (r && r.g) || [];
  if (Number.isInteger(ch) && ch >= 0 && ch < q.jeux.length && !elemFini(q.jeux[ch], g[ch], maintenant, fin)) return ch;
  for (let i = 0; i < q.jeux.length; i++) if (!elemFini(q.jeux[i], g[i], maintenant, fin)) return i;
  return q.jeux.length;
}
// Rangs d'une porte, jeu ou duo : par joueur { pts, rang, sur } ; pour un duo, pts est la somme et `d` le détail par jeu.
// Porte mixte : la case de questions donne ses points propres (`pq` de l'entrée : la part des questions dans pts).
function rangsPorte(q, joueurs) {
  if (q.type === 'jeu') return rangs(q, joueurs);
  if (q.type !== 'duo') return null;
  const D = q.jeux.map((c, i) => (estQuiz(c) ? null : rangs(q, joueurs, i))), M = {};
  D.forEach((m, i) => {
    if (m) { for (const cle of Object.keys(m)) { const x = M[cle] || (M[cle] = { pts: 0, d: [] }); x.pts += m[cle].pts; x.d[i] = m[cle]; } return; }
    for (const cle of Object.keys(joueurs)) {
      const r = joueurs[cle].r[q.n], g = r && r.g && r.g[i];
      if (!g) continue;
      const v = points(q.jeux[i], g), x = M[cle] || (M[cle] = { pts: 0, d: [] });
      x.pts += v; x.pq = (x.pq || 0) + v; x.d[i] = { pts: v };
    }
  });
  return M;
}
// Case de cinq questions : 2 points par question, soit 10 au plus. Bon flacon : 2. Dosage : 2 à 2 près, 1 à 10 près. Le tout multiplié par BAREME (4, 20, 4, 4 et 2).
//   quiz     : { q: [ { d: départ du chrono, v: réponse, t: heure de la réponse }, … ] }   (une entrée par question lancée, dans l'ordre)
const pointsQuestion = (c, a) => {
  if (!a || a.v === undefined) return 0;
  if (c.type === 'qcm') return a.v === c.bonne ? 2 * BAREME : 0;
  const e = Math.abs(a.v - c.bonne);
  return BAREME * (e <= 2 ? 2 : e <= 10 ? 1 : 0);
};
// Rang de la question en cours d'une case : la première qui n'a ni réponse ni chrono écoulé. Vaut le nombre de questions quand tout est joué.
function rangQuiz(q, r, maintenant) {
  const L = (r && r.q) || [];
  for (let i = 0; i < q.questions.length; i++) {
    const a = L[i];
    if (!a || (a.v === undefined && (maintenant - a.d) / 1000 < q.questions[i].duree)) return i;
  }
  return q.questions.length;
}
function points(q, r) {
  if (!r) return 0;
  if (q.type === 'jeu') return meilleure(r);
  if (q.type === 'quiz') return q.questions.reduce((s, c, i) => s + pointsQuestion(c, (r.q || [])[i]), 0);
  if (r.v === undefined) return 0;
  return BAREME * (q.type === 'qcm' ? (r.v === q.bonne ? 10 : 0) : Math.max(0, 10 - Math.ceil(Math.abs(r.v - q.bonne) / 2)));
}

// Étiquette de version du fichier : au-delà d'environ 1 Ko, le magasin sert le fichier compressé et son étiquette devient
// « faible » (W/"…"), que l'écriture conditionnelle refuse. On demande donc le fichier non compressé et on retire ce préfixe.
const LECTURE = { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } };
const etiquette = e => (typeof e === 'string' ? e.replace(/^W\//, '') : e);
async function lire(fichier = FILE) {
  const r = await get(fichier, LECTURE);
  if (!r || r.statusCode !== 200) return { joueurs: {}, etag: null };
  return { joueurs: JSON.parse(await new Response(r.stream).text()), etag: etiquette(r.blob.etag) };
}
// Le fichier de la liste : `noms` (les participants) et `hors` (ceux qui connaissent la solution de l'enquête : ils y jouent,
// mais leurs réponses et leurs tampons ne comptent ni ne se voient dans leur brigade ; champ `hx` de leur fiche).
async function lireFichierListe() {
  const r = await get(FILE_LISTE, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return { noms: [], hors: [] };
  const o = JSON.parse(await new Response(r.stream).text());
  return { noms: Array.isArray(o.noms) ? o.noms : [], hors: Array.isArray(o.hors) ? o.hors : [] };
}
const lireListe = async () => (await lireFichierListe()).noms;
const ecrireListe = (noms, hors) => put(FILE_LISTE, JSON.stringify({ noms, hors }), { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60, allowOverwrite: true });
async function lireFilm() {
  const r = await get(FILE_FILM, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return null;
  const f = Buffer.from(await new Response(r.stream).arrayBuffer());
  return f.length ? f : null;
}
// Le nom de la liste tel qu'il y est écrit, ou rien s'il n'y est pas.
const dansListe = (liste, nom) => (typeof nom === 'string' ? liste.find(x => norm(x) === norm(propre(nom))) : undefined);
// Écriture conditionnelle : refusée si le fichier a changé depuis la lecture (deux réponses simultanées).
function ecrire(joueurs, etag, fichier = FILE) {
  const opts = { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60 };
  return put(fichier, JSON.stringify(joueurs), etag ? { ...opts, ifMatch: etag } : { ...opts, allowOverwrite: false });
}
// Relit, modifie, réécrit ; recommence si une autre écriture est passée entre-temps.
async function modifier(fn) {
  let echec;
  for (let essai = 0; essai < 12; essai++) {
    if (essai) await new Promise(r => setTimeout(r, Math.random() * 60 * essai));
    const { joueurs, etag } = await lire();
    const sortie = fn(joueurs);
    if (sortie.fin) return sortie.fin(joueurs);
    try {
      await ecrire(joueurs, etag);
      return sortie.ok(joueurs);
    } catch (e) {
      echec = e;
    }
  }
  throw echec;
}

// Groupe restreint (voir _restreint.js). Ses joueurs vivent dans leur propre fichier ; les fiches de la liste principale
// nommées dans `aussi` y sont ajoutées telles quelles (même fiche, jouée une fois, classée dans chaque groupe à part).
// Une action ne touche qu'un joueur : elle est réécrite dans le fichier qui le porte, celui du groupe ou le principal.
const estAussi = (G, nom) => Boolean(nom) && G.aussi.some(x => norm(x) === norm(nom));
async function lireGroupe(G) {
  const [R, M] = await Promise.all([lire(Restreint.FILE_JOUEURS), G.aussi.length ? lire() : { joueurs: {}, etag: null }]);
  const L = Object.keys(M.joueurs).filter(c => estAussi(G, M.joueurs[c].l) && !R.joueurs[c]), F = Object.assign({}, R.joueurs);
  for (const c of L) F[c] = M.joueurs[c];
  return { joueurs: F, etag: null, R, M, L };
}
async function modifierGroupe(G, fn) {
  let echec;
  for (let essai = 0; essai < 12; essai++) {
    if (essai) await new Promise(r => setTimeout(r, Math.random() * 60 * essai));
    const { joueurs: F, R, M, L } = await lireGroupe(G), avant = L.map(c => JSON.stringify(M.joueurs[c])), avantR = JSON.stringify(R.joueurs);
    const sortie = fn(F);
    if (sortie.fin) return sortie.fin(F);
    const Jr = {};
    for (const c of Object.keys(F)) if (!L.includes(c)) Jr[c] = F[c];
    try {
      if (JSON.stringify(Jr) !== avantR) await ecrire(Jr, R.etag, Restreint.FILE_JOUEURS);
      if (L.some((c, i) => JSON.stringify(M.joueurs[c]) !== avant[i])) await ecrire(M.joueurs, M.etag);
      return sortie.ok(F);
    } catch (e) {
      echec = e;
    }
  }
  throw echec;
}
// Pseudos du groupe restreint, pour qu'une fiche principale qui y compte aussi ne prenne pas le pseudo d'un de ses membres.
async function pseudosGroupe() {
  const G = await Restreint.lire().catch(() => null);
  return G && G.aussi.length ? { G, cles: new Set(Object.keys((await lire(Restreint.FILE_JOUEURS)).joueurs)) } : null;
}
const PRINCIPAL = { lire: () => lire(), modifier: fn => modifier(fn), lireListe: () => lireListe() };

// Casse-tête sur plan des gouttes du 1er, du 6, du 11 et du 20 décembre (casse-tete.js, décisions du 30 novembre et du 1er décembre) : par séance, une série de trois grilles,
// un seul dépôt scellé par grille. La première vaut 5 points ; la suivante ne se dépose qu'une fois la précédente déposée, juste ou fausse
// (`apres`, 403 « chaine » ; jusqu'au 13 décembre : seulement si elle était juste) et vaut 2 points, soit 9 au plus, au classement individuel. Dépôt ouvert comme la porte du même
// jour (J+DELAI), goutte du jour ouverte d'abord. Par exception à la règle du concours, le verdict juste ou faux sort au
// dépôt (il ouvre la grille suivante) ; la solution et les points ne sortent qu'à la clôture.
// Gardé dans ct: { grille: { p: pose, t: instant } }. Rien de secret : les indices sont publics, la solution est unique.
const CASSE = {
  ballotin: { n: 1, pts: 5 }, guirlande: { n: 1, pts: 2, apres: 'ballotin' }, buche: { n: 1, pts: 2, apres: 'guirlande' },
  tampon: { n: 11, pts: 5 }, clementines: { n: 11, pts: 2, apres: 'tampon' }, calendrier: { n: 11, pts: 2, apres: 'clementines' }, // séance du 11 décembre
  boule: { n: 20, pts: 5 }, cadeau: { n: 20, pts: 2, apres: 'boule' }, epices: { n: 20, pts: 2, apres: 'cadeau' }, // séance du 20 décembre
  bascule: { n: 6, pts: 5 }, musique: { n: 6, pts: 2, apres: 'bascule' }, marionnette: { n: 6, pts: 2, apres: 'musique' }, // séance du 6 décembre (demande du 1er décembre)
  carte: { n: 15, pts: 5 }, lanterne: { n: 15, pts: 2, apres: 'carte' }, boussole: { n: 15, pts: 2, apres: 'lanterne' }, // séance du 15 décembre (demande du 1er décembre)
  lait25: { n: 25, pts: 5 }, biscuits25: { n: 25, pts: 2, apres: 'lait25' }, carotte25: { n: 25, pts: 2, apres: 'biscuits25' }, hotte25: { n: 25, pts: 3, apres: 'carotte25' }, // séance du 25 décembre, quatre grilles, 12 points (demande du 13 décembre)
};
let noyauCasse = null;
const casseTete = () => noyauCasse || (noyauCasse = require('../casse-tete.js'));
const grilleCasse = id => casseTete().GRILLES.find(g => g.id === id);
const solutionsCasse = {};
function solutionCasse(id) {
  if (solutionsCasse[id]) return solutionsCasse[id];
  const CT = casseTete(), g = grilleCasse(id), ids = g.persos.map(p => p.id), pos = {};
  const suite = k => {
    if (k === ids.length) return CT.controler(g, pos).ok;
    for (let r = 0; r < g.n; r++) for (let c = 0; c < g.n; c++) {
      pos[ids[k]] = [r, c];
      const v = CT.controler(g, pos);
      if (!v.conflits.length && !v.interdits.length && !v.faux.length && suite(k + 1)) return true;
    }
    delete pos[ids[k]];
    return false;
  };
  return (solutionsCasse[id] = suite(0) ? JSON.parse(JSON.stringify(pos)) : null);
}
function poseCasse(id, pose) {
  const g = grilleCasse(id), ids = g.persos.map(p => p.id);
  if (!pose || typeof pose !== 'object' || Array.isArray(pose) || Object.keys(pose).length !== ids.length) return null;
  const P = {};
  for (const k of ids) {
    const v = pose[k];
    if (!Array.isArray(v) || v.length !== 2 || !v.every(x => Number.isInteger(x) && x >= 0 && x < g.n)) return null;
    P[k] = [v[0], v[1]];
  }
  return P;
}
// Blind test au xylophone de la goutte du 24 décembre (demandes du pharmacien, 8 et 9 décembre ; page : blind-test-sapin.js).
// La banque porte `blind` : { n: jour de la goutte, nb: airs à reconnaître, pts: points par bonne réponse, duree: secondes de
// réflexion en plus de l'air, airs: [{ t: titre, bpm, n: notes, timbre facultatif, g: 1 pour un air de Noël }], noel facultatif (voir tirerBlind) }. Le serveur tire pour chaque joueur `nb` airs et, pour chacun,
// quatre titres ; l'air ne sort qu'au lancement de son chrono, la réponse est scellée, le verdict tombe aussitôt et les points
// comptent au classement à la clôture (J+5, comme la porte du même jour). Champ `bt` du joueur : { t: airs tirés, o: propositions (rangs d'airs), r: [{ d: départ,
// c: rang choisi ou -1, v: heure du scellé }] }. Points au classement individuel, avec les points de réflexion (pq).
const blindDe = B => (B && B.blind && Array.isArray(B.blind.airs) && B.blind.airs.length >= 4 ? B.blind : null);
// Séances (demande du pharmacien, 13 décembre) : la banque peut porter `seances: [{ n, nb, noel, max }]` (le 24 : dix airs,
// 20 points ; le 25 : vingt airs, 40 points), sinon une seule séance, celle des champs n, nb, noel. La première se range dans
// `bt` du joueur, la suivante dans `bt2` ; elles sont indépendantes et ne partagent aucun air pour un même joueur.
// Paliers de vitesse (même demande) : `paliers: [[5, 3], [10, 2]]` donne 3 points à une bonne réponse scellée dans les 5 s
// après le lancement de l'air, 2 dans les 10 s, 1 ensuite ; `marge` (secondes) est retirée du temps mesuré, pour le réseau.
// Les points de la séance sont la somme des paliers ramenée à son plafond `max` (arrondie). Sans `paliers` : `pts` par air.
const seancesBlind = X => (Array.isArray(X.seances) && X.seances.length ? X.seances : [{ n: X.n, nb: X.nb, noel: X.noel }]).map((s, i) => ({ i, cle: i ? 'bt' + (i + 1) : 'bt', n: s.n, nb: Math.min(s.nb || 10, X.airs.length), noel: s.noel, max: s.max }));
const paliersBlind = X => (Array.isArray(X.paliers) && X.paliers.length ? X.paliers : null);
const hautBlind = X => (paliersBlind(X) ? Math.max(1, ...paliersBlind(X).map(p => p[1])) : X.pts || 2);
const tempsBlind = (X, r) => Math.max(0, (r.v - r.d) / 1000 - (X.marge || 0));
// Handicap (demande du pharmacien, 25 décembre, pour sa propre fiche) : `cap`, le palier le plus haut qu'un joueur peut gagner
// (2 : une bonne réponse dans les 5 s vaut 2 et non 3). Gardé sur la fiche (`hb`) et sur chacune de ses séances (`h`), posé par
// l'administration (action `handicapBlind`) ; le plafond de la séance reste rapporté au palier le plus haut : c'est un handicap.
const palierBlind = (X, r, cap) => { const P = paliersBlind(X); if (!P) return X.pts || 2; const t = tempsBlind(X, r), borne = p => (cap > 0 ? Math.min(p, cap) : p); for (const [seuil, pts] of P) if (t <= seuil) return borne(pts); return 1; };
const possibleBlind = (X, S, cap) => (cap > 0 && paliersBlind(X) ? Math.round(S.nb * Math.min(cap, hautBlind(X)) * maxBlind(X, S) / (S.nb * hautBlind(X))) : maxBlind(X, S));
const justeBlind = (bt, i) => { const r = bt.r[i]; return Boolean(r) && r.c >= 0 && bt.o[i][r.c] === bt.t[i]; };
const brutBlind = (X, bt) => bt.r.reduce((t, r, i) => t + (justeBlind(bt, i) ? palierBlind(X, r, bt.h) : 0), 0);
const maxBlind = (X, S) => S.max || S.nb * hautBlind(X);
const ptsSeanceBlind = (X, S, bt) => Math.round(brutBlind(X, bt) * maxBlind(X, S) / (S.nb * hautBlind(X)));
const compteBlind = (X, S, j, jour) => { const bt = j && j[S.cle]; return bt && (etatSeance(S.n, jour) === 'close' || bt.r.filter(r => r.c !== undefined).length >= S.nb) ? ptsSeanceBlind(X, S, bt) : 0; };
const dureeBlind = (X, a) => Math.ceil((X.duree || 30) + a.n.reduce((t, x) => t + x[1], 0) * 60 / (a.bpm || 100));
const melange = L => { L = L.slice(); for (let i = L.length - 1; i > 0; i--) { const k = crypto.randomInt(i + 1); [L[i], L[k]] = [L[k], L[i]]; } return L; };
// Bilan de conformité (test de la goutte du 18) : quatre questions à trois réponses ; profil = réponse majoritaire, à égalité
// le premier (même règle que la page, index.html, avTs). `bilanDe` : répartition du groupe lu, profil du joueur, et par
// brigade dès trois bilans (pour qu'on ne devine personne) ; `rep` : les réponses scellées du joueur, pour lui seul (le
// sapin les réaffiche sur tous ses appareils). Servi dès le 18, à zéro tant que personne n'a scellé ; rien avant.
const BILAN_JOUR = 18, BILAN_Q = 4, BILAN_MIN = 3;
const profilBilan = R => { if (!Array.isArray(R) || R.length !== BILAN_Q) return -1; const n = [0, 1, 2].map(k => R.filter(x => x === k).length); return n.indexOf(Math.max(...n)); };
const bilanDe = (B, joueurs, j, jour) => {
  if (jour < BILAN_JOUR) return undefined;
  const n = [0, 0, 0], T = {};
  for (const x of Object.values(joueurs)) { const p = profilBilan(x && x.bl); if (p < 0) continue; n[p]++; if (!B.groupe && Number.isInteger(x.b)) (T[x.b] || (T[x.b] = [0, 0, 0]))[p]++; }
  const o = { n }, moi = j ? profilBilan(j.bl) : -1;
  if (moi >= 0) { o.moi = moi; o.rep = j.bl.slice(); }
  if (!B.groupe) o.brigades = Object.keys(T).map(Number).sort((a, b) => a - b).filter(b => T[b][0] + T[b][1] + T[b][2] >= BILAN_MIN).map(b => ({ b, n: T[b] }));
  return o;
};
// Tirage par famille (demande du pharmacien, 11 décembre) : si la banque dit `noel` (nombre d'airs de Noël par série) et marque
// ses airs de Noël (`g: 1`), chaque joueur reçoit ce nombre d'airs de Noël et le reste hors Noël, dans un ordre mêlé ; les trois
// autres titres proposés viennent de la même famille que l'air (sinon la famille désignerait la réponse), complétés par
// l'autre famille si elle est trop petite. Sans `noel`, tirage parmi tous les airs, comme avant.
// `pris` : airs déjà servis au joueur dans une autre séance, écartés du tirage tant qu'il en reste assez (les titres proposés à côté peuvent en venir).
// Pas deux fois le même titre pour un même joueur (demande du pharmacien, 16 décembre). `pris` : les airs à deviner de ses autres
// séances, jamais retirés ni proposés de nouveau ; `vus` : les titres déjà proposés à côté, tirés comme airs en dernier recours
// seulement. Les trois autres titres d'un air sortent d'une file mêlée de sa famille, sans les airs à deviner du joueur (cette
// séance et les autres) : un titre ne revient parmi les propositions qu'une fois la file épuisée. `reserve` : par famille, le
// nombre d'airs que ses séances pas encore tirées demanderont ({ 1: Noël, 0: autres }) ; autant de titres neufs restent hors des files.
const tirerBlind = (X, S, pris, vus, reserve) => {
  S = S || seancesBlind(X)[0];
  const tous = X.airs.map((_, i) => i), nb = S.nb, fam = i => (X.airs[i].g ? 1 : 0), hors = new Set(X.airs.length - (pris || []).length >= nb ? pris || [] : []), libres = tous.filter(i => !hors.has(i));
  const V = new Set(vus || []), neufs = L => melange(L.filter(i => !V.has(i))).concat(melange(L.filter(i => V.has(i))));
  const N = tous.filter(i => fam(i)), A = tous.filter(i => !fam(i)), NL = libres.filter(i => fam(i)), AL = libres.filter(i => !fam(i)), parFam = Number.isInteger(S.noel) && S.noel >= 0;
  const kN = parFam ? Math.max(Math.min(S.noel, NL.length, nb), nb - AL.length) : 0;
  const t = parFam ? melange(neufs(NL).slice(0, kN).concat(neufs(AL).slice(0, nb - kN))) : neufs(libres).slice(0, nb);
  const joues = new Set(t.concat(pris || [])), files = {};
  const autres = i => {
    const cle = parFam ? fam(i) : 2, tout = (parFam ? (fam(i) ? N : A) : tous).filter(k => !joues.has(k)), m = [];
    // Réserve : assez de titres jamais montrés restent de côté pour les airs des séances que le joueur n'a pas encore tirées.
    const deja = tout.filter(k => V.has(k)), frais = tout.filter(k => !V.has(k)), garde0 = Math.max(0, frais.length - ((reserve && reserve[parFam ? fam(i) : 0]) || 0));
    const F0 = files[cle] || (files[cle] = { q: [], base: deja.concat(melange(frais).slice(0, Math.max(garde0, 3 - deja.length))) }), base = F0.base;
    for (let garde = 0; m.length < 3 && base.length && garde < 4 * base.length + 6; garde++) { if (!F0.q.length) F0.q = melange(base); const k = F0.q.shift(); if (!m.includes(k)) m.push(k); }
    return m.length < 3 ? m.concat(melange(tous.filter(k => k !== i && !m.includes(k) && !joues.has(k))).slice(0, 3 - m.length)) : m;
  };
  return { t, o: t.map(i => melange([i].concat(autres(i)))), r: [] };
};
// Une question dont le chrono est passé sans réponse est scellée vide.
const echoirBlind = (X, bt, maintenant) => { const c = bt.r[bt.r.length - 1]; if (c && c.c === undefined && (maintenant - c.d) / 1000 > dureeBlind(X, X.airs[bt.t[bt.r.length - 1]]) + GRACE) { c.c = -1; c.v = maintenant; } };
const justesBlind = bt => bt.r.filter((r, i) => r.c >= 0 && bt.o[i][r.c] === bt.t[i]).length;
// Points au classement (décisions du pharmacien, 9 décembre) : dès que la série du joueur est finie (ses airs tous scellés), par
// exception à la règle des points à la clôture ; une série inachevée compte ses airs joués à la clôture.
// Jours des séances de blind test encore ouvertes que le joueur n'a pas finies (jamais lancées comprises) : repères du sapin.
const blindAFaire = (B, j, jour) => { const X = blindDe(B); return X ? seancesBlind(X).filter(S => etatSeance(S.n, jour) === 'ouverte' && !(j[S.cle] && j[S.cle].r.filter(x => x.c !== undefined).length >= S.nb)).map(S => S.n).sort((a, b) => a - b) : []; };
const pointsBlind = (B, j, jour) => { const X = blindDe(B); return X ? seancesBlind(X).reduce((t, S) => t + compteBlind(X, S, j, jour), 0) : 0; };
function vueBlind(B, j, jour, maintenant, S) {
  const X = blindDe(B);
  S = S || seancesBlind(X)[0];
  const e = etatSeance(S.n, jour), nb = S.nb, P = paliersBlind(X), o = { etat: e, jour: S.n, seance: S.i + 1, ferme: dateDe(finSeance(S.n)), nb, i: 0, fini: false, max: maxBlind(X, S), paliers: P ? P.concat([[null, 1]]) : undefined };
  const bt = j && j[S.cle] ? JSON.parse(JSON.stringify(j[S.cle])) : null;
  if (j && j.hb > 0) o.cap = j.hb;
  if (!bt) return o;
  if (bt.h > 0) o.cap = bt.h;
  echoirBlind(X, bt, maintenant);
  o.i = bt.r.filter(r => r.c !== undefined).length; o.fini = o.i >= nb;
  const k = bt.r.length - 1, c = bt.r[k];
  if (e === 'ouverte' && c && c.c === undefined) { const a = X.airs[bt.t[k]], d = dureeBlind(X, a); o.q = { k: k + 1, notes: a.n, tempo: a.bpm || 100, timbre: a.timbre || undefined, options: bt.o[k].map(i => X.airs[i].t), duree: d, reste: Math.max(0, Math.round((d - (maintenant - c.d) / 1000) * 10) / 10) }; }
  // Verdict immédiat (décision du pharmacien, 9 décembre) : chaque air scellé rend aussitôt son titre et la justesse de la réponse ;
  // les points rejoignent le classement à la fin de la série (pointsBlind).
  // `pts` d'une ligne : le palier gagné (ou les points par air sans paliers) ; `t` : temps de réponse retenu, en secondes ;
  // `brut` : somme des paliers ; `pts` de la séance : ramenés à son plafond.
  const faits = bt.r.map((r, i) => [r, i]).filter(x => x[0].c !== undefined);
  o.bonnes = justesBlind(bt); o.brut = brutBlind(X, bt); o.pts = ptsSeanceBlind(X, S, bt);
  o.detail = faits.map(([r, i]) => { const juste = justeBlind(bt, i); return { titre: X.airs[bt.t[i]].t, choix: r.c >= 0 ? X.airs[bt.o[i][r.c]].t : null, juste, pts: juste ? palierBlind(X, r, bt.h) : 0, t: P && r.c >= 0 ? Math.round(tempsBlind(X, r) * 10) / 10 : undefined }; });
  return o;
}
const justeCasse = (id, j) => Boolean(j && j.ct && j.ct[id] && casseTete().controler(grilleCasse(id), j.ct[id].p).ok);
// Séances de casse-tête que le joueur peut encore avancer (demande du pharmacien, 12 décembre, pour la banderole de rappel) :
// dépôt ouvert, une grille pas encore déposée dont la précédente est déposée (ou la première). Rend les jours, sans rien de secret.
const casseAFaire = (j, jour) => [...new Set(Object.keys(CASSE).filter(id => { const c = CASSE[id]; return (etatDe(c.n, jour) === 'ouverte' || tardif(c.n, jour)) && !(j && j.ct && j.ct[id]) && (!c.apres || Boolean(j && j.ct && j.ct[c.apres])); }).map(id => CASSE[id].n))].sort((a, b) => a - b);
const pointsCasse = (j, jour) => Object.keys(CASSE).reduce((t, id) => t + (etatDe(CASSE[id].n, jour) === 'close' && justeCasse(id, j) ? CASSE[id].pts : 0), 0);
function vueCasse(id, j, jour) {
  // Dépôt ouvert jusqu'à la fin de la prolongation ; la solution ne sort qu'ensuite (un retardataire ne peut pas la recopier).
  const e = tardif(CASSE[id].n, jour) ? 'ouverte' : etatDe(CASSE[id].n, jour), sol = e === 'close' ? solutionCasse(id) : null;
  const pose = j && j.ct && j.ct[id] ? j.ct[id].p : null, juste = justeCasse(id, j);
  const verdict = sol ? { juste, coupable: casseTete().coupable(grilleCasse(id), sol), solution: sol } : !pose ? null : juste ? { juste, coupable: casseTete().coupable(grilleCasse(id), pose) } : { juste };
  return { etat: e, points: CASSE[id].pts, pose, verdict };
}

// Points d'enquête d'un joueur (décision du 30 novembre) : ceux de sa brigade, s'il a déposé au moins une réponse à
// l'enquête. Membre « hors enquête » : ses réponses ne comptent pas, mais il reçoit les points de sa brigade sans condition
// (demande du pharmacien, 16 décembre ; d'abord rien). Groupe restreint : ses propres points.
const aEnquete = (E, j) => Boolean(j && (j.hx || (j.x && E.enigmes.some(c => j.x[c.k]))));
const enqJoueur = (B, joueurs, j, jour, P) => (!B.enquete || !aEnquete(B.enquete, j) ? 0 : (P || pointsEnq(B.enquete, voix(B.enquete, joueurs), jour))[equipes(B.enquete, joueurs).de(j)] || 0);

function classement(B, joueurs, jour) {
  const PE = B.enquete ? pointsEnq(B.enquete, voix(B.enquete, joueurs), jour) : null;
  const closes = B.portes.filter(q => etatDe(q.n, jour) === 'close').map(q => [q, rangsPorte(q, joueurs)]);
  const L = Object.keys(joueurs).map(cle => {
    const j = joueurs[cle];
    // pq : points des cases de questions ; pj : points des jeux d'adresse (finale comprise) ; pq + pj = pts.
    let pts = 0, pj = 0;
    for (const [q, M] of closes) { const v = M ? (M[cle] ? M[cle].pts : 0) : points(q, j.r[q.n]); pts += v; if (M) pj += v - ((M[cle] && M[cle].pq) || 0); } // porte mixte : sa case va aux questions
    pts += pointsCasse(j, jour); // casse-tête du sapin : compté avec les points de réflexion (pq)
    pts += pointsBlind(B, j, jour); // blind test de la goutte du 24, de même
    // cl : nombre de portes closes que le joueur a jouées (une porte lancée compte), pour la moyenne de sa brigade.
    // pe : points d'enquête de sa brigade, s'il y a participé ; pq + pj + pe = pts.
    const pe = PE ? enqJoueur(B, joueurs, j, jour, PE) : 0;
    return { p: j.p, pts: pts + pe, pq: pts - pj, pj, pe, rep: Object.keys(j.r).length, cl: closes.filter(([q]) => j.r[q.n]).length, a: j.a, b: B.groupe ? undefined : j.b }; // groupe restreint : pas de brigade
  }).sort((a, b) => b.pts - a.pts || a.p.localeCompare(b.p, 'fr'));
  let rang = 0;
  L.forEach((x, i) => { if (!i || x.pts !== L[i - 1].pts) rang = i + 1; x.rang = rang; });
  return L;
}

// Le classement du jour, avec pour chacun son rang d'avant la dernière clôture (`av`) quand une porte vient de clore :
// la page en tire les flèches de progression. Rien ne fuit : le classement de la veille ne compte que des portes déjà closes.
function classementSuivi(B, joueurs, jour) {
  const L = classement(B, joueurs, jour);
  // Avec le relevé de minuit (rangsVeille) : chaque jour, l'évolution depuis la veille au soir, recalculée à chaque lecture.
  // Le rang de minuit suit la fiche du joueur, pas son pseudo (demande du pharmacien, 22 décembre : un joueur renommé dans la
  // journée paraissait « nouveau ») : relevé par fiche (ji, jsi), et à défaut par pseudo (relevé d'avant le 22 décembre).
  if (B.veille) {
    const V = B.veille, I = idsFiches(joueurs);
    L.forEach(x => {
      const i = I[x.p], av = V.ji && V.ji[i] !== undefined ? V.ji[i] : V.j[x.p], avs = (V.jsi && V.jsi[i]) || (V.js && V.js[x.p]);
      if (av !== undefined) x.av = av;
      if (avs) x.avs = avs;
    });
    return L;
  }
  const n = j => B.portes.filter(q => etatDe(q.n, j) === 'close').length;
  if (n(jour - 1) && n(jour) > n(jour - 1)) {
    const hier = new Map(classement(B, joueurs, jour - 1).map(x => [x.p, x.rang]));
    L.forEach(x => { x.av = hier.get(x.p); });
  }
  return L;
}

// Les brigades du jour, avec pour chacune son rang d'avant la dernière clôture (`av`), aux mêmes conditions que les joueurs
// (classementSuivi : seulement le jour où une porte vient de clore, s'il y en avait déjà une la veille) ; demande du 1er décembre.
function brigadesSuivies(B, L, joueurs, mienne, jour) {
  const E = B.enquete, T = brigades(L, joueurs, mienne, E && pointsEnq(E, voix(E, joueurs), jour));
  if (B.veille) { T.forEach(t => { if (B.veille.b[t.b] !== undefined) t.av = B.veille.b[t.b]; if (B.veille.bs && B.veille.bs[t.b]) t.avs = B.veille.bs[t.b]; }); return T; }
  if (L.some(x => x.av !== undefined)) {
    const hier = new Map(brigades(classement(B, joueurs, jour - 1), joueurs, undefined, E && pointsEnq(E, voix(E, joueurs), jour - 1)).map(t => [t.b, t.rang]));
    T.forEach(t => { t.av = hier.get(t.b); });
  }
  return T;
}

// Rangs de la veille au soir (demande du pharmacien, 15 décembre : l'évolution se mesure depuis minuit et suit le classement en
// temps réel, chaque jour). À la première requête du jour (heure de Paris), avant toute écriture de cette requête, le serveur
// relève le classement de la veille (règles de la veille, données de minuit) et le garde dans le magasin, un fichier par groupe ;
// les requêtes suivantes le relisent (une fois par instance et par jour). Rien avant la première clôture.
const FILE_VEILLE = 'classement-veille.json', FILE_VEILLE_G = 'classement-veille-restreint.json', veilles = {};
// Rangs par épreuve (questions, jeux d'adresse, enquête ; demande du pharmacien, 16 décembre) : rangés comme la page les range
// (valeur décroissante, ex aequo au même rang), sur pq, pj, pe des joueurs et mq, mj, enq des brigades.
const rangsDe = (A, val) => { const S = A.map((x, i) => [i, val(x) || 0]).sort((u, w) => w[1] - u[1]), R = []; let r = 0; S.forEach(([i, v], k) => { if (!k || v !== S[k - 1][1]) r = k + 1; R[i] = r; }); return R; };
const rangsSections = (A, cles, id) => { const R = cles.map(c => rangsDe(A, x => x[c])); return Object.fromEntries(A.map((x, i) => [id(x), R.map(r => r[i])])); };
// Identifiant stable d'une fiche pour le relevé : son nom de liste (il ne change pas quand le joueur change de pseudo), à
// défaut son pseudo (joueur d'essai hors liste). Rangé par pseudo du moment, comme le classement. Jamais envoyé à la page.
const idFiche = j => (j && j.l ? "l:" + norm(j.l) : "p:" + norm((j && j.p) || ""));
const idsFiches = joueurs => Object.fromEntries(Object.values(joueurs || {}).filter(j => j && j.p).map(j => [j.p, idFiche(j)]));
function releve(B, joueurs, jour) {
  const L = classement(B, joueurs, jour), E = B.enquete, T = B.groupe ? [] : brigades(L, joueurs, undefined, E && pointsEnq(E, voix(E, joueurs), jour));
  const I = idsFiches(joueurs), js = rangsSections(L, ["pq", "pj", "pe"], x => x.p);
  return { j: Object.fromEntries(L.map(x => [x.p, x.rang])), b: Object.fromEntries(T.map(t => [t.b, t.rang])), js, bs: rangsSections(T, ["mq", "mj", "enq"], t => t.b),
    ji: Object.fromEntries(L.map(x => [I[x.p], x.rang])), jsi: Object.fromEntries(L.map(x => [I[x.p], js[x.p]])) };
}
// Relevé du jour gardé sans les rangs par fiche (format d'avant le 22 décembre) : ils sont repris des rangs par pseudo de
// minuit pour chaque fiche qui porte encore ce pseudo ; une fiche renommée depuis minuit (son ancien pseudo reste alors sans
// fiche dans le relevé) reçoit le rang recalculé sur les données du moment, aux règles de la veille.
function completerFiches(o, R, joueurs) {
  const I = idsFiches(joueurs), connus = new Set(Object.keys(I)), orphelin = Object.keys(o.j || {}).some(p => !connus.has(p)), ji = {}, jsi = {};
  for (const [p, i] of Object.entries(I)) {
    if (o.j && o.j[p] !== undefined) { ji[i] = o.j[p]; if (o.js && o.js[p]) jsi[i] = o.js[p]; }
    else if (orphelin && R.ji[i] !== undefined) { ji[i] = R.ji[i]; if (R.jsi[i]) jsi[i] = R.jsi[i]; }
  }
  return { ji, jsi };
}
async function rangsVeille(B, G, jour, lireJ) {
  const fichier = G ? FILE_VEILLE_G : FILE_VEILLE, k = fichier + ":" + jour;
  if (veilles[k] !== undefined) return veilles[k];
  if (!B.portes.some(q => etatDe(q.n, jour - 1) === "close")) return (veilles[k] = null);
  const relire = async () => { try { const r = await get(fichier, LECTURE); if (r && r.statusCode === 200) { const o = JSON.parse(await new Response(r.stream).text()); return { o: o && o.jour === jour ? o : null, etag: etiquette(r.blob.etag) }; } } catch (e) { /* illisible : refait */ } return { o: null, etag: null }; };
  const lu = await relire();
  if (lu.o && lu.o.js && lu.o.ji) return (veilles[k] = lu.o);
  // Relevé du jour sans les rangs par épreuve (format du 15 décembre) : ils sont ajoutés d'après les données du moment ;
  // sans les rangs par fiche (format d'avant le 22 décembre) : voir completerFiches.
  const { joueurs } = await lireJ(), R = releve(B, joueurs, jour - 1), o = lu.o && (lu.o.js ? lu.o : { ...lu.o, js: R.js, bs: R.bs });
  const v = o ? { ...o, ...completerFiches(o, R, joueurs) } : { jour, ...R };
  const opts = { access: "private", contentType: "application/json", cacheControlMaxAge: 60 };
  try { await put(fichier, JSON.stringify(v), lu.etag ? { ...opts, ifMatch: lu.etag } : { ...opts, allowOverwrite: false }); }
  catch (e) { const re = await relire(); if (re.o && re.o.js && re.o.ji) return (veilles[k] = re.o); } // une autre instance l'a relevé : le sien fait foi
  return (veilles[k] = v);
}

// Classement des brigades, tiré du classement individuel (donc des seules portes closes) : la moyenne par membre actif,
// pour qu'une brigade plus nombreuse ne soit pas avantagée. Est actif (`actifs`) le membre qui a joué au moins une porte
// close : un inscrit qui ne joue pas ne pèse pas sur sa brigade. `n` reste l'effectif. Les ex aequo partagent le rang.
// Devise et jeu emblème : l'option la plus soutenue par les membres ; à égalité, la première de la liste (devise)
// ou de l'alphabet (jeux). `voix` donne le détail des voix à la brigade `mienne` seulement.
// Nom et emblème (`titre`, `embleme`) : attribués sans doublon entre brigades, voir attribuer. Sans attribution,
// la brigade garde son nom provisoire « Brigade N » : c'est la page qui l'écrit.
// Attribution sans doublon : chaque option va à la brigade qui la soutient le plus. On range toutes les paires
// (brigade, option) par voix décroissantes ; à égalité, la brigade qui compte le plus de votants passe d'abord,
// puis la brigade de plus petit numéro, puis l'option la plus haute dans la liste (ou dans l'alphabet, pour un nom). Chaque paire est servie si la brigade
// n'a encore rien et si l'option est libre : une brigade devancée retombe donc sur son choix suivant.
function attribuer(V, k) {
  const P = [];
  V.forEach((v, b) => { const tot = Object.values(v[k]).reduce((s, x) => s + x, 0); for (const o of Object.keys(v[k])) P.push({ b, o, c: v[k][o], tot }); });
  const ordre = (x, y) => (isNaN(x) || isNaN(y) ? (x < y ? -1 : x > y ? 1 : 0) : x - y);
  P.sort((x, y) => y.c - x.c || y.tot - x.tot || x.b - y.b || ordre(x.o, y.o));
  const R = {}, pris = new Set();
  for (const x of P) if (R[x.b] === undefined && !pris.has(x.o)) { R[x.b] = x.o; pris.add(x.o); }
  return R;
}
// Enquête (facultative : `enquete` dans la banque). Une énigme par jour, jouée par brigade : chaque membre dépose une seule
// réponse, définitive, sans savoir si elle est juste. Une énigme reste ouverte son jour et les deux suivants, comme une porte.
// À sa clôture, la réponse retenue est la réponse majoritaire de la brigade : juste, le point est acquis ; fausse, à égalité
// en tête ou absente, pas de point. Dans tous les cas la révélation sort à la clôture, jamais avant.
// Banque : { titre, denouement, fiches: [ { id, cat, nom } ], enigmes: [ { k, n: jour de décembre, titre, enonce,
//   saisie: 'choix' | 'texte', options (choix), bonne: indice (choix), reponses: [textes acceptés] (texte), revelation,
//   elimine, source, pts } ] }.
// Amorce (facultative) : amorces: [ { n: jour, titre, texte, fiche: vrai si elle dévoile la fiche de suivi } ]. Chacune sort
// pour le joueur qui a joué la porte de ce jour (une porte lancée compte), et pour tous quand cette porte est close ;
// celle marquée `fiche` sort aussi pour le joueur qui a ouvert la goutte du même jour dans le sapin.
// Avec une amorce, rien d'identifiable ne sort avant l'étape qui le dévoile : pas de champ `enquete` sans étape acquise,
// le titre à partir de la deuxième étape, les fiches et les énigmes à partir de l'étape marquée `fiche`.
// Ce que le serveur garde par joueur : x: { k: { v: sa réponse, t: heure } }.
// Les points vont à la brigade, jamais au classement individuel.
const normRep = s => norm(s).replace(/[^a-z0-9]/g, '');
// Saisie `trio` (hypothèse finale) : la réponse est la liste des identifiants de fiche, un par catégorie, dans l'ordre des
// catégories ; la bonne est `trio`.
// Réponse libre (demande du pharmacien, 9 décembre) : juste aussi quand elle contient tous les mots du champ `contient` de l'énigme, quelle que soit la tournure.
const contientEnq = (c, v) => Array.isArray(c.contient) && c.contient.length > 0 && c.contient.every(m => normRep(m) && normRep(v).includes(normRep(m)));
const justeEnq = (c, v) => (c.saisie === 'choix' ? v === c.bonne : c.saisie === 'trio' ? Array.isArray(v) && v.length === c.trio.length && c.trio.every((x, i) => x === v[i]) : (c.reponses.some(x => normRep(x) === normRep(v)) || contientEnq(c, v)));
// Par brigade et par énigme, les voix : { k: { n: réponses déposées, v: { réponse: voix } } }. Un texte est compté sans casse,
// accents, espaces ni ponctuation ; toutes les écritures acceptées de la bonne réponse comptent ensemble (clé « = »).
// Les équipes de l'enquête : les cinq brigades, ou, dans le groupe restreint (`solo` : enquête individuelle, décision du
// 30 novembre), chaque joueur pour lui. `de(j)` rend le rang de l'équipe d'un joueur, `n` leur nombre.
// Variantes individuelles des textes (champ `solo` d'une amorce ou d'une énigme de la banque, qui remplace ses champs pour
// le groupe restreint) : appliquées en solo, retirées sinon. Rien de ces textes n'est écrit ici.
const variante = (E, solo) => { const v = x => { if (!x || x.solo === undefined) return x; const { solo: s, ...r } = x; return solo ? Object.assign(r, s) : r; }; return Object.assign({}, E, { amorces: E.amorces && E.amorces.map(v), enigmes: E.enigmes.map(v) }, solo ? { solo: true } : {}); };
function equipes(E, joueurs) {
  if (!E.solo) return { n: NB_BRIGADES, de: j => j.b };
  const M = new Map(Object.values(joueurs).map((j, i) => [j, i]));
  return { n: M.size, de: j => M.get(j) };
}
function voix(E, joueurs) {
  const Q = equipes(E, joueurs), S = Array.from({ length: Q.n }, () => ({})), C = {};
  for (const c of E.enigmes) C[c.k] = c;
  for (const cle of Object.keys(joueurs)) {
    const j = joueurs[cle], s = S[Q.de(j)];
    if (!s || !j.x || j.hx) continue; // hors enquête : sa réponse reste la sienne, la brigade ne la compte pas
    for (const k of Object.keys(j.x)) {
      if (!C[k]) continue;
      const v = C[k].saisie === 'choix' ? String(j.x[k].v) : justeEnq(C[k], j.x[k].v) ? '=' : C[k].saisie === 'trio' ? [].concat(j.x[k].v).join('|') : normRep(j.x[k].v), u = s[k] || (s[k] = { n: 0, v: {}, t: {} });
      u.n++; u.v[v] = (u.v[v] || 0) + 1; u.t[v] = Math.min(u.t[v] || Infinity, Number(j.x[k].t) || 0);
    }
  }
  return S;
}
// La réponse majoritaire d'une brigade est-elle la bonne ? Aucune réponse : non. Égalité en tête : la réponse déposée
// la première parmi les ex aequo l'emporte.
function acquise(c, u) {
  if (!u) return false;
  const L = Object.entries(u.v).sort((a, b) => b[1] - a[1] || u.t[a[0]] - u.t[b[0]]);
  return c.saisie === 'choix' ? Number(L[0][0]) === c.bonne : L[0][0] === '=';
}
// Quête secondaire (`quete: true`) : une énigme de longue durée, ouverte du jour `n` au jour `fin` compris, sans retard de
// révélation. Avec `prime`, la brigade dont la bonne réponse retenue a été déposée la première (ex aequo : toutes) reçoit
// ces points en plus de `pts`.
const etatEnq = (c, jour) => (Number.isInteger(c.fin) ? (jour < c.n ? 'avenir' : jour > c.fin ? 'close' : 'ouverte') : etatJ2(c.n, jour));
const finEnq = c => (Number.isInteger(c.fin) ? c.fin : c.n + DELAI_ENQ);
// Dernier jour de dépôt des énigmes du dernier jour (l'accusation) : le dénouement et le film de clôture sortent le lendemain.
// Leur champ `fin` le repousse (demande du pharmacien, 13 décembre : accusation déposable jusqu'au 30, dénouement le 31).
const finDenouement = E => { const d = Math.max(...E.enigmes.map(c => c.n)); return Math.max(...E.enigmes.filter(c => c.n === d).map(finEnq)); };
// Les brigades qui touchent la prime d'une énigme close : celles qui l'ont acquise le plus tôt.
function primees(c, S, jour) {
  if (!c.prime || etatEnq(c, jour) !== 'close') return [];
  const cle = c.saisie === 'choix' ? String(c.bonne) : '=';
  const T = S.map(s => (acquise(c, s[c.k]) ? s[c.k].t[cle] : Infinity)), min = Math.min(...T);
  return min === Infinity ? [] : T.map((t, b) => (t === min ? b : -1)).filter(b => b >= 0);
}
// Points d'enquête de chaque brigade : les énigmes closes dont la réponse majoritaire est juste, plus les primes.
const pointsEnq = (E, S, jour) => S.map((s, b) => E.enigmes.reduce((t, c) => t + (etatEnq(c, jour) === 'close' && acquise(c, s[c.k]) ? c.pts + (primees(c, S, jour).includes(b) ? c.prime : 0) : 0), 0));
// Ce qu'un joueur voit de l'enquête : l'énoncé à l'ouverture, sa propre réponse, le nombre de réponses de sa brigade ;
// à la clôture seulement, le résultat et la révélation ; les réponses attendues en relecture seulement (`tout`).
function vueEnquete(E, joueurs, cle, jour, tout) {
  const j = cle ? joueurs[cle] : null, S = voix(E, joueurs), Q = equipes(E, joueurs), eq = j ? Q.de(j) : undefined, s = j && S[eq];
  const D = s ? des(E, eq) : {};
  // L'étape qui ouvre l'album (`fiche`) sort aussi dès que la goutte du même jour est ouverte (demande du 3 décembre).
  const A = (E.amorces || []).filter(a => tout || (jour >= a.n && (etatJ2(a.n, jour) === 'close' || Boolean(j && j.r && j.r[a.n]) || Boolean(a.fiche && j && j.s && j.s[a.n]))));
  const libre = tout || !E.amorces;
  if (!libre && !A.length) return undefined;
  const premiere = E.amorces ? Math.min(...E.amorces.map(a => a.n)) : 0;
  const o = { fiction: true, jour };
  if (E.solo) o.solo = true; // groupe restreint : chacun pour soi, sans brigade
  if (E.amorces) o.amorces = A;
  if (libre || A.some(a => a.n > premiere)) o.titre = E.titre;
  if (!libre && !A.some(a => a.fiche)) { o.enigmes = []; return o; }
  if (E.fiches) o.fiches = E.fiches;
  if (typeof E.affaire === 'string' && E.affaire) o.affaire = E.affaire; // le rappel de l'affaire, en tête de l'album : servi avec les fiches
  o.max = E.enigmes.reduce((t, c) => t + c.pts + (c.prime || 0), 0);
  o.enigmes = E.enigmes.map(c => {
    const e = etatEnq(c, jour), x = { k: c.k, jour: c.n, etat: e, ouvre: dateDe(c.n), ferme: dateDe(finEnq(c)), resultat: dateDe(finEnq(c) + 1), pts: c.pts };
    if (c.quete) Object.assign(x, { quete: true, prime: c.prime || 0 });
    if (e === 'avenir' && !tout) return x;
    Object.assign(x, { titre: c.titre, enonce: c.enonce, saisie: c.saisie });
    if (c.precision) x.precision = c.precision; // précision ajoutée après parution, montrée en rouge sous l'énoncé (15 décembre)
    if (c.saisie === 'choix') x.options = c.options;
    const a = j && j.x && j.x[c.k];
    if (a) Object.assign(x, { repondu: true, reponse: a.v });
    if (s) x.deposes = s[c.k] ? s[c.k].n : 0;
    if (D[c.k]) { x.de = D[c.k]; const a = aideServie((c.aides || [])[Math.floor((D[c.k] - 1) / 2) - 1]); if (a) x.aide = a; }
    if (tout && c.aides) Object.assign(x, { id: c.id, niveau: c.niveau, meca: c.meca, aides: c.aides });
    if (e === 'close' || tout) {
      // Avec un retard (`retard`, en jours), la révélation sort à la clôture pour la brigade dont la réponse retenue est
      // juste, et plus tard pour les autres ; jamais de retard au dénouement.
      const juste = Boolean(s) && acquise(c, s[c.k]);
      if (tout || !E.retard || c.final || c.quete || juste || etatJ2(c.n + E.retard, jour) === 'close') Object.assign(x, { revelation: c.revelation, elimine: c.elimine, source: c.source }, c.libre ? { libre: true } : {});
      else x.attente = dateDe(c.n + DELAI_ENQ + 1 + E.retard);
      // `paru` : le jour où la révélation est sortie pour cette brigade (clôture, ou clôture plus le retard).
      if (e === 'close') x.paru = dateDe(finEnq(c) + 1 + (!E.retard || c.final || c.quete || juste ? 0 : E.retard));
      if (s && e === 'close') x.resolue = juste;
      if (s && e === 'close' && c.prime) x.premiere = primees(c, S, jour).includes(eq);
      if (a && e === 'close') x.juste = justeEnq(c, a.v);
    }
    if (e === 'close' && c.saisie === 'trio') x.trio = c.trio; // le trio sort à la clôture de l'hypothèse, avec le dénouement
    if (tout) { if (c.saisie === 'choix') x.bonne = c.bonne; else if (c.saisie === 'trio') x.trio = c.trio; else { x.reponses = c.reponses; if (c.contient) x.contient = c.contient; } }
    return x;
  });
  // Tampons des joueurs (sans point) : chacun marque les fiches « hors de cause » (h) ou « coupable » (c), champ `tp` du
  // joueur ; la brigade voit le décompte par fiche, et chacun son propre tampon (`moi`).
  if (s && E.fiches) {
    const ids = new Set(E.fiches.map(f => f.id)); o.tampons = {};
    for (const m of Object.values(joueurs)) if (Q.de(m) === eq && m.tp && !m.hx) for (const id of Object.keys(m.tp)) if (ids.has(id) && (m.tp[id] === 'h' || m.tp[id] === 'c')) { const t = o.tampons[id] || (o.tampons[id] = { h: 0, c: 0 }); t[m.tp[id]]++; }
    for (const id of Object.keys(j.tp || {})) if (ids.has(id) && (j.tp[id] === 'h' || j.tp[id] === 'c')) (o.tampons[id] || (o.tampons[id] = { h: 0, c: 0 })).moi = j.tp[id]; // hors enquête : il garde son tampon, sans le compter
  }
  const P = pointsEnq(E, S, jour);
  if (s) o.points = P[eq];
  // Le dénouement : quand toutes les énigmes du dernier jour sont closes (finDenouement).
  if (E.denouement && (tout || jour > finDenouement(E))) o.denouement = E.denouement;
  if (!E.solo) o.classement = P.map((points, b) => ({ b, points })); // en solo, les points des autres se lisent au classement individuel
  return o;
}

// Enquête à tirage (facultative : `reservoir` dans `enquete`, à la place de `enigmes` et `denouement`). Personne ne connaît
// la solution, concepteurs compris : le serveur tire une graine au premier jour du jeu, la garde dans le magasin, et compose
// l'enquête à partir d'elle. Par catégorie de fiches : un coupable, des innocents éliminés un à un par leur devinette, un
// dernier innocent qui reste en lice. Les énigmes de logique livrent les indices des trois cartes coupables.
// Réservoir : { cartes: { id: { devinette: { titre, enonce }, indices: [textes], preuve, vue: jour de présentation } },
//   logiques: [ énigmes sans révélation ], plan: [ { k, n, pts, r: 'carte' | 'indice' | 'final', cat, titre, enonce } ] (au dénouement, l'énoncé vient du plan, jamais de la devinette de la carte coupable),
//   denouement: texte à trous ({Catégorie} : le nom ; {catégorie} : le nom, initiale en minuscule) }.
// La relecture montre le réservoir, jamais le tirage. En date simulée (essais de l'administration), la graine est fixe
// et rien n'est gardé : le vrai tirage reste intact.
const FILE_TIRAGE = 'enquete-tirage.json';
function alea(graine) {
  let i = 0;
  return () => crypto.createHash('sha256').update(graine + ':' + (i++)).digest().readUInt32BE(0) / 4294967296;
}
// Réservoir à grille (champ `grille`) : la déduction passe par les détails visibles des cartes. Plan : 'carte' (devinette
// d'un innocent, qui l'élimine), 'attribut' (énigme de logique dont la révélation est un indice d'attribut ; `decisif` :
// il ne reste alors que le coupable), 'libre' (énigme de logique sans révélation sur le trio), 'final' (accusation).
// Les éliminations et les indices viennent de `_indices.js`. Chaque énigme porte un `niveau` (1 à 3) : la courbe monte
// dans le mois, un cran plus bas le week-end, et un indice décisif ne dépasse jamais le niveau 2. Sont toujours placées :
// l'énigme `meta` (au premier créneau de logique à partir de son jour `apres`) et celles qui demandent l'enveloppe
// (`requiert: 'scelle'`). Une carte a ses `variantes` de devinette ; chaque énigme a deux `aides` (légère, forte).
const SAMEDI_4 = 5; // le 4 décembre 2026 est un vendredi : les 5, 6, 12, 13, 19 et 20 tombent un week-end
const niveauVise = s => { const w = (s.n - SAMEDI_4 + 70) % 7 < 2 ? 1 : 0, b = s.n <= 9 ? 1 : s.n <= 18 ? 2 : 3; return Math.max(1, Math.min(s.decisif ? 2 : 3, b - w)); };
const REQUIS = ['scelle'];
function composerGrille(E, graine) {
  const R = E.reservoir, rnd = alea(graine), tire = L => L[Math.floor(rnd() * L.length)];
  const cats = [...new Set(E.fiches.map(f => f.cat))], fiche = id => E.fiches.find(f => f.id === id), coupable = {}, vue = {};
  for (const c of cats) coupable[c] = tire(E.fiches.filter(f => f.cat === c)).id;
  for (const id of Object.keys(R.cartes)) vue[id] = R.cartes[id].vue;
  const I = composerIndices(R.grille, R.plan, coupable, alea(graine + ':indices'), vue);
  const ok = (x, s) => (x.apres || 0) <= s.n && (!x.requiert || [].concat(x.requiert).every(q => REQUIS.includes(q)));
  // Les énigmes de logique : d'abord celles qui ont une place imposée, puis le reste au niveau visé.
  const places = R.plan.filter(s => s.r === 'attribut' || s.r === 'libre'), pose = {}, pris = new Set();
  const mettre = (s, x) => { pose[s.k] = x; pris.add(x.id); };
  for (const x of R.logiques.filter(x => x.meta)) { const s = places.find(s => !pose[s.k] && ok(x, s)); if (s) mettre(s, x); }
  for (const x of R.logiques.filter(x => x.requiert && !x.meta)) {
    const L = places.filter(s => !pose[s.k] && !s.decisif && ok(x, s)), M = L.filter(s => niveauVise(s) === x.niveau);
    if (L.length) mettre(tire(M.length ? M : L), x);
  }
  let avant = null;
  for (const s of places) {
    if (!pose[s.k]) {
      const L = R.logiques.filter(x => !pris.has(x.id) && !x.meta && !x.requiert && ok(x, s)), v = niveauVise(s);
      const choix = [1, 0].map(m => [0, 1, 2].map(d => L.filter(x => Math.abs(x.niveau - v) === d && (!m || x.meca !== avant)))).flat().find(C => C.length);
      if (!choix) throw new Error('aucune énigme de logique pour le créneau ' + s.k);
      mettre(s, tire(choix));
    }
    avant = pose[s.k].meca;
  }
  const noms = c => E.fiches.filter(f => f.cat === c).map(f => f.nom);
  const enigmes = R.plan.map(s => {
    const base = { k: s.k, n: s.n, pts: s.pts };
    if (s.r === 'carte') {
      const f = fiche(I[s.k].elimine), V = (R.cartes[f.id].variantes || []).filter(x => ok(x, s)), v = niveauVise(s);
      const C = [0, 1, 2].map(d => V.filter(x => Math.abs(x.niveau - v) === d)).find(C => C.length), x = C ? tire(C) : R.cartes[f.id].devinette, N = noms(f.cat);
      return Object.assign(base, { id: x.id || f.id, niveau: x.niveau || 1, meca: x.meca, titre: x.titre, enonce: x.enonce, aides: x.aides, saisie: 'choix', options: N, bonne: N.indexOf(f.nom), revelation: f.nom + ' est hors de cause.', elimine: f.id });
    }
    if (s.r === 'final') { const f = fiche(coupable[s.cat]), N = noms(s.cat); return Object.assign(base, { final: true, titre: s.titre, enonce: s.enonce || '', saisie: 'choix', options: N, bonne: N.indexOf(f.nom), revelation: R.cartes[f.id].preuve }); }
    const x = pose[s.k], e = Object.assign(base, x, { k: s.k, n: s.n, pts: s.pts, revelation: s.r === 'attribut' ? I[s.k].texte : R.libre || '' }, s.r === 'libre' ? { libre: true } : {});
    for (const c of ['apres', 'requiert', 'meta', 'famille', 'solution', 'prerequis']) delete e[c];
    return e;
  });
  const nom = c => { const C = cats.find(x => x.toLowerCase() === c.toLowerCase()), n = C && fiche(coupable[C]).nom; return !n ? '{' + c + '}' : c[0] === c[0].toLowerCase() ? n[0].toLowerCase() + n.slice(1) : n; };
  return Object.assign({}, E, { reservoir: undefined, graine, retard: R.retard || 0, aides: R.aides, fiches: E.fiches.map(f => Object.assign({}, f, { vue: vue[f.id] })), enigmes,
    denouement: String(R.denouement || '').replace(/\{([^{}]+)\}/g, (m, c) => nom(c)) });
}
// Le dé d'aide : un par brigade et par énigme (jamais au dénouement), le même pour tous ses membres. Faces 1-2 : aucune
// aide ; 3-4 : aide légère ; 5-6 : aide forte. Le sort est équilibré : dans chaque tranche du mois (4 au 9, 10 au 18,
// 19 au 24), chaque brigade reçoit autant de chaque niveau d'aide ; seul l'ordre change d'une brigade à l'autre.
function des(E, b) {
  if (!E.aides || E.aides.mode !== 'brigade' || !E.graine) return {};
  const rnd = alea(E.graine + ':de:' + b), D = {};
  for (const T of [[4, 9], [10, 18], [19, 24]]) {
    const L = E.enigmes.filter(c => !c.final && c.n >= T[0] && c.n <= T[1]), S = L.map((c, i) => i % 3);
    for (let i = S.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [S[i], S[j]] = [S[j], S[i]]; }
    L.forEach((c, i) => { D[c.k] = S[i] * 2 + 1 + Math.floor(rnd() * 2); });
  }
  return D;
}
// L'aide telle qu'elle est servie : en clair, ou déguisée (le texte reste en clair dans la banque).
const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..', 0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.' };
function aideServie(a) {
  const t = typeof a === 'string' ? a : a && a.texte, f = (a && a.forme) || 'clair';
  if (!t) return undefined;
  if (f === 'envers') return { forme: f, texte: [...t].reverse().join('') };
  if (f === 'morse') return { forme: f, texte: norm(t).split(/\s+/).map(m => [...m].map(c => MORSE[c] || '').filter(Boolean).join(' ')).filter(Boolean).join(' / ') };
  if (f === 'decalage') return { forme: f, cle: 1, texte: norm(t).toUpperCase().replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 64) % 26 + 65)) };
  return { forme: f, texte: t };
}
function composer(E, graine) {
  if (E.reservoir.grille) return composerGrille(E, graine);
  const R = E.reservoir, rnd = alea(graine);
  const melange = L => { const A = L.slice(), o = []; while (A.length) o.push(A.splice(Math.floor(rnd() * A.length), 1)[0]); return o; };
  const coupable = {}, innocents = {};
  for (const c of [...new Set(E.fiches.map(f => f.cat))]) { const F = melange(E.fiches.filter(f => f.cat === c)); coupable[c] = F[0]; innocents[c] = F.slice(1); }
  // Indices : ceux de chaque carte coupable gardent leur ordre (du plus flou au plus net) ; seules les catégories s'entremêlent.
  const files = Object.keys(coupable).map(c => R.cartes[coupable[c].id].indices.slice());
  const indices = melange(files.flatMap((f, i) => f.map(() => i))).map(i => files[i].shift()), logiques = melange(R.logiques);
  const devinette = f => { const noms = E.fiches.filter(x => x.cat === f.cat).map(x => x.nom); return Object.assign({}, R.cartes[f.id].devinette, { saisie: 'choix', options: noms, bonne: noms.indexOf(f.nom) }); };
  const enigmes = R.plan.map(s => {
    const base = { k: s.k, n: s.n, pts: s.pts };
    if (s.r === 'carte') { // de préférence une carte déjà présentée dans le sapin
      const I = innocents[s.cat], i = Math.max(0, I.findIndex(f => !(R.cartes[f.id].vue > s.n))), f = I.splice(i, 1)[0];
      return Object.assign(base, devinette(f), { revelation: f.nom + ' est hors de cause.', elimine: f.id });
    }
    if (s.r === 'final') return Object.assign(base, devinette(coupable[s.cat]), s.titre ? { titre: s.titre } : {}, { enonce: s.enonce || '' }, { revelation: R.cartes[coupable[s.cat].id].preuve });
    return Object.assign(base, logiques.shift(), { revelation: indices.shift() });
  });
  const nom = c => { const C = Object.keys(coupable).find(x => x.toLowerCase() === c.toLowerCase()), n = C && coupable[C].nom; return !n ? '{' + c + '}' : c[0] === c[0].toLowerCase() ? n[0].toLowerCase() + n.slice(1) : n; };
  return Object.assign({}, E, { reservoir: undefined, enigmes, denouement: String(R.denouement || '').replace(/\{([^{}]+)\}/g, (m, c) => nom(c)) });
}
let graineConnue = null;
async function graineTirage() {
  if (graineConnue) return graineConnue;
  const relire = async () => { const r = await get(FILE_TIRAGE, { access: 'private', useCache: false }); return r && r.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()).graine : null; };
  let g = await relire();
  if (!g) {
    g = crypto.randomBytes(16).toString('hex');
    try { await put(FILE_TIRAGE, JSON.stringify({ graine: g, t: Date.now() }), { access: 'private', contentType: 'application/json', allowOverwrite: false }); }
    catch (e) { g = await relire(); if (!g) throw e; } // un autre appel a tiré entre-temps : sa graine fait foi
  }
  return (graineConnue = g);
}

// `enq` : les points d'enquête de chaque brigade (énigmes closes), ajoutés à sa moyenne pour le classement (`tot`).
function brigades(L, joueurs, mienne, enq) {
  const T = Array.from({ length: NB_BRIGADES }, (_, b) => ({ b, n: 0, actifs: 0, pts: 0, pj: 0, moy: 0 }));
  for (const x of L) if (T[x.b]) { T[x.b].n++; T[x.b].pts += x.pts - (x.pe || 0); T[x.b].pj += x.pj || 0; if (x.cl) T[x.b].actifs++; }
  for (const t of T) { t.moy = t.actifs ? Math.round(t.pts / t.actifs * 10) / 10 : 0; t.mj = t.actifs ? Math.round(t.pj / t.actifs * 10) / 10 : 0; t.mq = Math.round((t.moy - t.mj) * 10) / 10; delete t.pj; t.enq = enq ? enq[t.b] : 0; t.tot = Math.round((t.moy + t.enq) * 10) / 10; }
  // nn : les voix pour le nom, regroupées sans accents ni casse ; n : les mêmes voix telles que les membres les ont écrites.
  const V = Array.from({ length: NB_BRIGADES }, () => ({ d: {}, g: {}, n: {}, e: {}, nn: {}, dd: {} }));
  for (const cle of Object.keys(joueurs)) {
    const j = joueurs[cle], v = V[j.b];
    if (!v) continue;
    if (j.d !== undefined) { const c = typeof j.d === 'string' ? norm(j.d) : j.d; v.d[j.d] = (v.d[j.d] || 0) + 1; v.dd[c] = (v.dd[c] || 0) + 1; }
    if (j.g !== undefined) v.g[j.g] = (v.g[j.g] || 0) + 1;
    if (typeof j.n === 'string') { v.n[j.n] = (v.n[j.n] || 0) + 1; v.nn[norm(j.n)] = (v.nn[norm(j.n)] || 0) + 1; }
    if (j.e !== undefined) v.e[j.e] = (v.e[j.e] || 0) + 1;
  }
  const titres = attribuer(V, 'nn'), emblemes = attribuer(V, 'e');
  // Le nom s'écrit comme la brigade qui le porte l'a le plus souvent écrit.
  const graphie = (o, c) => Object.keys(o).filter(x => norm(x) === c).sort((x, y) => o[y] - o[x] || (x < y ? -1 : 1))[0];
  // Devise : à égalité, celles de la liste d'abord (dans l'ordre), puis les devises proposées, par ordre alphabétique.
  const num = x => /^\d+$/.test(x), ordreDevise = (x, y) => (num(x) && num(y) ? x - y : num(x) ? -1 : num(y) ? 1 : x < y ? -1 : 1);
  const tries = (o, tri) => Object.keys(o).sort((x, y) => o[y] - o[x] || tri(x, y));
  for (const t of T) {
    const v = V[t.b], d = tries(v.dd, ordreDevise)[0];
    if (d !== undefined) t.devise = num(d) ? Number(d) : graphie(v.d, d);
    // Les cinq jeux les plus soutenus, dans l'ordre : la page retient le premier qui est au catalogue,
    // si bien qu'un nom inconnu (appel direct, jeu retiré ou renommé) ne prive pas la brigade de son emblème.
    t.jeux = tries(v.g, (x, y) => (x < y ? -1 : x > y ? 1 : 0)).slice(0, 5);
    if (titres[t.b] !== undefined) t.titre = graphie(v.n, titres[t.b]);
    if (emblemes[t.b] !== undefined) t.embleme = Number(emblemes[t.b]);
    if (t.b === mienne) t.voix = { d: v.d, g: v.g, n: v.n, e: v.e };
  }
  T.sort((x, y) => y.tot - x.tot || x.b - y.b);
  let rang = 0;
  T.forEach((t, i) => { if (!i || t.tot !== T[i - 1].tot) rang = i + 1; t.rang = rang; });
  return T;
}

// Ce que le joueur a le droit de voir d'une porte : rien avant son jour ; l'énoncé d'une question seulement une fois
// son chrono lancé ; la solution seulement après la clôture. La règle d'un jeu d'adresse se lit avant de jouer.
function vue(q, etat, r, tout, maintenant, rg, pro, ch) {
  const o = { n: q.n, etat, ouvre: dateDe(q.n), ferme: dateDe(finDe(q.n)) };
  if (etat === 'avenir' && !tout) return o;
  const clos = etat === 'close' || tout;
  if (q.type === 'quiz') return vueQuiz(o, q, etat, r, clos, maintenant);
  if (q.type === 'duo') return vueDuo(o, q, etat, r, clos, rg, maintenant, pro && !tout, ch);
  Object.assign(o, { type: q.type, titre: q.titre, duree: q.duree, essais: q.type === 'jeu' ? nbT(q) : 1 });
  if (q.type === 'jeu') {
    Object.assign(o, { jeu: q.jeu, question: q.question, detail: q.detail, ill: q.ill });
    if (r) { o.scores = r.e.map(a => (a.s === undefined ? null : a.s)); o.meilleur = points(q, r); }
    if (clos) { Object.assign(o, { explication: q.explication, source: q.source }); if (r && etat === 'close') { o.pts = rg ? rg.pts : 0; if (rg) { o.rang = rg.rang; o.sur = rg.sur; } } }
    return o;
  }
  if (r || clos) {
    Object.assign(o, { question: q.question, ill: q.ill });
    if (q.type === 'qcm') o.options = q.options;
    else { o.unite = q.unite; if (q.prefixe) o.prefixe = q.prefixe; }
  }
  if (r) {
    if (r.v !== undefined) o.rep = r.v;
    else {
      const reste = q.duree - (maintenant - r.d) / 1000;
      if (reste > 0 && etat === 'ouverte') o.reste = Math.round(reste * 10) / 10; else o.hors = true;
    }
  }
  if (clos) {
    Object.assign(o, { bonne: q.bonne, explication: q.explication, source: q.source });
    if (r && etat === 'close') o.pts = points(q, r);
  }
  return o;
}

// Case de cinq questions. Ouverte : la page reçoit la question en cours comme une porte de question ordinaire (type qcm
// ou dose, énoncé seulement une fois son chrono lancé), avec `quiz` pour dire où l'on en est. Tout joué : type quiz, `fini`.
// Close ou en relecture : type quiz et les cinq questions avec leurs solutions.
function vueQuiz(o, q, etat, r, clos, maintenant) {
  if (q.sym) o.sym = q.sym; // illustration de la porte ouverte (clé de SYMBOLES dans enigme.js)
  const nb = q.questions.length, L = (r && r.q) || [];
  const enonce = c => {
    const x = { type: c.type, titre: c.titre, duree: c.duree, question: c.question, ill: c.ill || q.ill };
    if (c.type === 'qcm') x.options = c.options; else { x.unite = c.unite; if (c.prefixe) x.prefixe = c.prefixe; }
    return x;
  };
  if (clos) {
    Object.assign(o, { type: 'quiz', titre: q.titre, ill: q.ill, nb, essais: 1 });
    o.qs = q.questions.map((c, i) => {
      const x = Object.assign(enonce(c), { bonne: c.bonne, explication: c.explication, source: c.source }), a = L[i];
      if (a && a.v !== undefined) x.rep = a.v;
      if (r && etat === 'close') x.pts = pointsQuestion(c, a);
      return x;
    });
    if (r && etat === 'close') o.pts = points(q, r);
    return o;
  }
  const k = rangQuiz(q, r, maintenant);
  if (k >= nb) return Object.assign(o, { type: 'quiz', titre: q.titre, ill: q.ill, nb, essais: 1, fini: true, scellees: L.filter(a => a.v !== undefined).length });
  const c = q.questions[k], a = L[k];
  Object.assign(o, { type: c.type, titre: q.titre, duree: c.duree, essais: 1, quiz: { i: k + 1, nb, titre: c.titre } });
  if (a) Object.assign(o, enonce(c), { titre: q.titre, reste: Math.round((c.duree - (maintenant - a.d) / 1000) * 10) / 10 });
  return o;
}

// Porte à plusieurs jeux. Ouverte : la page reçoit le jeu en cours comme une porte de jeu ordinaire, avec `duo` pour dire
// où l'on en est et les notes des jeux déjà faits. Tout lancé : type duo, `fini`. Close ou en relecture : type duo et
// chaque jeu avec sa règle, son mot de la fin et, à la clôture, son rang et ses points.
// Porte mixte (un élément est une case de cinq questions) : `mixte` ; ouverte, l'élément en cours porte `etape`
// ({ i, nb, quoi: 'quiz' ou 'jeu', titre }) ; la case en cours arrive comme une porte quiz ouverte (question par question,
// énoncé au lancement de son chrono), le jeu comme ci-dessus ; une case déjà jouée ne montre que le nombre de réponses
// scellées. Close : la case a ses cinq questions, solutions et points, comme une porte quiz close.
// Prolongation (`pro` : porte close, jeux encore jouables) : `cours` désigne le jeu dont il reste des tentatives classées.
function vueDuo(o, q, etat, r, clos, rg, maintenant, pro, ch) {
  const nb = q.jeux.length, g = (r && r.g) || [], mixte = q.jeux.some(estQuiz);
  if (mixte) o.mixte = true;
  { const jg = etat !== 'avenir' && q.jeux.find(c => !estQuiz(c)); if (jg && jg.jeu) o.symj = jg.jeu; } // finale du 25, à deux jeux : le premier, la hotte (demande du pharmacien, 17 décembre) // symbole de la porte : celui du jeu d'adresse (enigme.js), jamais avant l'ouverture
  const notes = i => (!g[i] ? {} : estQuiz(q.jeux[i]) ? { scellees: (g[i].q || []).filter(a => a && a.v !== undefined).length }
    : { scores: g[i].e.map(a => (a.s === undefined ? null : a.s)), meilleur: meilleure(g[i]) });
  const court = (c, i) => Object.assign(estQuiz(c) ? { type: 'quiz', titre: c.titre, nb: c.questions.length } : { type: 'jeu', titre: c.titre, jeu: c.jeu, duree: c.duree }, notes(i)); // jeu et durée : la page relance un jeu fini hors classement (14 décembre)
  if (clos) {
    Object.assign(o, { type: 'duo', titre: q.titre, ill: q.ill, nb });
    o.jeux = q.jeux.map((c, i) => {
      if (estQuiz(c)) {
        const x = vueQuiz({}, c, etat, g[i] || (r ? { q: [] } : null), true, maintenant);
        delete x.essais; if (!r) delete x.pts;
        return x;
      }
      const x = Object.assign({ type: 'jeu', jeu: c.jeu, titre: c.titre, duree: c.duree, essais: nbT(c), question: c.question, detail: c.detail, ill: c.ill, explication: c.explication, source: c.source }, notes(i));
      const d = rg && rg.d[i];
      if (r && etat === 'close') { x.pts = d ? d.pts : 0; if (d) { x.rang = d.rang; x.sur = d.sur; } }
      return x;
    });
    if (r && etat === 'close') o.pts = rg ? rg.pts : 0;
    if (pro) { const k = rangDuo(q, r, maintenant, true, ch); if (k < nb) o.cours = k + 1; }
    return o;
  }
  const k = rangDuo(q, r, maintenant, pro, ch);
  if (k >= nb) return Object.assign(o, { type: 'duo', titre: q.titre, ill: q.ill, nb, fini: true, jeux: q.jeux.map(court) });
  // Toutes les épreuves de la porte, avec leur état : la page en fait un ticket chacune, le joueur choisit par laquelle commencer.
  const ep = q.jeux.map((x, i) => Object.assign(court(x, i), { fini: elemFini(x, g[i], maintenant, pro) }, estQuiz(x) ? {} : { essais: nbT(x) }));
  o.epreuves = ep;
  const c = q.jeux[k], avant = ep.filter((x, i) => i !== k && x.fini);
  if (estQuiz(c)) {
    vueQuiz(o, c, etat, g[k], false, maintenant);
    return Object.assign(o, { titre: q.titre, etape: { i: k + 1, nb, quoi: 'quiz', titre: c.titre, avant } });
  }
  Object.assign(o, { type: 'jeu', titre: q.titre, duree: c.duree, essais: nbT(c), jeu: c.jeu, question: c.question, detail: c.detail, ill: c.ill },
    notes(k), { duo: { i: k + 1, nb, titre: c.titre, avant } });
  if (mixte) o.etape = { i: k + 1, nb, quoi: 'jeu', titre: c.titre, avant };
  return o;
}

// Verrou d'une porte ouverte pas encore lancée par le joueur. Les portes se jouent dans l'ordre : « ordre » tant qu'une porte
// plus ancienne, encore ouverte, n'a pas été lancée (`avant` : laquelle). Une porte déjà lancée n'est plus verrouillée.
// La goutte du même jour n'est plus exigée pour lancer une porte (demande du pharmacien, 9 décembre : le rappel suffit) ;
// les gouttes déclarées (action « sapin », gardées dans s: { n: 1 }) servent encore au casse-tête, au blind test, à l'album et au rappel.
function verrou(B, j, n, jour) {
  if (handler.sansVerrou || (j && j.r[n])) return null;
  const m = B.portes.find(q => q.n < n && etatDe(q.n, jour) === 'ouverte' && !(j && j.r[q.n]));
  return m ? { verrou: 'ordre', avant: m.n } : null;
}

// Détail par famille pour le palmarès (demande du pharmacien, 13 décembre ; contrat arrêté avec la session Palmarès), servi à
// la seule lecture qui porte `detail: true`. Une épreuve n'y paraît que lorsque ses points comptent déjà dans `pts` :
//   - case de questions, à la clôture de sa porte : { p, ok: questions au plein tarif, sur } ;
//   - jeu d'adresse, à son premier classement : { r: rang, sur, b: meilleur brut, n: meilleure note, p, t: tentatives lancées },
//     statut « provisoire » tant qu'il reste rejouable (prolongation) ;
//   - séance de casse-tête, à sa clôture : { p, ok: grilles justes, sur, g: 1 juste, 0 fausse, null pas déposée } ;
//   - blind test : dès que le joueur a fini sa série (exception déjà en vigueur) ou à la clôture : { p, ok, sur }.
// `epreuves` les liste dans l'ordre des jours ; `ev` les range par joueur ; `sous` porte les sous-totaux casse-tête et blind test.
function detailFamilles(B, joueurs, jour) {
  const epreuves = [], ev = {}, sous = {}, cles = Object.keys(joueurs);
  const poser = (cle, id, o) => { (ev[cle] || (ev[cle] = {}))[id] = o; };
  const compter = (cle, k, v) => { const x = sous[cle] || (sous[cle] = { c: 0, b: 0 }); x[k] += v; };
  const quiz = (c, id, n, de) => {
    epreuves.push({ id, f: 'q', titre: c.titre || 'Case de questions', porte: n, jour: n, max: c.questions.length * 2 * BAREME, statut: 'close', clos: dateDe(finDe(n)) });
    for (const cle of cles) {
      const g = de(joueurs[cle].r[n]);
      if (!g) continue;
      const P = c.questions.map((x, i) => pointsQuestion(x, (g.q || [])[i]));
      poser(cle, id, { p: P.reduce((t, v) => t + v, 0), ok: P.filter(v => v === 2 * BAREME).length, sur: P.length });
    }
  };
  const jeu = (c, id, n, M, de) => {
    const pro = tardif(n, jour);
    epreuves.push({ id, f: 'j', titre: c.titre || c.jeu, jeu: c.jeu, porte: n, jour: n, max: 10 * BAREME, statut: pro ? 'provisoire' : 'close', clos: dateDe(pro ? FIN_JEUX : finDe(n)) });
    for (const cle of cles) {
      const g = de(joueurs[cle].r[n]);
      if (!g || !g.e || !g.e.length) continue;
      const m = M[cle];
      poser(cle, id, m ? { r: m.rang, sur: m.sur, b: perf(g), n: meilleure(g), p: m.pts, t: g.e.length } : { b: 0, n: meilleure(g), p: 0, t: g.e.length });
    }
  };
  for (const q of B.portes) {
    if (etatDe(q.n, jour) !== 'close') continue;
    if (q.type === 'quiz') quiz(q, 'p' + q.n, q.n, r => r);
    else if (q.type === 'jeu') jeu(q, 'p' + q.n, q.n, rangs(q, joueurs), r => r);
    else if (q.type === 'duo') q.jeux.forEach((c, i) => { const de = r => r && r.g && r.g[i], id = 'p' + q.n + '-' + (i + 1); if (estQuiz(c)) quiz(c, id, q.n, de); else jeu(c, id, q.n, rangs(q, joueurs, i), de); });
  }
  const S = {};
  for (const id of Object.keys(CASSE)) (S[CASSE[id].n] || (S[CASSE[id].n] = [])).push(id);
  for (const n of Object.keys(S).map(Number)) {
    if (etatDe(n, jour) !== 'close') continue;
    const ids = S[n], pro = tardif(n, jour);
    epreuves.push({ id: 'c' + n, f: 'c', titre: 'Pharmadoku du ' + n + (n === 1 ? 'er' : ''), porte: null, jour: n, max: ids.reduce((t, id) => t + CASSE[id].pts, 0), statut: pro ? 'provisoire' : 'close', clos: dateDe(pro ? FIN_JEUX : finDe(n)) });
    for (const cle of cles) {
      const j = joueurs[cle], g = ids.map(id => (j.ct && j.ct[id] ? (justeCasse(id, j) ? 1 : 0) : null));
      if (g.every(x => x === null)) continue;
      const pts = ids.reduce((t, id, i) => t + (g[i] === 1 ? CASSE[id].pts : 0), 0);
      poser(cle, 'c' + n, { p: pts, ok: g.filter(x => x === 1).length, sur: ids.length, g });
      compter(cle, 'c', pts);
    }
  }
  const X = blindDe(B);
  for (const S of X ? seancesBlind(X) : []) {
    const clos = etatSeance(S.n, jour) === 'close', P = paliersBlind(X);
    let vu = clos;
    for (const cle of cles) {
      const bt = joueurs[cle][S.cle];
      if (!bt || !(clos || bt.r.filter(r => r.c !== undefined).length >= S.nb)) continue;
      const pts = ptsSeanceBlind(X, S, bt), pal = bt.r.map((r, i) => (justeBlind(bt, i) ? palierBlind(X, r, bt.h) : 0));
      vu = true; poser(cle, 'b' + S.n, { p: pts, m: bt.h > 0 ? possibleBlind(X, S, bt.h) : undefined, ok: justesBlind(bt), sur: S.nb, v: P ? [3, 2, 1].map(k => pal.filter(x => x === k).length) : undefined }); compter(cle, 'b', pts);
    }
    if (vu) epreuves.push({ id: 'b' + S.n, f: 'b', titre: 'Blind test du ' + S.n, porte: null, jour: S.n, max: maxBlind(X, S), statut: clos ? 'close' : 'provisoire', clos: dateDe(finSeance(S.n)) });
  }
  const ordre = { q: 0, j: 1, c: 2, b: 3 };
  epreuves.sort((a, b) => a.jour - b.jour || ordre[a.f] - ordre[b.f] || (a.id < b.id ? -1 : 1));
  return { epreuves, ev, sous };
}
// Pose le détail sur le classement et les brigades déjà calculés : pq = pqq + pct + pbt ; `fam` : moyenne par membre actif.
function poserDetail(D, L, T, joueurs) {
  const parP = {};
  for (const cle of Object.keys(joueurs)) parP[joueurs[cle].p] = cle;
  for (const x of L) { const cle = parP[x.p], s = D.sous[cle] || { c: 0, b: 0 }; x.pct = s.c; x.pbt = s.b; x.pqq = x.pq - s.c - s.b; x.ev = D.ev[cle] || {}; }
  const m = (v, n) => (n ? Math.round(v / n * 10) / 10 : 0);
  for (const t of T) { const M = L.filter(x => x.b === t.b), som = k => M.reduce((a, x) => a + (x[k] || 0), 0); t.fam = { q: m(som('pqq'), t.actifs), c: m(som('pct'), t.actifs), b: m(som('pbt'), t.actifs), j: m(som('pj'), t.actifs) }; }
}

function etat(B, joueurs, cle, jour, maintenant, detail) {
  const j = cle ? joueurs[cle] : null;
  const jp = jourPoints(jour, maintenant); // jour des points : la veille tant que la libération est retenue
  const portes = B.portes.map(q => {
    const reel = etatDe(q.n, jour), retenue = reel === 'close' && etatDe(q.n, jp) !== 'close', e = retenue ? 'ouverte' : reel, pro = prolongee(q, jour);
    const ch = j && j.ce ? j.ce[q.n] : undefined; // épreuve choisie d'une porte à plusieurs épreuves
    if (e === 'ouverte' && cle && !retenue) { const v = verrou(B, j, q.n, jour); if (v) return Object.assign(vue(q, e, j && j.r[q.n], false, maintenant, undefined, undefined, ch), v); }
    const o = vue(q, e, j && j.r[q.n], false, maintenant, j && (q.type === 'jeu' || q.type === 'duo') && e === 'close' ? rangsPorte(q, joueurs)[cle] : undefined, pro, ch);
    // `jusqu` : dernier jour des tentatives classées d'un jeu d'adresse ; une porte prolongée n'a plus de verrou (l'ordre l'ignore).
    if (FIN_JEUX && (q.type === 'jeu' || q.type === 'duo') && e !== 'avenir' && jour <= FIN_JEUX && finDe(q.n) < FIN_JEUX) o.jusqu = dateDe(FIN_JEUX);
    if (pro && cle) Object.assign(o, verrou(B, j, q.n, jour));
    if (retenue && !pro) o.verrou = 'retenue'; // close pour de bon : plus de lancement, points à l'heure de la libération
    return o;
  });
  const L = classementSuivi(B, joueurs, jp), E = B.enquete, T = B.groupe ? [] : brigadesSuivies(B, L, joueurs, j ? j.b : undefined, jp);
  const D = detail ? detailFamilles(B, joueurs, jp) : null;
  if (D) poserDetail(D, L, T, joueurs);
  return {
    jour,
    bareme: BAREME, // coefficient des points des portes : la page en tire ses maxima (10 x bareme par porte)
    prenom: j ? j.p : undefined,
    sapin: j && j.s ? Object.keys(j.s).map(Number) : [],
    casse: j ? casseAFaire(j, jour) : [], // jours dont le casse-tête reste à faire (rappel.js)
    blind: j ? blindAFaire(B, j, jour) : [], // jours dont le blind test reste à jouer ou à finir (repères du sapin, goutte-tickets.js)
    bilan: bilanDe(B, joueurs, j, jour), // répartition des profils du test du 18 (palmares-familles.js, rappel.js, bilan-sapin.js) ; absent avant le 18
    libres: j && j.l2 ? j.l2 : {},
    nbLibres: NB_LIBRES,
    profil: j && (j.a || j.b !== undefined) ? (B.groupe ? { a: j.a } : { a: j.a, b: j.b, d: j.d, g: j.g, n: j.n, e: j.e }) : undefined,
    nom: j ? j.l : undefined,
    fiche: { etat: ficheFermee(jour, maintenant) ? 'avenir' : 'ouvert', ouvre: dateDe(FICHE_JOUR), heure: FICHE_HEURE },
    choix: B.groupe ? undefined : { etat: ficheFermee(jour, maintenant) ? 'avenir' : jour <= CHOIX_FIN ? 'ouvert' : 'fige', ferme: dateDe(CHOIX_FIN) },
    portes,
    total: portes.reduce((s, p) => s + (p.pts || 0), 0) + pointsCasse(j, jp) + pointsBlind(B, j, jp) + enqJoueur(B, joueurs, j, jp),
    retenue: jp !== jour ? RETENUE.heure : undefined, // heure de la libération des points, tant qu'elle est retenue
    classement: L,
    epreuves: D ? D.epreuves : undefined, // détail par famille, à la demande (detail: true)
    brigades: T,
    enquete: E ? vueEnquete(E, joueurs, cle, jour, false) : undefined,
    groupe: B.groupe || undefined, // groupe restreint : classement individuel seul, sans brigade ; enquête individuelle
    lie: B.groupe && j && estAussi(B, j.l) ? true : undefined, // groupe restreint : fiche principale qui y compte aussi (interrupteur de la page)
  };
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ready: ready() });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'methode' });
  }
  if (!ready()) return res.status(503).json({ error: 'indisponible' });

  let b = {};
  try { if (req.body && typeof req.body === 'object') b = req.body; } catch (e) { /* corps illisible */ }
  const equipe = codeOk(b.code, process.env.VOTE_CODE);
  // Groupe restreint (voir _restreint.js) : reconnu à son propre code. Ses joueurs n'ont aucun pouvoir d'administration.
  const G = !equipe && !codeOk(b.code, process.env.ADMIN_CODE) ? await Restreint.duCode(b.code) : null;
  const admin = !G && (codeOk(b.admin, process.env.ADMIN_CODE) || codeOk(b.code, process.env.ADMIN_CODE));
  if (!equipe && !admin && !G) return res.status(401).json({ error: 'code' });
  // Dans le groupe restreint, `lire`, `modifier` et `lireListe` portent sur ses joueurs et sa liste : ces trois noms masquent
  // ici ceux du module. Avec le code d'équipe ou d'administration, ce sont ceux du module, inchangés.
  const { lire, modifier, lireListe } = G ? { lire: () => lireGroupe(G), modifier: fn => modifierGroupe(G, fn), lireListe: async () => Restreint.liste(G) } : PRINCIPAL;

  let B = banque();
  // L'administration peut se placer à une autre date, pour essayer le jeu avant décembre.
  const instant = handler.maintenant(), maintenant = instant.getTime();
  const jour = rangDe(admin && typeof b.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : PARIS.format(instant));

  try {
    // Enquête à tirage : composée d'après la graine. Avant le 1er décembre réel, rien n'est tiré et l'enquête n'existe pas encore.
    const reservoir = B.enquete && B.enquete.reservoir ? B.enquete : null;
    if (G) B = Object.assign({}, B, { groupe: true, aussi: G.aussi, enquete: B.enquete && !reservoir ? variante(B.enquete, true) : undefined }); // groupe restreint : enquête individuelle
    else if (B.enquete && !reservoir) B = Object.assign({}, B, { enquete: variante(B.enquete, false) });
    else if (reservoir) {
      const simule = admin && typeof b.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date);
      const graine = simule ? 'essai' : jour >= 1 ? await graineTirage() : null;
      B = Object.assign({}, B, { enquete: graine ? composer(reservoir, graine) : undefined });
    }
    // Rangs de la veille au soir, relevés avant que la requête n'écrive quoi que ce soit (voir rangsVeille) ; pas en date simulée.
    if ((equipe || G) && !(admin && typeof b.date === 'string')) B = Object.assign({}, B, { veille: await rangsVeille(B, G, jour, lire) });
    if (admin && typeof b.retirer === 'string') {
      const cle = norm(b.retirer.trim().replace(/’/g, "'"));
      return res.status(200).json(await modifier(joueurs => {
        if (!joueurs[cle]) return { fin: J => ({ ok: true, retire: false, classement: classement(B, J, jour) }) };
        delete joueurs[cle];
        return { ok: J => ({ ok: true, retire: true, classement: classement(B, J, jour) }) };
      }));
    }
    // Remise à zéro d'une porte pour un joueur (administration ; demande du pharmacien, 12 décembre) :
    // `reinitialiser: { joueur, n, groupe, essai }`. joueur : pseudo ou nom de liste ; groupe : true pour une fiche du groupe
    // restreint ; essai : true pour relire sans rien changer. Efface la partie de la porte (tentatives, réponses), ses essais
    // libres et le choix d'épreuve, et rend ce qui a été effacé. La porte redevient « jamais lancée ».
    // Séance de blind test (demande du pharmacien, 25 décembre, tablette restée muette) : `seance` (1 à 4) à la place de `n`
    // efface la partie de cette séance ; le joueur en retire une série neuve à son prochain lancement. Rendu : le nombre
    // d'airs lancés, scellés et justes, jamais un titre.
    // Une seule tentative (demande du pharmacien, 2 janvier, partie interrompue) : `tentative` (rang à partir de 1) avec `n`
    // retire cette tentative d'une porte à un seul jeu, sans toucher aux autres ni aux essais libres ; rien sur une porte double.
    if (admin && b.reinitialiser && typeof b.reinitialiser === 'object') {
      const o = b.reinitialiser, nom = norm(String(o.joueur || '').trim().replace(/’/g, "'")), n = o.n;
      const XB = o.seance !== undefined ? blindDe(B) : null, SB = XB && Number.isInteger(o.seance) ? seancesBlind(XB)[o.seance - 1] : null;
      if (!nom || (o.seance !== undefined ? !SB || n !== undefined : !Number.isInteger(n) || n < 1 || n > 25)) return res.status(400).json({ error: 'reinitialiser' });
      const Gr = o.groupe ? await Restreint.lire().catch(() => null) : null;
      if (o.groupe && !Gr) return res.status(400).json({ error: 'restreint' });
      const mod = Gr ? fn => modifierGroupe(Gr, fn) : modifier;
      return res.status(200).json(await mod(joueurs => {
        const cles = Object.keys(joueurs).filter(c => c === nom || norm(joueurs[c].l || '') === nom);
        if (cles.length !== 1) return { fin: () => ({ ok: true, reinitialise: false, trouves: cles.length }) };
        if (SB) {
          const bt = joueurs[cles[0]][SB.cle], avant = bt ? { seance: o.seance, airs: bt.t.length, lances: bt.r.length, scelles: bt.r.filter(x => x.c !== undefined).length, sans: bt.r.filter(x => x.c === -1).length, justes: justesBlind(bt) } : null;
          if (o.essai || !bt) return { fin: () => ({ ok: true, reinitialise: false, avant }) };
          delete joueurs[cles[0]][SB.cle];
          return { ok: () => ({ ok: true, reinitialise: true, avant }) };
        }
        const j = joueurs[cles[0]], L = Object.keys(j.l2 || {}).filter(k => k === String(n) || k.startsWith(n + '-'));
        const avant = { r: j.r[n] || null, libres: Object.fromEntries(L.map(k => [k, j.l2[k]])), lancees: Object.keys(j.r) };
        if (o.essai) return { fin: () => ({ ok: true, reinitialise: false, avant }) };
        if (o.tentative !== undefined) { // une seule tentative rendue : porte à un jeu, rang à partir de 1 ; le reste de la porte ne bouge pas
          const E = j.r[n] && Array.isArray(j.r[n].e) ? j.r[n].e : null, i = o.tentative;
          if (!E || !Number.isInteger(i) || i < 1 || i > E.length) return { fin: () => ({ ok: true, reinitialise: false, avant }) };
          E.splice(i - 1, 1);
          return { ok: () => ({ ok: true, reinitialise: true, tentative: i, avant }) };
        }
        delete j.r[n];
        for (const k of L) delete j.l2[k];
        if (j.ce) delete j.ce[n];
        return { ok: () => ({ ok: true, reinitialise: true, avant }) };
      }));
    }
    // Handicap au blind test (administration ; demande du pharmacien, 25 décembre) : `handicapBlind: { joueur, cap, essai }`.
    // joueur : pseudo ou nom de liste du groupe principal (une fiche qui compte aussi dans le groupe restreint y porte le même
    // handicap) ; cap : 1 ou 2, le palier le plus haut qu'il peut gagner, 0 pour le lever ; essai : true pour relire sans rien
    // changer. Vaut pour ses séances jouées (points recalculés à la lecture) comme pour celles à venir. Rend ses points par séance.
    if (admin && b.handicapBlind && typeof b.handicapBlind === 'object') {
      const o = b.handicapBlind, nom = norm(String(o.joueur || '').trim().replace(/’/g, "'")), XB = blindDe(B);
      if (!nom || !XB || ![0, 1, 2].includes(o.cap)) return res.status(400).json({ error: 'handicapBlind' });
      return res.status(200).json(await modifier(joueurs => {
        const cles = Object.keys(joueurs).filter(c => c === nom || norm(joueurs[c].l || '') === nom);
        if (cles.length !== 1) return { fin: () => ({ ok: true, handicap: false, trouves: cles.length }) };
        const j = joueurs[cles[0]], SS = seancesBlind(XB), pts = () => SS.map(S => (j[S.cle] ? [S.n, ptsSeanceBlind(XB, S, j[S.cle]), possibleBlind(XB, S, j[S.cle].h)] : [S.n, null, possibleBlind(XB, S, j.hb)]));
        const avant = { cap: j.hb || 0, seances: pts() };
        if (o.essai) return { fin: () => ({ ok: true, handicap: false, avant }) };
        if (o.cap) j.hb = o.cap; else delete j.hb;
        for (const S of SS) if (j[S.cle]) { if (o.cap) j[S.cle].h = o.cap; else delete j[S.cle].h; }
        return { ok: () => ({ ok: true, handicap: true, avant, apres: { cap: j.hb || 0, seances: pts() } }) };
      }));
    }
    // Diagnostic du magasin (administration, lecture seule) : l'étiquette du fichier des joueurs vue par l'API et par la lecture.
    if (admin && b.diag === 'magasin') {
      const blob = require('@vercel/blob'), o = {};
      try { const h = await blob.head(FILE); o.head = { etag: h.etag, size: h.size, uploadedAt: h.uploadedAt, cacheControl: h.cacheControl }; } catch (e) { o.head = { erreur: String(e && e.message) }; }
      for (const [nom, opt] of [['get', { access: 'private', useCache: false }], ['getIdentity', { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } }]]) {
        try { const r = await blob.get(FILE, opt); const t = r && r.stream ? await new Response(r.stream).text() : ''; o[nom] = r ? { statut: r.statusCode, etag: r.blob.etag, octets: Buffer.byteLength(t), joueurs: (() => { try { return Object.keys(JSON.parse(t)).length; } catch (e) { return null; } })(), entetes: Object.fromEntries(['etag', 'content-encoding', 'content-length', 'cache-control', 'age', 'x-vercel-cache', 'last-modified', 'vary'].map(k => [k, r.headers.get(k)])) } : null; } catch (e) { o[nom] = { erreur: String(e && e.message) }; }
      }
      return res.status(200).json({ ok: true, diag: o });
    }
    // Liste des participants : l'administration la remplace (tableau de noms) ou la relit ("lire").
    // Un nom : 2 à 40 caractères, lettres, espaces, points, apostrophes et traits d'union ; pas de doublon.
    if (admin && b.participants !== undefined) {
      if (b.participants !== 'lire') {
        const N = Array.isArray(b.participants) ? b.participants.map(x => (typeof x === 'string' ? propre(x) : '')) : null;
        if (!N || N.length > MAX_LISTE || N.some(x => !NOM_LISTE.test(x)) || new Set(N.map(norm)).size !== N.length) return res.status(400).json({ error: 'participants' });
        await ecrireListe(N, (await lireFichierListe()).hors.filter(x => N.some(y => norm(y) === norm(x))));
      }
      const liste = await lireListe(), { joueurs } = await lire();
      const pris = Object.keys(joueurs).filter(c => joueurs[c].l).map(c => ({ nom: joueurs[c].l, pseudo: joueurs[c].p }));
      return res.status(200).json({ ok: true, participants: liste, pris, horsListe: Object.keys(joueurs).filter(c => !joueurs[c].l).map(c => joueurs[c].p) });
    }
    // Hors enquête : l'administration donne les noms de la liste qui connaissent la solution (tableau, vide pour n'en garder
    // aucun), ou relit ("lire"). Les fiches déjà créées sont marquées aussitôt (`hx`), les autres le seront à leur création.
    if (admin && b.horsEnquete !== undefined) {
      const F = await lireFichierListe();
      if (b.horsEnquete !== 'lire') {
        const H = Array.isArray(b.horsEnquete) ? b.horsEnquete.map(x => dansListe(F.noms, x)) : null;
        if (!H || H.some(x => !x) || new Set(H.map(norm)).size !== H.length) return res.status(400).json({ error: 'horsEnquete' });
        await ecrireListe(F.noms, H); F.hors = H;
        const dedans = j => Boolean(j.l) && H.some(x => norm(x) === norm(j.l));
        await modifier(joueurs => {
          if (!Object.values(joueurs).some(j => Boolean(j.hx) !== dedans(j))) return { fin: () => null };
          for (const j of Object.values(joueurs)) { if (dedans(j)) j.hx = 1; else delete j.hx; }
          return { ok: () => null };
        });
      }
      const { joueurs } = await lire();
      return res.status(200).json({ ok: true, horsEnquete: F.hors, fiches: Object.values(joueurs).filter(j => j.hx).map(j => ({ nom: j.l, pseudo: j.p })) });
    }
    // Groupe restreint (voir _restreint.js) : l'administration le définit ({ code, noms, aussi }), le relit ("lire"), le
    // supprime ("effacer" : son code ne vaut plus rien, ses fiches restent dans leur fichier) ou y retire une fiche
    // ({ retirer: pseudo }). code : 4 à 64 lettres, chiffres ou traits d'union, distinct du code d'équipe et du code
    // d'administration ; noms : la liste du groupe ; aussi : des noms de la liste principale dont la fiche compte aussi dans le groupe.
    if (admin && b.restreint !== undefined) {
      const x = b.restreint;
      if (x === 'effacer') await Restreint.ecrire(null);
      else if (x && typeof x === 'object' && typeof x.retirer === 'string') {
        const G0 = await Restreint.lire(), cle = norm(x.retirer.trim().replace(/’/g, "'"));
        if (!G0) return res.status(404).json({ error: 'restreint' });
        const r = await modifierGroupe(G0, J => (!J[cle] || estAussi(G0, J[cle].l) ? { fin: () => false } : (delete J[cle], { ok: () => true })));
        if (!r) return res.status(404).json({ error: 'fiche' });
      } else if (x !== 'lire') {
        const code = x && typeof x.code === 'string' ? x.code.trim() : '', principale = (await lireFichierListe()).noms;
        const N = x && Array.isArray(x.noms) ? x.noms.map(y => (typeof y === 'string' ? propre(y) : '')) : null;
        const A = x && x.aussi !== undefined ? (Array.isArray(x.aussi) ? x.aussi.map(y => dansListe(principale, y)) : null) : [];
        const tous = N && A ? N.concat(A.map(y => y || '')) : null;
        if (!/^[\p{L}\p{N}-]{4,64}$/u.test(code) || codeOk(code, process.env.VOTE_CODE) || codeOk(code, process.env.ADMIN_CODE)
          || !tous || !N.length || N.length > 30 || N.some(y => !NOM_LISTE.test(y)) || A.some(y => !y) || new Set(tous.map(norm)).size !== tous.length) return res.status(400).json({ error: 'restreint' });
        const doublons = N.filter(y => dansListe(principale, y)); // un nom du groupe déjà dans la liste principale : à lever d'abord
        if (doublons.length) return res.status(400).json({ error: 'doublon', doublons });
        await Restreint.ecrire({ code, noms: N, aussi: A });
      }
      const G0 = await Restreint.lire();
      if (!G0) return res.status(200).json({ ok: true, restreint: null });
      const { joueurs } = await lireGroupe(G0);
      return res.status(200).json({ ok: true, restreint: G0, fiches: Object.values(joueurs).map(j => ({ nom: j.l, pseudo: j.p })), classement: classement({ ...B, groupe: true }, joueurs, jour) });
    }
    // Film de clôture : l'administration le dépose (MP4 en base64), le retire ("effacer") ou en relit la taille ("lire").
    if (admin && b.film !== undefined) {
      if (b.film === 'effacer') await put(FILE_FILM, '', { access: 'private', contentType: 'video/mp4', allowOverwrite: true });
      else if (b.film !== 'lire') {
        const octets = typeof b.film === 'string' && /^[A-Za-z0-9+/=]+$/.test(b.film) ? Buffer.from(b.film, 'base64') : null;
        if (!octets || octets.length < 1024 || octets.length > MAX_FILM || octets.slice(4, 8).toString('latin1') !== 'ftyp') return res.status(400).json({ error: 'film' });
        await put(FILE_FILM, octets, { access: 'private', contentType: 'video/mp4', allowOverwrite: true });
      }
      const f = await lireFilm();
      return res.status(200).json({ ok: true, film: f ? f.length : 0 });
    }
    if (admin && typeof b.effacerDevise === 'string') {
      // Modération : l'administration efface une devise proposée par un membre (toutes les voix qui la portent).
      const c = norm(propre(b.effacerDevise));
      return res.status(200).json(await modifier(joueurs => {
        const L = Object.keys(joueurs).filter(x => typeof joueurs[x].d === 'string' && norm(joueurs[x].d) === c);
        if (!L.length) return { fin: () => ({ ok: true, efface: 0 }) };
        L.forEach(x => { delete joueurs[x].d; });
        return { ok: () => ({ ok: true, efface: L.length }) };
      }));
    }
    // Modération : l'administration efface un nom de brigade proposé par un membre (toutes les voix qui le portent).
    if (admin && typeof b.effacerTitre === 'string') {
      const c = norm(propre(b.effacerTitre));
      return res.status(200).json(await modifier(joueurs => {
        const L = Object.keys(joueurs).filter(x => typeof joueurs[x].n === 'string' && norm(joueurs[x].n) === c);
        if (!L.length) return { fin: () => ({ ok: true, efface: 0 }) };
        L.forEach(x => { delete joueurs[x].n; });
        return { ok: () => ({ ok: true, efface: L.length }) };
      }));
    }
    // Relecture du film par l'administration, à toute date.
    if (admin && !equipe && b.action === 'film') {
      const f = await lireFilm();
      if (!f) return res.status(404).json({ error: 'film' });
      return res.status(200).json(b.tete ? { film: true, octets: f.length } : { film: f.toString('base64'), type: 'video/mp4' });
    }
    // Code d'administration seul : relecture des 25 portes, solutions comprises. Rien ne s'enregistre.
    if (!equipe && !G) {
      const { joueurs } = await lire();
      return res.status(200).json({ relecture: true, jour, portes: B.portes.map(q => vue(q, etatDe(q.n, jour), null, true, maintenant)), total: 0, classement: classement(B, joueurs, jour), enquete: reservoir ? { titre: reservoir.titre, tirage: true, fiches: reservoir.fiches, amorces: reservoir.amorces, reservoir: reservoir.reservoir } : B.enquete ? vueEnquete(B.enquete, joueurs, null, jour, true) : undefined });
    }

    if (G && b.action === 'brigade') return res.status(403).json({ error: 'groupe' }); // groupe restreint : pas de brigade
    // La liste des participants, pour le menu déroulant de l'entrée : elle ne sort qu'ici, avec le code d'équipe.
    if (b.action === 'liste') return res.status(200).json({ liste: (await lireListe()).slice().sort((x, y) => x.localeCompare(y, 'fr')) });
    // Airs de Noël pour les grelots de l'habillage des 24 et 25 décembre (noel.js ; accord direct du pharmacien, 21 décembre,
    // qui a retenu « tous les airs de Noël » en connaissance de la limite : un joueur qui n'a pas fini ses séances de blind
    // test peut les entendre avant de jouer). Lecture seule, avec le code, ces deux jours seulement : les notes, le tempo et
    // le timbre des airs marqués `g: 1`, dans l'ordre de la banque, jamais un titre.
    if (b.action === 'noel') {
      const X = blindDe(B);
      if (!X) return res.status(404).json({ error: 'blind' });
      if (jour !== 24 && jour !== 25) return res.status(403).json({ error: jour < 24 ? 'avenir' : 'close' });
      return res.status(200).json({ noel: X.airs.filter(x => x.g).map(x => ({ notes: x.n, tempo: x.bpm || 100, timbre: x.timbre || undefined })) });
    }
    // Entrée par un nom de la liste : la fiche déjà créée sous ce nom, ou l'invitation à la créer (`nouveau`).
    if (b.action === 'entrer') {
      const nom = dansListe(await lireListe(), b.nom);
      if (!nom) return res.status(400).json({ error: 'nom' });
      const { joueurs } = await lire(), c = Object.keys(joueurs).find(x => joueurs[x].l && norm(joueurs[x].l) === norm(nom));
      if (c) return res.status(200).json(etat(B, joueurs, c, jour, maintenant, b.detail === true));
      if (G && estAussi(G, nom)) return res.status(403).json({ error: 'principal' }); // sa fiche se crée d'abord avec le code d'équipe
      const mot = nom.split(/[ .]/)[0], libre = mot.length >= 2 && mot.length <= 24 && PRENOM.test(mot) && !joueurs[norm(mot)];
      return res.status(200).json({ ...etat(B, joueurs, null, jour, maintenant), nouveau: true, nom, suggestion: libre ? mot : '' });
    }
    // Sans prénom : le calendrier et le classement, sans fiche personnelle.
    if (b.prenom === undefined) return res.status(200).json(etat(B, (await lire()).joueurs, null, jour, maintenant, b.detail === true));
    const prenom = typeof b.prenom === 'string' ? b.prenom.trim().replace(/’/g, "'") : '';
    if (prenom.length < 2 || prenom.length > 24 || !PRENOM.test(prenom)) return res.status(400).json({ error: 'prenom' });
    const cle = norm(prenom);
    // Fiche d'identification : l'avatar choisi par le joueur (liste fermée), la brigade tirée par le serveur, une fois pour toutes.
    if (b.action === 'profil') {
      // Sous scellé jusqu'au 26 novembre : ni fiche ni tirage avant.
      if (ficheFermee(jour, maintenant)) return res.status(403).json({ error: 'scellee' });
      if (!avatarOk(b.avatar)) return res.status(400).json({ error: 'avatar' });
      // Avec `nom` : la fiche est créée pour ce nom de la liste, qui ne peut être pris qu'une fois ; `prenom` est le pseudo choisi.
      const nom = b.nom === undefined ? undefined : dansListe(await lireListe(), b.nom);
      if (b.nom !== undefined && !nom) return res.status(400).json({ error: 'nom' });
      const fermee = !nom && !admin && (await lireListe()).length > 0;
      const hors = !G && Boolean(nom) && (await lireFichierListe()).hors.some(x => norm(x) === norm(nom));
      const s = await modifier(joueurs => {
        if (nom) {
          const c = Object.keys(joueurs).find(x => joueurs[x].l && norm(joueurs[x].l) === norm(nom));
          if (c && c !== cle) return { fin: () => ({ code: 409, corps: { error: 'nom' } }) };      // ce nom a déjà sa fiche, sous un autre pseudo
          if (!c && joueurs[cle]) return { fin: () => ({ code: 409, corps: { error: 'pris' } }) }; // ce pseudo est porté par un autre joueur
          if (!c && G && estAussi(G, nom)) return { fin: () => ({ code: 403, corps: { error: 'principal' } }) }; // fiche principale d'abord
        }
        if (!joueurs[cle]) {
          if (fermee) return { fin: () => ({ code: 403, corps: { error: 'liste' } }) };
          if (Object.keys(joueurs).length >= MAX_JOUEURS) return { fin: () => ({ code: 403, corps: { error: 'complet' } }) };
          joueurs[cle] = { p: prenom, t: maintenant, r: {} };
          if (nom) joueurs[cle].l = nom;
          if (hors) joueurs[cle].hx = 1;
        }
        const j = joueurs[cle];
        j.a = b.avatar.slice();
        if (j.b === undefined && !G) j.b = tirer(joueurs);
        return { ok: J => ({ code: 200, corps: { ok: true, ...etat(B, J, cle, jour, maintenant) } }) };
      });
      return res.status(s.code).json(s.corps);
    }
    // Changement de pseudo : la fiche entière (réponses, avatar, brigade, voix) suit le joueur sous son nouveau nom.
    // Refusé si un autre joueur porte déjà ce nom. Le prénom envoyé reste l'ancien : c'est lui qui désigne la fiche.
    if (b.action === 'renommer') {
      if (ficheFermee(jour, maintenant)) return res.status(403).json({ error: 'scellee' });
      const neuf = typeof b.pseudo === 'string' ? b.pseudo.trim().replace(/’/g, "'") : '';
      if (neuf.length < 2 || neuf.length > 24 || !PRENOM.test(neuf)) return res.status(400).json({ error: 'pseudo' });
      const cle2 = norm(neuf), P = G ? null : await pseudosGroupe();
      const s = await modifier(joueurs => {
        const j = joueurs[cle];
        if (!j) return { fin: () => ({ code: 403, corps: { error: 'profil' } }) };
        if (G && estAussi(G, j.l)) return { fin: () => ({ code: 403, corps: { error: 'principal' } }) }; // fiche principale : pseudo changé avec le code d'équipe
        if (cle2 !== cle && (joueurs[cle2] || (P && estAussi(P.G, j.l) && P.cles.has(cle2)))) return { fin: () => ({ code: 409, corps: { error: 'pris' } }) };
        delete joueurs[cle];
        j.p = neuf;
        joueurs[cle2] = j;
        return { ok: J => ({ code: 200, corps: { ok: true, ...etat(B, J, cle2, jour, maintenant) } }) };
      });
      return res.status(s.code).json(s.corps);
    }
    // Voix d'un membre pour le nom, l'emblème, la devise et le jeu emblème de sa brigade : ouvert du 26 novembre au 10 décembre, modifiable d'ici là.
    if (b.action === 'brigade') {
      if (ficheFermee(jour, maintenant) || jour > CHOIX_FIN) return res.status(403).json({ error: ficheFermee(jour, maintenant) ? 'scellee' : 'fige' });
      const d = typeof b.devise === 'string' ? propre(b.devise) : b.devise, g = typeof b.jeu === 'string' ? b.jeu.trim() : b.jeu;
      const ti = typeof b.titre === 'string' ? propre(b.titre) : b.titre, em = b.embleme;
      if (d === undefined && g === undefined && ti === undefined && em === undefined) return res.status(400).json({ error: 'choix' });
      if (ti !== undefined && !titreOk(ti)) return res.status(400).json({ error: 'titre' });
      if (em !== undefined && !(Number.isInteger(em) && em >= 0 && em < NB_EMBLEMES)) return res.status(400).json({ error: 'embleme' });
      if (d !== undefined && !deviseOk(d)) return res.status(400).json({ error: 'devise' });
      if (g !== undefined && (typeof g !== 'string' || !g || g.length > 80 || /[\u0000-\u001f<>]/.test(g))) return res.status(400).json({ error: 'jeu' });
      const s = await modifier(joueurs => {
        const j = joueurs[cle];
        if (!j || j.b === undefined) return { fin: () => ({ code: 403, corps: { error: 'profil' } }) };
        if (d !== undefined) j.d = d;
        if (g !== undefined) j.g = g;
        if (ti !== undefined) j.n = ti;
        if (em !== undefined) j.e = em;
        return { ok: J => ({ code: 200, corps: { ok: true, ...etat(B, J, cle, jour, maintenant) } }) };
      });
      return res.status(s.code).json(s.corps);
    }
    // Réponse d'un membre à une énigme de l'enquête : une seule, définitive. Rien ne dit si elle est juste avant la clôture.
    // Gouttes du sapin ouvertes par le joueur (le sapin les retient dans le navigateur, la page les déclare ici).
    // Bilan de conformité de la goutte du 18 (demande du pharmacien, 18 décembre) : le sapin envoie les réponses du test « quel
    // joueur êtes-vous ? », le serveur les garde (champ `bl` du joueur ; réponse scellée, une seule fois : 409 `deja` ensuite) et en tire le profil avec la règle
    // de la page (réponse majoritaire, à égalité le premier profil). Hors points ; répartition servie dans l'état (`bilan`).
    if (b.action === 'bilan') {
      const R = b.rep;
      if (!Array.isArray(R) || R.length !== BILAN_Q || R.some(x => !Number.isInteger(x) || x < 0 || x > 2)) return res.status(400).json({ error: 'bilan' });
      if (jour < BILAN_JOUR) return res.status(403).json({ error: 'avenir' });
      const s = await modifier(joueurs => {
        const j = joueurs[cle];
        if (!j) return { fin: J => ({ code: 200, corps: etat(B, J, cle, jour, maintenant) }) };
        if (profilBilan(j.bl) >= 0) return { fin: J => ({ code: 409, corps: Object.assign({ error: 'deja' }, etat(B, J, cle, jour, maintenant)) }) }; // scellé : une seule fois
        j.bl = R.slice();
        return { ok: J => ({ code: 200, corps: etat(B, J, cle, jour, maintenant) }) };
      });
      return res.status(s.code).json(s.corps);
    }
    if (b.action === 'sapin') {
      const L = Array.isArray(b.jours) ? [...new Set(b.jours)] : null;
      if (!L || !L.length || L.length > 25 || L.some(n => !Number.isInteger(n) || n < 1 || n > 25)) return res.status(400).json({ error: 'jours' });
      const s = await modifier(joueurs => {
        const j = joueurs[cle], N = L.filter(n => n <= jour && !(j && j.s && j.s[n]));
        if (!j || !N.length) return { fin: J => ({ code: 200, corps: etat(B, J, cle, jour, maintenant) }) };
        for (const n of N) (j.s || (j.s = {}))[n] = 1;
        return { ok: J => ({ code: 200, corps: etat(B, J, cle, jour, maintenant) }) };
      });
      return res.status(s.code).json(s.corps);
    }
    if (b.action === 'enquete') {
      const c = B.enquete && Number.isInteger(b.k) ? B.enquete.enigmes.find(x => x.k === b.k) : null;
      if (!c) return res.status(400).json({ error: 'enigme' });
      const e = etatEnq(c, jour);
      if (e !== 'ouverte') return res.status(403).json({ error: e === 'avenir' ? 'scellee' : 'close' });
      const v = typeof b.reponse === 'string' ? b.reponse.trim() : b.reponse;
      const cats = c.saisie === 'trio' ? [...new Set((B.enquete.fiches || []).map(f => f.cat))] : [];
      if (c.saisie === 'trio' ? !(Array.isArray(v) && v.length === cats.length && v.every((id, i) => B.enquete.fiches.some(f => f.id === id && f.cat === cats[i]))) : c.saisie === 'choix' ? !(Number.isInteger(v) && v >= 0 && v < c.options.length) : !(typeof v === 'string' && normRep(v) && v.length <= 80 && !/[\u0000-\u001f<>]/.test(v))) return res.status(400).json({ error: 'reponse' });
      const s = await modifier(joueurs => {
        const j = joueurs[cle], vu = J => etat(B, J, cle, jour, maintenant);
        if (!j || (j.b === undefined && !G)) return { fin: () => ({ code: 403, corps: { error: 'profil' } }) };
        if (j.x && j.x[c.k]) return { fin: J => ({ code: 409, corps: { error: 'deja', ...vu(J) } }) };
        (j.x || (j.x = {}))[c.k] = { v, t: maintenant };
        return { ok: J => ({ code: 200, corps: { ok: true, ...vu(J) } }) };
      });
      return res.status(s.code).json(s.corps);
    }
    // Film de clôture : rien avant le dénouement (toutes les énigmes du dernier jour closes). `tete` : seulement s'il existe.
    if (b.action === 'film') {
      const E = B.enquete;
      if (!E || jour <= finDenouement(E)) return res.status(403).json({ error: 'scellee' });
      const f = await lireFilm();
      if (!f) return res.status(404).json({ error: 'film' });
      return res.status(200).json(b.tete ? { film: true, octets: f.length } : { film: f.toString('base64'), type: 'video/mp4' });
    }
    if (b.action === 'tampon') {
      // Poser, changer ou retirer son tampon sur une fiche (t : 'h', 'c' ou rien), dès la fiche de suivi et jusqu'au dénouement.
      const E = B.enquete, f = E && E.fiches && typeof b.id === 'string' ? E.fiches.find(x => x.id === b.id) : null;
      if (!f || !(b.t === 'h' || b.t === 'c' || b.t === null || b.t === undefined)) return res.status(400).json({ error: 'fiche' });
      if (etatJ2(Math.max(...E.enigmes.map(c => finEnq(c))) - DELAI_ENQ, jour) === 'close') return res.status(403).json({ error: 'close' });
      const s = await modifier(joueurs => {
        const j = joueurs[cle], vu = J => etat(B, J, cle, jour, maintenant);
        if (!j || (j.b === undefined && !G)) return { fin: () => ({ code: 403, corps: { error: 'profil' } }) };
        const V = vueEnquete(E, joueurs, cle, jour);
        if (!V || !V.fiches) return { fin: () => ({ code: 403, corps: { error: 'scellee' } }) };
        const T = Object.assign({}, j.tp); if (b.t) T[f.id] = b.t; else delete T[f.id];
        if (Object.keys(T).length) j.tp = T; else delete j.tp;
        return { ok: J => ({ code: 200, corps: { ok: true, ...vu(J) } }) };
      });
      return res.status(s.code).json(s.corps);
    }
    // Casse-tête sur plan du sapin : lecture du dépôt du joueur, ou dépôt unique de sa pose (voir CASSE).
    if (b.action === 'casse') {
      const id = typeof b.grille === 'string' && Object.prototype.hasOwnProperty.call(CASSE, b.grille) ? b.grille : null;
      if (!id) return res.status(400).json({ error: 'grille' });
      if (b.pose === undefined) return res.status(200).json({ casse: vueCasse(id, (await lire()).joueurs[cle], jour) });
      const pose = poseCasse(id, b.pose), n = CASSE[id].n, e = etatDe(n, jour);
      if (!pose) return res.status(400).json({ error: 'pose' });
      if (e !== 'ouverte' && !tardif(n, jour)) return res.status(403).json({ error: e === 'avenir' ? 'scellee' : 'close' });
      const s = await modifier(joueurs => {
        const j = joueurs[cle], refus = (code, error) => ({ fin: () => ({ code, corps: { error, casse: vueCasse(id, j, jour) } }) });
        if (!j || (j.b === undefined && !G)) return refus(403, 'profil');
        if (!handler.sansVerrou && !(j.s && j.s[n])) return refus(403, 'sapin');
        if (j.ct && j.ct[id]) return refus(409, 'deja');
        if (CASSE[id].apres && !(j.ct && j.ct[CASSE[id].apres])) return refus(403, 'chaine'); // la précédente doit être déposée, juste ou fausse (demande du pharmacien, 13 décembre ; d'abord : juste)
        (j.ct || (j.ct = {}))[id] = { p: pose, t: maintenant };
        return { ok: J => ({ code: 200, corps: { ok: true, casse: vueCasse(id, J[cle], jour) } }) };
      });
      return res.status(s.code).json(s.corps);
    }
    // Blind test de la goutte du 24 : lecture, lancement du chrono d'un air, réponse scellée (voir blindDe).
    if (b.action === 'blind') {
      const X = blindDe(B);
      if (!X) return res.status(404).json({ error: 'blind' });
      const SS = seancesBlind(X), S = SS[b.seance === undefined ? 0 : b.seance - 1]; // `seance` : 1 (le 24, par défaut), 2 (le 25), 3 (le 21, ajoutée le 16 décembre) ou 4 (le 23, ajoutée le 17)
      if (!S) return res.status(400).json({ error: 'seance' });
      if (!b.lancer && b.rep === undefined) return res.status(200).json({ blind: vueBlind(B, (await lire()).joueurs[cle], jour, maintenant, S) });
      if (b.rep !== undefined && !(Number.isInteger(b.rep) && b.rep >= -1 && b.rep <= 3)) return res.status(400).json({ error: 'reponse' });
      const e = etatSeance(S.n, jour);
      if (e !== 'ouverte') return res.status(403).json({ error: e === 'avenir' ? 'avenir' : 'close', blind: vueBlind(B, (await lire()).joueurs[cle], jour, maintenant, S) });
      const s = await modifier(joueurs => {
        const j = joueurs[cle], refus = (code, error) => ({ fin: () => ({ code, corps: { error, blind: vueBlind(B, j, jour, maintenant, S) } }) });
        const rendu = (code, error) => ({ ok: J => ({ code, corps: Object.assign(error ? { error } : { ok: true }, { blind: vueBlind(B, J[cle], jour, maintenant, S) }) }) });
        if (!j || (j.b === undefined && !G)) return refus(403, 'profil');
        if (!handler.sansVerrou && !(j.s && j.s[S.n])) return refus(403, 'sapin');
        const bt = j[S.cle] || (j[S.cle] = tirerBlind(X, S, SS.filter(x => x !== S && j[x.cle]).flatMap(x => j[x.cle].t), SS.filter(x => x !== S && j[x.cle]).flatMap(x => j[x.cle].o.flat()), SS.filter(x => x !== S && !j[x.cle]).reduce((r, x) => { const n = Number.isInteger(x.noel) ? Math.min(x.noel, x.nb) : 0; r[1] += n; r[0] += x.nb - n; return r; }, { 0: 0, 1: 0 })));
        if (j.hb > 0 && !bt.h) bt.h = j.hb;
        echoirBlind(X, bt, maintenant);
        const k = bt.r.length, cours = k && bt.r[k - 1].c === undefined ? bt.r[k - 1] : null;
        if (b.rep === undefined) { // lancer : l'air en cours, sinon le suivant
          if (!cours) { if (k >= S.nb) return rendu(409, 'fini'); bt.r.push({ d: maintenant }); }
          return rendu(200);
        }
        if (!cours) return rendu(k >= S.nb ? 409 : 403, k >= S.nb ? 'fini' : 'delai');
        cours.c = b.rep; cours.v = maintenant;
        return rendu(200);
      });
      return res.status(s.code).json(s.corps);
    }
    if (b.n === undefined) return res.status(200).json(etat(B, (await lire()).joueurs, cle, jour, maintenant, b.detail === true));

    // Action sur une porte ouverte.
    const q = Number.isInteger(b.n) ? B.portes[b.n - 1] : null;
    if (!q) return res.status(400).json({ error: 'porte' });
    const e = etatDe(q.n, jour);
    if (e !== 'ouverte' && !prolongee(q, jour)) return res.status(403).json({ error: e === 'avenir' ? 'scellee' : 'close' });
    const vu = J => etat(B, J, cle, jour, maintenant);
    const refus = (code, error) => ({ fin: J => ({ code, corps: { error, ...vu(J) } }) });
    let sortie;

    // Porte à plusieurs épreuves : le joueur choisit celle qu'il veut faire (`i`, rang à partir de 0). Rien n'est lancé ; le choix
    // ne marque pas la porte comme lancée. Refusé pendant le chrono d'une question (elle doit être scellée d'abord).
    if (b.action === 'epreuve') {
      if (q.type !== 'duo' || !Number.isInteger(b.i) || b.i < 0 || b.i >= q.jeux.length) return res.status(400).json({ error: 'porte' });
      sortie = await modifier(joueurs => {
        const j = joueurs[cle];
        if (!j || (j.b === undefined && !G)) return refus(403, 'profil');
        const g = (j.r[q.n] && j.r[q.n].g) || [];
        const chrono = q.jeux.some((c, y) => estQuiz(c) && g[y] && (g[y].q || []).some((a, z) => a && a.v === undefined && (maintenant - a.d) / 1000 < c.questions[z].duree));
        if (chrono) return refus(409, 'chrono');
        if (elemFini(q.jeux[b.i], g[b.i], maintenant, e === 'close')) return refus(409, 'essais');
        (j.ce || (j.ce = {}))[q.n] = b.i;
        return { ok: J => ({ code: 200, corps: { ok: true, ...vu(J) } }) };
      });
      return res.status(sortie.code).json(sortie.corps);
    }

    // Essai libre d'un jeu d'adresse (entraînement, hors classement) : compté par joueur et par jeu, NB_LIBRES au plus,
    // quel que soit l'appareil. Rien d'autre n'est gardé : ni note, ni durée.
    if (b.action === 'libre') {
      if (q.type !== 'jeu' && q.type !== 'duo') return res.status(400).json({ error: 'porte' });
      sortie = await modifier(joueurs => {
        const j = joueurs[cle];
        if (!j || (j.b === undefined && !G)) return refus(403, 'profil');
        const v = verrou(B, j, q.n, jour);
        if (v) return refus(403, v.verrou);
        const x = q.type === 'duo' ? Math.min(rangDuo(q, j.r[q.n] || { g: [] }, maintenant, e === 'close', (j.ce || {})[q.n]), q.jeux.length - 1) : 0;
        if (q.type === 'duo' && estQuiz(q.jeux[x])) return { fin: () => ({ code: 400, corps: { error: 'porte' } }) }; // porte mixte : pas d'essai sur les questions
        const k = q.n + (q.type === 'duo' ? '-' + (x + 1) : ''); // même clé que la page : porte, et rang du jeu dans une finale
        if (((j.l2 || {})[k] || 0) >= NB_LIBRES) return refus(409, 'libres');
        (j.l2 || (j.l2 = {}))[k] = ((j.l2 || {})[k] || 0) + 1;
        return { ok: J => ({ code: 200, corps: { ok: true, ...vu(J) } }) };
      });
      return res.status(sortie.code).json(sortie.corps);
    }

    if (b.action === 'ouvrir') {
      // Lancement du chrono d'une question, ou d'une tentative de jeu.
      let jeton;
      const fermee = !admin && (await lireListe()).length > 0;
      sortie = await modifier(joueurs => {
        const v = verrou(B, joueurs[cle], q.n, jour);
        if (v) return refus(403, v.verrou);
        if (!joueurs[cle]) {
          if (fermee) return refus(403, 'liste');
          if (Object.keys(joueurs).length >= MAX_JOUEURS) return { fin: () => ({ code: 403, corps: { error: 'complet' } }) };
          joueurs[cle] = { p: prenom, t: maintenant, r: {} };
        }
        const j = joueurs[cle];
        if (j.b === undefined && !G) j.b = tirer(joueurs); // inscrit sans passer par la fiche, ou d'avant les brigades
        if (q.type === 'jeu') {
          const r = j.r[q.n] || (j.r[q.n] = { e: [] });
          if (r.e.length >= nbT(q)) return refus(409, 'essais');
          jeton = crypto.randomBytes(8).toString('hex');
          r.e.push({ d: maintenant, k: jeton });
        } else if (q.type === 'duo') {
          const r = j.r[q.n] || (j.r[q.n] = { g: [] });
          const k = rangDuo(q, r, maintenant, e === 'close', (j.ce || {})[q.n]);
          if (k >= q.jeux.length) return refus(409, 'essais');
          const c = q.jeux[k];
          if (estQuiz(c)) { // porte mixte : la question en cours de sa case, comme une porte quiz
            const g = r.g[k] || (r.g[k] = { q: [] }), i = rangQuiz(c, g, maintenant);
            if (g.q[i]) return { fin: J => ({ code: 200, corps: { ok: true, dejaLance: true, ...vu(J) } }) }; // chrono déjà parti : il continue
            g.q[i] = { d: maintenant };
            return { ok: J => ({ code: 200, corps: { ok: true, ...vu(J) } }) };
          }
          jeton = crypto.randomBytes(8).toString('hex');
          (r.g[k] || (r.g[k] = { e: [] })).e.push({ d: maintenant, k: jeton });
        } else if (q.type === 'quiz') {
          const r = j.r[q.n] || (j.r[q.n] = { q: [] });
          const k = rangQuiz(q, r, maintenant);
          if (k >= q.questions.length) return refus(409, 'essais');
          if (r.q[k]) return { fin: J => ({ code: 200, corps: { ok: true, dejaLance: true, ...vu(J) } }) }; // chrono déjà parti : il continue
          r.q[k] = { d: maintenant };
        } else {
          if (j.r[q.n]) return { fin: J => ({ code: 200, corps: { ok: true, dejaLance: true, ...vu(J) } }) }; // chrono déjà parti : il continue
          j.r[q.n] = { d: maintenant };
        }
        return { ok: J => ({ code: 200, corps: { ok: true, jeton, ...vu(J) } }) };
      });
    } else if (q.type === 'duo' && b.reponse !== undefined) {
      // Porte mixte : réponse à la question en cours de sa case (`i` de 1 à 5). La case ferme à J+DELAI, même prolongée.
      const v = b.reponse, i = b.i;
      if (e !== 'ouverte') return res.status(403).json({ error: 'close' });
      if (!Number.isInteger(i) || i < 1 || !Number.isInteger(v) || v < 0) return res.status(400).json({ error: 'reponse' });
      sortie = await modifier(joueurs => {
        const g = (joueurs[cle] && joueurs[cle].r[q.n] && joueurs[cle].r[q.n].g) || [];
        let x = -1;
        for (let y = q.jeux.length - 1; y >= 0 && x < 0; y--) if (estQuiz(q.jeux[y]) && g[y] && g[y].q && g[y].q[i - 1]) x = y; // la case la plus avancée qui a lancé cette question
        if (x < 0) return refus(403, 'nondemarre');
        const c = q.jeux[x].questions[i - 1], a = g[x].q[i - 1];
        if (!c || v > (c.type === 'qcm' ? c.options.length - 1 : 100)) return { fin: () => ({ code: 400, corps: { error: 'reponse' } }) };
        if (a.v !== undefined) return refus(409, 'deja');
        if ((maintenant - a.d) / 1000 > c.duree + GRACE) return refus(403, 'delai');
        a.v = v; a.t = maintenant;
        return { ok: J => ({ code: 200, corps: { ok: true, ...vu(J) } }) };
      });
    } else if (q.type === 'jeu' || q.type === 'duo') {
      // Note d'une tentative de jeu, calculée par le navigateur. Dans une porte à plusieurs jeux, le jeton dit de quel jeu il s'agit.
      if (!Number.isInteger(b.score) || b.score < 0 || b.score > 10 || typeof b.jeton !== 'string') return res.status(400).json({ error: 'reponse' });
      if (b.brut !== undefined && (!Number.isInteger(b.brut) || b.brut < 0)) return res.status(400).json({ error: 'reponse' });
      sortie = await modifier(joueurs => {
        const r = joueurs[cle] && joueurs[cle].r[q.n];
        const G = !r ? [] : q.type === 'duo' ? r.g : [r];
        const i = G.findIndex(g => g && g.e && g.e.some(x => x.k === b.jeton));
        const c = q.type === 'duo' ? q.jeux[i] : q, a = i < 0 ? null : G[i].e.find(x => x.k === b.jeton);
        if (!a) return refus(403, 'nondemarre');
        if (b.brut !== undefined && b.brut > (PLAFOND[c.jeu] || 0)) return { fin: () => ({ code: 400, corps: { error: 'reponse' } }) };
        if (a.s !== undefined) return refus(409, 'deja');
        const dt = (maintenant - a.d) / 1000;
        if (dt < JEU_MIN || dt > c.duree + (JEU_MARGE_DE[c.jeu] || JEU_MARGE)) return refus(403, 'delai');
        a.s = b.score; a.t = maintenant;
        if (b.brut !== undefined) a.b = b.brut;
        return { ok: J => ({ code: 200, corps: { ok: true, ...vu(J) } }) };
      });
    } else if (q.type === 'quiz') {
      // Réponse à la question en cours d'une case de cinq : `i` dit à laquelle elle s'adresse (de 1 à 5).
      const v = b.reponse, i = b.i;
      if (!Number.isInteger(i) || i < 1 || i > q.questions.length) return res.status(400).json({ error: 'reponse' });
      const c = q.questions[i - 1];
      if (!Number.isInteger(v) || v < 0 || v > (c.type === 'qcm' ? c.options.length - 1 : 100)) return res.status(400).json({ error: 'reponse' });
      sortie = await modifier(joueurs => {
        const r = joueurs[cle] && joueurs[cle].r[q.n];
        const a = r && r.q && r.q[i - 1];
        if (!a) return refus(403, 'nondemarre');
        if (a.v !== undefined) return refus(409, 'deja');
        if ((maintenant - a.d) / 1000 > c.duree + GRACE) return refus(403, 'delai');
        a.v = v; a.t = maintenant;
        return { ok: J => ({ code: 200, corps: { ok: true, ...vu(J) } }) };
      });
    } else {
      // Réponse à une question, chrono en cours.
      const v = b.reponse;
      if (!Number.isInteger(v) || v < 0 || v > (q.type === 'qcm' ? q.options.length - 1 : 100)) return res.status(400).json({ error: 'reponse' });
      sortie = await modifier(joueurs => {
        const r = joueurs[cle] && joueurs[cle].r[q.n];
        if (!r) return refus(403, 'nondemarre');
        if (r.v !== undefined) return refus(409, 'deja');
        if ((maintenant - r.d) / 1000 > q.duree + GRACE) return refus(403, 'delai');
        r.v = v; r.t = maintenant;
        return { ok: J => ({ code: 200, corps: { ok: true, ...vu(J) } }) };
      });
    }
    return res.status(sortie.code).json(sortie.corps);
  } catch (e) {
    console.error('enigme', e);
    return res.status(500).json({ error: 'serveur' });
  }
}
handler.maintenant = () => new Date(); // remplaçable par le banc d'essai
handler.bareme = n => { if (Number.isInteger(n) && n >= 1) BAREME = n; return BAREME; }; // les bancs écrits pour 10 points par porte le règlent ainsi
handler.delai = n => { if (Number.isInteger(n) && n >= 0) { DELAI = n; FIN_MIN = 0; FIN_JEUX = 0; RETENUE = null; FIN_PORTE = {}; FIN_SEANCE = {}; } return DELAI; };
handler.finSeance = t => { if (t && typeof t === 'object') FIN_SEANCE = t; return FIN_SEANCE; }; // clôtures propres à certaines séances de blind test ({ jour: dernier jour })
handler.finPorte = t => { if (t && typeof t === 'object') FIN_PORTE = t; return FIN_PORTE; }; // clôtures propres à certaines portes ({ porte: dernier jour }) // les bancs écrits pour J+2 le règlent ainsi (sans prolongation)
handler.tentatives = (t, l) => { if (Number.isInteger(t) && t >= 0) TENT = t; if (Number.isInteger(l) && l >= 0) NB_LIBRES = l; return [TENT, NB_LIBRES]; }; // les bancs écrits pour deux tentatives et deux essais libres le règlent ainsi
handler.finJeux = n => { if (Number.isInteger(n) && n >= 0) FIN_JEUX = n; return FIN_JEUX; }; // dernier jour des jeux d'adresse et des casse-tête ; 0 : pas de prolongation
handler.retenue = r => { RETENUE = r && Number.isInteger(r.jour) && Number.isInteger(r.heure) ? { jour: r.jour, heure: r.heure } : null; return RETENUE; }; // pour les bancs
handler.casse = { CASSE, solutionCasse }; // pour les bancs
// Tableau de bord (api/stats.js, demande du pharmacien, 21 décembre) : relevé du Pharmadoku et du blind test d'une fiche,
// sans titre, sans note de musique et sans pose. `ct` : par grille, [heure du dépôt, 1 juste ou 0] ; `bt` : par jour de séance,
// [premier lancement, airs scellés, airs de la séance, reconnus, [paliers 3, 2, 1], points, plafond, temps des réponses (s), sans réponse].
// `statsEpreuves` : les grilles par séance (jour, points) et les séances de blind test (jour, airs, plafond).
handler.statsReleve = j => {
  const ct = {}, bt = {};
  if (!j || typeof j !== 'object') return { ct, bt };
  for (const id of Object.keys(CASSE)) if (j.ct && j.ct[id]) { let ok = 0; try { ok = justeCasse(id, j) ? 1 : 0; } catch (e) { /* pose illisible */ } ct[id] = [Number.isFinite(j.ct[id].t) ? j.ct[id].t : null, ok]; }
  const X = blindDe(banque());
  for (const S of X ? seancesBlind(X) : []) {
    const b = j[S.cle];
    if (!b || !Array.isArray(b.r) || !b.r.length || !Array.isArray(b.t) || !Array.isArray(b.o)) continue;
    const faits = b.r.map((r, i) => [r, i]).filter(x => x[0] && x[0].c !== undefined);
    const pal = faits.map(([r, i]) => (justeBlind(b, i) ? palierBlind(X, r, b.h) : 0));
    bt[S.n] = [Number.isFinite(b.r[0].d) ? b.r[0].d : null, faits.length, S.nb, pal.filter(x => x > 0).length, [3, 2, 1].map(k => pal.filter(x => x === k).length), ptsSeanceBlind(X, S, b), maxBlind(X, S),
      faits.filter(([r]) => r.c >= 0 && Number.isFinite(r.v) && Number.isFinite(r.d)).map(([r]) => Math.round(tempsBlind(X, r) * 10) / 10), faits.filter(([r]) => !(r.c >= 0)).length];
  }
  return { ct, bt };
};
handler.statsEpreuves = () => {
  const X = blindDe(banque());
  return { casse: Object.keys(CASSE).map(id => [id, CASSE[id].n, CASSE[id].pts]), blind: (X ? seancesBlind(X) : []).map(S => [S.n, S.nb, maxBlind(X, S)]).sort((a, b) => a[0] - b[0]) };
};
handler.tirerBlind = tirerBlind; handler.seancesBlind = seancesBlind; // pour les bancs
handler.composer = composer; // pour le contrôle de la banque (outils/banque.js)
module.exports = handler;
handler.aideServie = aideServie;
