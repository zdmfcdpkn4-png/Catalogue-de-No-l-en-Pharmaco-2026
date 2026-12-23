// Vote du jeu favori de l'équipe.
// Un vote par prénom, enregistré dans un seul fichier JSON privé (Vercel Blob).
// Tout passe par le code d'équipe (variable VOTE_CODE) : lecture du classement, vote et retrait d'un vote.
// Groupe restreint (voir _restreint.js) : reconnu à son propre code, il vote dans son propre palmarès (votes-restreint.json),
// sur sa propre liste, et ne voit que celui-là ; le palmarès principal ne contient rien de lui.
// Liste fermée : si l'administration a chargé une liste de participants (participants.json, voir api/enigme.js), le vote
// n'est accepté que pour un prénom de cette liste, enregistré sous son orthographe (400 `liste` sinon), sauf avec le code
// d'administration (votes d'essai des contrôles). La liste ne sort qu'avec le code d'équipe. Les votes déjà là restent.
// Vote de la Hype (décisions du 30 novembre) : un bulletin par prénom. `c` : une médaille par catégorie du catalogue
// ({ E, F, I, X }, le jeu choisi dans chacune, une au moins) ; `g` : la plus grande Hype, toutes catégories, désignée
// parmi ses propres médaillés (400 `hype` si `g` n'est pas l'une des valeurs de `cats`). Un vote à l'ancien format
// ({ p, g, t }, sans `c`) reste lu : la page y voit la médaille de la catégorie du jeu et la plus grande Hype.
// Un bulletin envoyé remplace le précédent en entier ; sans champ `cats` (ancien format), les voix de catégorie déjà là
// sont gardées. Le serveur ne connaît pas le catalogue : c'est la page qui écarte un jeu rangé dans la mauvaise catégorie.
// Sans code (`public: true`) : les bulletins du palmarès principal réduits à leurs jeux ({ g, c }), sans prénom ni heure
// et rangés par contenu (rien de nominatif ne sort sans le code d'équipe) ; le groupe restreint n'y figure pas.
// Clôture : dernier jour de vote le 4 janvier 2027, avec la clôture totale du concours (report demandé par le pharmacien le 16 décembre ; d'abord le 23, puis le 25 décembre) (`FERME`), heure de Paris ; ensuite ni vote ni retrait (403 `close`).
// Évolution depuis la veille (demande du pharmacien, 1er décembre) : un bulletin modifié dans la journée garde son état de
// la veille (`av` : { g, c }, posé à sa première modification du jour, absent s'il est né aujourd'hui) ; les lectures rendent
// `hier`, les bulletins tels qu'ils étaient à minuit (heure de Paris), réduits à leurs jeux et rangés par contenu comme `b`.
// `av` ne sort jamais avec le bulletin. Un bulletin retiré dans la journée manque à `hier` (pas de trace gardée).
const crypto = require('crypto');
const { get, put } = require('@vercel/blob');
const Restreint = require('./_restreint.js');

const FILE = 'votes.json';
const MAX_VOTANTS = 300;
const PRENOM = /^\p{L}+(?:[-']\p{L}+)*$/u;

// Stockage connecté : par jeton (BLOB_READ_WRITE_TOKEN) ou, mode par défaut des connexions récentes, par OIDC (BLOB_STORE_ID).
const ready = () => Boolean(process.env.VOTE_CODE && (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID));
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const digest = s => crypto.createHash('sha256').update(s).digest();
const codeOk = c =>
  typeof c === 'string' && c.length <= 64 &&
  crypto.timingSafeEqual(digest(norm(c.trim())), digest(norm(process.env.VOTE_CODE.trim())));

// Étiquette de version du fichier : au-delà d'environ 1 Ko, le magasin sert le fichier compressé et son étiquette devient
// « faible » (W/"…"), que l'écriture conditionnelle refuse. On demande donc le fichier non compressé et on retire ce préfixe.
const LECTURE = { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } };
const etiquette = e => (typeof e === 'string' ? e.replace(/^W\//, '') : e);
async function readVotes(fichier = FILE) {
  const r = await get(fichier, LECTURE);
  if (!r || r.statusCode !== 200) return { votes: {}, etag: null };
  return { votes: JSON.parse(await new Response(r.stream).text()), etag: etiquette(r.blob.etag) };
}

// Écriture conditionnelle : refusée si le fichier a changé depuis la lecture (deux votes simultanés).
function writeVotes(votes, etag, fichier = FILE) {
  const opts = { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60 };
  return put(fichier, JSON.stringify(votes), etag ? { ...opts, ifMatch: etag } : { ...opts, allowOverwrite: false });
}

async function lireListe() {
  const r = await get('participants.json', { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200) return [];
  const o = JSON.parse(await new Response(r.stream).text());
  return Array.isArray(o.noms) ? o.noms.filter(x => typeof x === 'string') : [];
}

// Ouverture du vote : le 30 novembre 2026, heure de Paris (décision du pharmacien le 30 novembre au soir : on vote dès à présent,
// depuis les fiches du catalogue ; la pancarte du menu, elle, annonce le palmarès regroupé pour le 7 décembre). Avant, le classement se lit mais aucun vote n'est pris
// (403 `scellee`), sauf avec le code d'administration (votes d'essai). `maintenant` se remplace dans les bancs.
const OUVRE = '2026-11-30';
const FERME = '2027-01-04'; // dernier jour de vote : clos à minuit, le classement reste lisible
const CATS = ['E', 'F', 'I', 'X'];
const jeuOk = j => j.length <= 80 && !/[\u0000-\u001f]/.test(j);
const PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });

// Vote depuis la fiche d'un jeu du catalogue : le joueur identifié donne son pseudo (`joueur`), le serveur retrouve dans sa
// fiche des Pharmacogames le nom de la liste sous lequel son bulletin est rangé ; la lecture rend alors `mien` (son bulletin : { g, c }, ou rien), l'écriture et le retrait `moi` (ce nom). Groupe restreint : ses fiches, ou celle de la
// liste principale qui y compte aussi. Rien de plus ne sort du serveur que par le menu des noms.
async function nomDuJoueur(pseudo, G) {
  const lire = async f => { const r = await get(f, LECTURE); return r && r.statusCode === 200 ? JSON.parse(await new Response(r.stream).text()) : {}; };
  const cle = norm(pseudo), J = await lire('enigme.json');
  let j = J[cle];
  if (G) { const JR = await lire(Restreint.FILE_JOUEURS); j = JR[cle] || (j && typeof j.l === 'string' && G.aussi.some(x => norm(x) === norm(j.l)) ? j : null); }
  return j && typeof j.l === 'string' ? j.l.trim() : '';
}

const liste = votes => Object.values(votes).map(({ av, o, ...v }) => v).sort((a, b) => a.t - b.t);
const jourDe = t => PARIS.format(new Date(t));
const jeux = v => JSON.stringify({ g: v.g || undefined, c: v.c || undefined });
const anonymes = L => L.map(jeux).sort().map(x => JSON.parse(x)); // sans prénom ni heure, rangés par contenu
const veille = (votes, auj) => anonymes(Object.values(votes).map(v => (jourDe(v.t) < auj ? v : v.av)).filter(v => v && (v.g || v.c)));

const handler = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ready: ready() });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'methode' });
  }
  if (!ready()) return res.status(503).json({ error: 'indisponible' });

  let b = {};
  try { if (req.body && typeof req.body === 'object') b = req.body; } catch (e) { /* corps illisible */ }
  if (b.public === true && b.code === undefined) {
    try {
      // Les bulletins sans prénom ni heure, rangés par contenu (l'ordre de dépôt ne se lit pas).
      const V = (await readVotes()).votes, b2 = anonymes(Object.values(V)), auj = PARIS.format(handler.maintenant());
      return res.status(200).json({ public: true, n: b2.length, b: b2, hier: veille(V, auj), ouvre: auj < OUVRE ? OUVRE : undefined, ferme: FERME, clos: auj > FERME || undefined });
    } catch (e) {
      console.error('votes', e);
      return res.status(500).json({ error: 'serveur' });
    }
  }
  const G = !codeOk(b.code) ? await Restreint.duCode(b.code) : null; // groupe restreint : son palmarès, sa liste
  if (!codeOk(b.code) && !G) return res.status(401).json({ error: 'code' });
  const FV = G ? Restreint.FILE_VOTES : FILE;

  try {
    // Sans prénom : simple lecture du classement.
    const L = G ? Restreint.liste(G) : await lireListe();
    let moi = '';
    if (typeof b.joueur === 'string' && b.prenom === undefined) {
      const pj = b.joueur.trim().replace(/’/g, "'");
      moi = pj.length >= 2 && pj.length <= 24 && PRENOM.test(pj) ? await nomDuJoueur(pj, G) : '';
      if (!moi) return res.status(400).json({ error: 'joueur' });
      if (b.jeu !== undefined || b.cats !== undefined || b.retirer === true) b.prenom = moi;
    }
    if (b.prenom === undefined) { const V = (await readVotes(FV)).votes; return res.status(200).json({ votes: liste(V), hier: veille(V, PARIS.format(handler.maintenant())), mien: moi ? (v => (v ? { g: v.g || '', c: v.c || {} } : null))(V[norm(moi)]) : undefined, liste: L.slice().sort((x, y) => x.localeCompare(y, 'fr')), ouvre: PARIS.format(handler.maintenant()) < OUVRE ? OUVRE : undefined, ferme: FERME, clos: PARIS.format(handler.maintenant()) > FERME || undefined }); }

    let prenom = typeof b.prenom === 'string' ? b.prenom.trim().replace(/’/g, "'") : '';
    const jeu = typeof b.jeu === 'string' ? b.jeu.trim() : '';
    if (prenom.length < 2 || prenom.length > 24 || !PRENOM.test(prenom)) return res.status(400).json({ error: 'prenom' });
    const retrait = b.retirer === true; // retrait d'un vote : le jeu n'est pas demandé
    // Voix par catégorie : absentes (ancien format), ou un objet { E, F, I, X } dont chaque voix est facultative.
    let cats;
    if (!retrait && b.cats !== undefined) {
      if (!b.cats || typeof b.cats !== 'object' || Array.isArray(b.cats)) return res.status(400).json({ error: 'cats' });
      cats = {};
      for (const k of Object.keys(b.cats)) {
        const v = b.cats[k];
        if (!CATS.includes(k)) return res.status(400).json({ error: 'cats' });
        if (v === '' || v === null || v === undefined) continue;
        if (typeof v !== 'string' || !jeuOk(v.trim())) return res.status(400).json({ error: 'cats' });
        if (v.trim()) cats[k] = v.trim();
      }
    }
    if (!retrait && (jeu ? !jeuOk(jeu) : !(cats && Object.keys(cats).length))) return res.status(400).json({ error: 'jeu' });
    if (!retrait && cats && jeu && !Object.values(cats).includes(jeu)) return res.status(400).json({ error: 'hype' }); // la plus grande Hype se désigne parmi ses médaillés
    const cle = norm(prenom);
    const admin = !G && typeof b.admin === 'string' && Boolean(process.env.ADMIN_CODE) && crypto.timingSafeEqual(digest(norm(b.admin.trim())), digest(norm(process.env.ADMIN_CODE.trim())));
    if (!retrait && !admin && PARIS.format(handler.maintenant()) < OUVRE) return res.status(403).json({ error: 'scellee', ouvre: OUVRE });
    if (!admin && PARIS.format(handler.maintenant()) > FERME) return res.status(403).json({ error: 'close', ferme: FERME });
    if (!retrait && L.length && !admin) {
      const dans = L.find(x => norm(x) === cle);
      if (!dans) return res.status(400).json({ error: 'liste' });
      prenom = dans;
    }

    let echec;
    for (let essai = 0; essai < 12; essai++) {
      // Après un conflit, attente aléatoire croissante pour ne pas se heurter de nouveau aux mêmes votes.
      if (essai) await new Promise(r => setTimeout(r, Math.random() * 60 * essai));
      const { votes, etag } = await readVotes(FV);
      const ancien = votes[cle];
      if (retrait) {
        if (!ancien) return res.status(200).json({ ok: true, retire: false, votes: liste(votes), moi: moi ? prenom : undefined });
        delete votes[cle];
        try {
          await writeVotes(votes, etag, FV);
          return res.status(200).json({ ok: true, retire: true, votes: liste(votes), moi: moi ? prenom : undefined });
        } catch (e) {
          echec = e;
          continue;
        }
      }
      const c = cats === undefined ? ancien && ancien.c : Object.keys(cats).length ? cats : undefined;
      if (ancien && (ancien.g || '') === jeu && CATS.every(k => ((ancien.c || {})[k] || '') === ((c || {})[k] || ''))) return res.status(200).json({ ok: true, inchange: true, votes: liste(votes), moi: moi ? prenom : undefined });
      if (ancien && b.remplacer !== true) return res.status(409).json({ error: 'deja', prenom: ancien.p, jeu: ancien.g, cats: ancien.c });
      if (!ancien && Object.keys(votes).length >= MAX_VOTANTS) return res.status(403).json({ error: 'complet' });
      // État de la veille : le bulletin tel qu'il était à minuit, gardé à sa première modification du jour.
      const auj = PARIS.format(handler.maintenant()), av = !ancien ? undefined : jourDe(ancien.t) < auj ? { g: ancien.g, c: ancien.c } : ancien.av;
      votes[cle] = { p: prenom, g: jeu, t: handler.maintenant().getTime() };
      // Origine du dernier dépôt, pour le tableau de bord seulement (jamais rendue à la page) : fenêtre de l'accueil, centrifugeuse
      // du palmarès, ou autre (bulletin détaillé, fiche du catalogue).
      votes[cle].o = b.via === 'fen' || b.via === 'cen' ? b.via : 'aut';
      if (!jeu) delete votes[cle].g;
      if (c) votes[cle].c = c;
      if (av && (av.g || av.c)) votes[cle].av = JSON.parse(jeux(av));
      try {
        await writeVotes(votes, etag, FV);
        return res.status(200).json({ ok: true, remplace: Boolean(ancien), votes: liste(votes), moi: moi ? prenom : undefined });
      } catch (e) {
        echec = e; // un autre vote est passé entre la lecture et l'écriture : on relit et on recommence
      }
    }
    throw echec;
  } catch (e) {
    console.error('votes', e);
    return res.status(500).json({ error: 'serveur' });
  }
};
handler.maintenant = () => new Date();
module.exports = handler;
