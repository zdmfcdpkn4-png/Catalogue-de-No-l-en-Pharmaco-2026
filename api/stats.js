// Tableau de bord de fréquentation : réservé à l'administration (code ADMIN_CODE, vérifié ici à chaque demande).
// Deux usages :
//  1. Lecture des statistiques ({ admin, action: 'stats', profil: { code, prenom } }) : code d'administration et profil de
//     l'administrateur connecté (variable ADMIN_JOUEUR : son nom dans la liste), vérifiés ici. Données détaillées par jour, filtrées par période et par
//     groupe dans la page, à partir de ce que le magasin garde déjà (enigme.json : fiches et parties ; participants.json : la
//     liste ; votes.json : le palmarès ; groupe restreint s'il est configuré : restreint.json, enigme-restreint.json,
//     votes-restreint.json), et du journal des connexions s'il est allumé. Rien n'est écrit. Les statistiques nominatives
//     ne sortent qu'avec le code d'administration.
//  2. Journal des connexions ({ code, prenom?, journal: [...] }), envoyé par stats.js en temps réel : à chaque connexion et à
//     la première ouverture d'un module dans la journée (décision du 29 novembre, après le passage en Vercel Pro).
//     ÉTEINT PAR DÉFAUT : sans la variable STATS_JOURNAL=1, la demande est refusée poliment sans aucune lecture ni écriture
//     du magasin.
//     Allumé, il garde un seul fichier, frequentation.json : par jour, pour chaque joueur identifié sur l'appareil, son nombre
//     de connexions, les modules ouverts (oui ou non), le type d'appareil (téléphone ou ordinateur) et l'heure de sa
//     dernière activité, et ce qu'il a fait de la banderole de rappel (rappel.js : vue à l'écran, déroulée, étiquette suivie ;
//     champ rp, demande du pharmacien du 7 décembre) ; sans joueur identifié, des compteurs anonymes ; les heures de
//     connexion, toujours sans nom.
//     Ni adresse IP, ni empreinte du navigateur, ni outil tiers.
// Le module peut manquer ou tomber en panne sans rien changer aux pages des joueurs.
const crypto = require('crypto');
const { get, put } = require('@vercel/blob');
const Restreint = require('./_restreint.js');

const FILE_JOUEURS = 'enigme.json', FILE_LISTE = 'participants.json', FILE_VOTES = 'votes.json', FILE_JOURNAL = 'frequentation.json';
// Pharmadoku et blind test (demande du pharmacien, 21 décembre) : ajoutés en fin de liste, les compteurs anonymes déjà gardés
// étant rangés par rang de module.
const MODULES = ['catalogue', 'sapin', 'pharmacogames', 'enquete', 'palmares', 'podcast', 'pharmadoku', 'blind', 'arcade']; // arcade : la salle d'arcade, à partir du 6 janvier 2027 (demande du pharmacien, 30 décembre)
// Banderole de rappel (rappel.js), joueur identifié seulement : vue à l'écran, déroulée, étiquette suivie (goutte, porte,
// carnet de brigade, vote de la Hype). Oui ou non par jour, comme les modules.
const RAPPEL = ['vu', 'ouvert', 'goutte', 'porte', 'brigade', 'hype'];
// Vote de la Hype (stats.js, demande du pharmacien du 22 décembre), joueur identifié seulement : usage de la centrifugeuse
// (affiche de l'accueil vue, fenêtre ouverte, flacons manipulés, bulletin détaillé déplié) et voie de chaque vote
// enregistré (fenêtre de l'accueil, centrifugeuse du palmarès, bulletin détaillé, fiche du catalogue, retrait).
const VOTE = ['affiche', 'fenetre', 'tourne', 'detail', 'v-fen', 'v-cen', 'v-bul', 'v-fic', 'retrait', 'vu'];
const PRENOM = /^\p{L}+(?:[-']\p{L}+)*$/u;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;

const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const digest = s => crypto.createHash('sha256').update(s).digest();
const codeOk = (c, attendu) =>
  typeof c === 'string' && c.length <= 64 && Boolean(attendu) &&
  crypto.timingSafeEqual(digest(norm(c.trim())), digest(norm(attendu.trim())));
const stockage = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const journalAllume = () => process.env.STATS_JOURNAL === '1';

const PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
const HEURE = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' });
const jourDe = t => PARIS.format(new Date(t));
const heureDe = t => Number(HEURE.format(new Date(t)));
const ecart = (a, b) => Math.round((Date.UTC(...b.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0))) - Date.UTC(...a.split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0)))) / 864e5);

// Lecture sans cache ni compression (même réglage que api/enigme.js : l'étiquette doit rester « forte » pour écrire ensuite).
const LECTURE = { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } };
const etiquette = e => (typeof e === 'string' ? e.replace(/^W\//, '') : e);
async function lireJson(nom, defaut) {
  const r = await get(nom, LECTURE);
  if (!r || r.statusCode !== 200) return { o: defaut, etag: null };
  try { return { o: JSON.parse(await new Response(r.stream).text()), etag: etiquette(r.blob.etag) }; } catch (e) { return { o: defaut, etag: null }; }
}

// Toutes les heures datées d'une fiche de joueur : inscription, départs et réponses des portes, réponses de l'enquête.
function instants(j) {
  const T = [];
  const ajoute = x => { if (x && Number.isFinite(x.d)) T.push(x.d); if (x && Number.isFinite(x.t)) T.push(x.t); };
  for (const r of Object.values(j.r || {})) {
    if (!r || typeof r !== 'object') continue;
    ajoute(r);
    (r.e || []).forEach(ajoute);
    (r.q || []).forEach(ajoute);
    (r.g || []).forEach(g => g && (g.e || []).concat(g.q || []).forEach(ajoute));
  }
  for (const x of Object.values(j.x || {})) ajoute(x);
  // Pharmadoku (heure de chaque dépôt) et blind test (lancement et scellé de chaque air) : demande du 21 décembre.
  for (const x of Object.values(j.ct || {})) if (x && Number.isFinite(x.t)) T.push(x.t);
  for (const k of Object.keys(j)) if (/^bt\d*$/.test(k) && j[k] && Array.isArray(j[k].r)) j[k].r.forEach(r => { if (r && Number.isFinite(r.d)) T.push(r.d); if (r && Number.isFinite(r.v)) T.push(r.v); });
  return T;
}
// Porte double : la finale du 25 (deux jeux) ou une porte mixte (cinq questions puis un jeu ; demande du 14 décembre : elle était
// libellée « Finale » et ses questions n'étaient pas comptées). Toute porte double autre que la 25 est mixte, même jouée jeu d'abord.
const typeDe = (r, n) => (!r ? '' : r.e ? 'jeu' : r.g ? (Number(n) === 25 && !r.g.some(g => g && g.q) ? 'duo' : 'mixte') : r.q ? 'quiz' : 'question');
const meilleure = E => { const S = (E || []).map(a => a && a.s).filter(Number.isFinite); return S.length ? Math.max(...S) : null; };
const duree = x => (x && Number.isFinite(x.d) && Number.isFinite(x.t) && x.t >= x.d ? Math.round((x.t - x.d) / 100) / 10 : null);

// Une fiche, détaillée pour que la page filtre elle-même par période : actions par jour et par heure (ah, « jour|heure »),
// portes lancées (premier départ, type, meilleure note de jeu, durées de réponse aux questions), gouttes (sans date),
// essais libres (sans date), connexions du journal par jour (cx). Tout est calculé sur les fichiers déjà lus.
// Relevé du Pharmadoku et du blind test (api/enigme.js, qui seul sait juger une grille et lire les paliers) : sans lui, rien.
let releve = null;
const releveDe = j => { try { releve = releve || require('./enigme.js'); return releve.statsReleve(j); } catch (e) { return { ct: {}, bt: {} }; } };
const epreuves = () => { try { releve = releve || require('./enigme.js'); return releve.statsEpreuves(); } catch (e) { return { casse: [], blind: [] }; } };
function fiche(cle, j, cx) {
  const ah = {}, portes = {}, R = releveDe(j);
  for (const t of instants(j)) { const k = jourDe(t) + '|' + heureDe(t); ah[k] = (ah[k] || 0) + 1; }
  for (const [n, r] of Object.entries(j.r || {})) {
    if (!r || typeof r !== 'object') continue;
    const type = typeDe(r, n), D = [r.d, ...(r.e || []).map(a => a && a.d), ...(r.q || []).map(a => a && a.d), ...(r.g || []).flatMap(g => (g ? (g.e || []).concat(g.q || []) : []).map(a => a && a.d))].filter(Number.isFinite);
    const notes = type === 'jeu' ? [meilleure(r.e)] : type === 'duo' || type === 'mixte' ? (r.g || []).map(g => g && g.e && meilleure(g.e)) : [];
    const N = notes.filter(Number.isFinite);
    const durees = type === 'question' ? [duree(r)] : type === 'quiz' ? (r.q || []).map(duree) : type === 'mixte' ? (r.g || []).flatMap(g => (g && g.q || []).map(duree)) : [];
    portes[n] = [D.length ? Math.min(...D) : null, type, N.length ? Math.round(10 * N.reduce((a, x) => a + x, 0) / N.length) / 10 : null, durees.filter(Number.isFinite)];
  }
  return {
    cle, nom: j.l || j.p || cle, pseudo: j.p || '', liste: Boolean(j.l), b: Number.isInteger(j.b) ? j.b : null,
    a: Array.isArray(j.a) && j.a.every(Number.isInteger) ? j.a : null, // avatar, pour le dessin du meeple
    inscrit: Number.isFinite(j.t) ? j.t : null, ah, portes,
    gouttes: Object.keys(j.s || {}).map(Number).filter(n => n >= 1 && n <= 25),
    libres: Object.fromEntries(Object.entries(j.l2 || {}).filter(([, v]) => Number.isInteger(v))),
    cx: cx || {}, ct: R.ct, bt: R.bt,
  };
}
// Connexions du journal par joueur et par jour, pour une des cartes du journal (j : groupe principal, r : groupe restreint).
function connexions(journal, carte) {
  const P = {};
  if (!journal || typeof journal !== 'object') return P;
  for (const d of Object.keys(journal).filter(x => JOUR.test(x))) {
    for (const [cle, x] of Object.entries((journal[d] || {})[carte] || {})) (P[cle] || (P[cle] = {}))[d] = [x.c || 0, (x.m || []).filter(m => MODULES.includes(m)), x.a || '', (x.rp || []).filter(v => RAPPEL.includes(v)), (x.vc || []).filter(v => VOTE.includes(v))];
  }
  return P;
}
const unir = (A, B) => { const O = Object.assign({}, A); for (const [d, x] of Object.entries(B || {})) O[d] = O[d] ? [O[d][0] + x[0], MODULES.filter(m => O[d][1].includes(m) || x[1].includes(m)), [...new Set((O[d][2] + x[2]).split(''))].join(''), RAPPEL.filter(v => O[d][3].includes(v) || x[3].includes(v)), VOTE.filter(v => (O[d][4] || []).includes(v) || (x[4] || []).includes(v))] : x; return O; };
// Administrateur (an : son nom de liste normalisé) : sa fiche est marquée (admin), avec l'heure de son vote (va) et sa
// présence dans la liste (la), pour que la page puisse le sortir des statistiques (case « Compter mon profil »).
function groupe(joueurs, noms, votes, cx, an) {
  const F = Object.keys(joueurs).map(cle => fiche(cle, joueurs[cle] || {}, cx(cle)));
  if (an) F.forEach(f => { if (f.liste && norm(f.nom.trim()) === an) f.admin = true; });
  const pris = new Set(F.filter(f => f.liste).map(f => norm(f.nom)));
  const N = (noms || []).filter(x => typeof x === 'string');
  // Vote : rangé sous le nom choisi dans la liste (api/votes.js) ; repéré par sa clé ou par le nom qu'il porte.
  const vA = an ? Object.entries(votes || {}).find(([k, v]) => v && (k === an || (typeof v.p === 'string' && norm(v.p.trim()) === an))) : null;
  const va = vA && Number.isFinite(vA[1].t) ? vA[1].t : null;
  return {
    liste: N.length, joueurs: F,
    nonInscrits: N.filter(x => !pris.has(norm(x))).sort((a, b) => a.localeCompare(b, 'fr')),
    votes: Object.values(votes || {}).map(v => v && v.t).filter(Number.isFinite),
    // Bulletins sans nom : heure du dernier dépôt, nombre de médailles, plus grande Hype désignée, origine du dernier dépôt.
    bul: Object.values(votes || {}).filter(v => v && Number.isFinite(v.t)).map(v => [v.t, Object.keys(v.c || {}).length || (v.g ? 1 : 0), v.g ? 1 : 0, typeof v.o === 'string' ? v.o : '']),
    va, la: Boolean(an) && N.some(x => norm(x.trim()) === an),
  };
}

// Salle d'arcade : chiffres d'équipe seulement (règle du pharmacien, 30 décembre). Le module « arcade » est retiré des visites de
// chaque joueur et rendu en totaux par jour : [joueurs, sur téléphone, sur ordinateur].
function sansArcade(joueurs, compte = () => true) {
  const T = {};
  for (const f of joueurs) f.cx = Object.fromEntries(Object.entries(f.cx).map(([d, x]) => {
    if (!x[1].includes('arcade')) return [d, x];
    if (compte(f)) { const y = T[d] || (T[d] = [0, 0, 0]); y[0]++; if (x[2].includes('t')) y[1]++; if (x[2].includes('o')) y[2]++; }
    return [d, [x[0], x[1].filter(m => m !== 'arcade'), ...x.slice(2)]];
  }));
  return T;
}

function calculer({ joueurs, liste, votes, journal, restreint, joueursR, votesR, admin }, auj) {
  const an = admin ? norm(String(admin).trim()) : '';
  const J = connexions(journal, 'j'), Jr = connexions(journal, 'r');
  const sortie = { auj, epreuves: epreuves(), journal: { allume: journalAllume() }, groupes: { principal: groupe(joueurs, liste, votes, cle => J[cle], an) } };
  sortie.groupes.principal.arc = sansArcade(sortie.groupes.principal.joueurs);
  // Groupe restreint : ses fiches, plus celles de la liste principale qui y comptent aussi (même fiche, comme api/enigme.js).
  if (restreint) {
    const aussi = c => Boolean(joueurs[c].l) && restreint.aussi.some(x => norm(x) === norm(joueurs[c].l));
    const F = Object.assign({}, joueursR);
    for (const c of Object.keys(joueurs)) if (aussi(c) && !F[c]) F[c] = joueurs[c];
    const G = groupe(F, restreint.noms.concat(restreint.aussi), votesR, cle => (joueursR[cle] ? Jr[cle] : unir(J[cle], Jr[cle])), an);
    G.joueurs.forEach(f => { f.b = null; f.aussi = !joueursR[f.cle] || undefined; }); // pas de brigade dans ce groupe
    G.arc = sansArcade(G.joueurs, f => !f.aussi); // une fiche commune aux deux groupes compte au principal
    G.aussi = restreint.aussi.length; // noms de la liste principale comptés dans les deux listes
    sortie.groupes.restreint = G;
  }
  // Journal : ce qui n'est rattaché à personne (appareils sans joueur identifié, heures de connexion), par jour.
  if (journal && typeof journal === 'object') {
    sortie.journal.jours = Object.keys(journal).filter(x => JOUR.test(x)).sort().map(d => {
      const e = journal[d] || {}, an = e.an || {};
      return { d, an: { c: an.c || 0, m: MODULES.map((m, i) => (an.m || [])[i] || 0), a: [(an.a || [])[0] || 0, (an.a || [])[1] || 0] }, hs: Array.isArray(e.hs) ? e.hs : new Array(24).fill(0) };
    });
  }
  return sortie;
}

// Fusion d'un rapport d'appareil dans le journal (temps réel : l'appareil envoie l'état de sa journée et ce qui a changé
// depuis son dernier envoi réussi). Joueur identifié : idempotent (maximum des connexions, union des modules et des
// appareils, dernière activité la plus tardive). Appareil sans joueur identifié et heures de connexion : seuls les
// changements sont additionnés (dc nouvelles connexions, dm modules ouverts pour la première fois du jour, dh nouvelles
// heures, n première fois du jour pour cet appareil).
function fusionner(journal, cle, R, carte) {
  for (const r of R) {
    const e = journal[r.j] || (journal[r.j] = {});
    if (cle) {
      const J = e[carte] || (e[carte] = {}), x = J[cle] || (J[cle] = { c: 0, m: [], a: '', h: 0 });
      x.c = Math.max(x.c, r.c);
      x.m = MODULES.filter(m => x.m.includes(m) || r.m.includes(m));
      x.a = ['t', 'o'].filter(a => x.a.includes(a) || r.a === a).join('');
      x.h = Math.max(x.h || 0, r.h || 0);
      if (r.rp.length || x.rp) x.rp = RAPPEL.filter(v => (x.rp || []).includes(v) || r.rp.includes(v));
      if (r.vc.length || x.vc) x.vc = VOTE.filter(v => (x.vc || []).includes(v) || r.vc.includes(v));
    } else {
      const an = e.an || (e.an = { c: 0, m: MODULES.map(() => 0), a: [0, 0] });
      an.c += r.dc;
      MODULES.forEach((m, i) => { if (r.dm.includes(m)) an.m[i] = (an.m[i] || 0) + 1; });
      if (r.n) an.a[r.a === 't' ? 0 : 1]++;
    }
    if (r.dh.length) {
      const hs = e.hs || (e.hs = new Array(24).fill(0));
      r.dh.forEach(h => { hs[h]++; });
    }
  }
}

// Contrôle d'un rapport : au plus 8 journées, des dix derniers jours, valeurs bornées.
function rapports(L, auj) {
  if (!Array.isArray(L) || !L.length || L.length > 8) return null;
  const R = [];
  const heures = v => (Array.isArray(v) ? [...new Set(v.filter(h => Number.isInteger(h) && h >= 0 && h < 24))] : []);
  const modules = v => (Array.isArray(v) ? MODULES.filter(x => v.includes(x)) : []);
  for (const r of L) {
    if (!r || typeof r !== 'object' || typeof r.j !== 'string' || !JOUR.test(r.j)) return null;
    const ec = ecart(r.j, auj);
    if (ec < 0 || ec > 10) continue; // trop ancien ou dans le futur : ignoré
    const c = Number.isInteger(r.c) ? Math.min(Math.max(r.c, 1), 50) : 1;
    const dc = Number.isInteger(r.dc) ? Math.min(Math.max(r.dc, 0), 50) : 0;
    const h = Number.isFinite(r.h) && jourDe(r.h) === r.j ? r.h : 0;
    R.push({ j: r.j, c, m: modules(r.m), a: r.a === 't' ? 't' : 'o', h, dc, dm: modules(r.dm), dh: heures(r.dh), n: r.n === true, rp: Array.isArray(r.rp) ? RAPPEL.filter(x => r.rp.includes(x)) : [], vc: Array.isArray(r.vc) ? VOTE.filter(x => r.vc.includes(x)) : [] });
  }
  return R;
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json({ ready: Boolean(process.env.ADMIN_CODE && stockage()) });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'methode' });
  }
  let b = {};
  try { if (req.body && typeof req.body === 'object') b = req.body; } catch (e) { /* corps illisible */ }

  // Journal : éteint par défaut, sans toucher au magasin.
  if (b.journal !== undefined) {
    if (!journalAllume() || !stockage()) return res.status(200).json({ journal: false });
    // Code d'équipe : carte « j » du journal ; code du groupe restreint : carte « r » (ses pseudos peuvent recouper ceux du groupe principal).
    const carte = codeOk(b.code, process.env.VOTE_CODE) ? 'j' : (await Restreint.duCode(b.code)) ? 'r' : null;
    if (!carte) return res.status(401).json({ error: 'code' });
    const auj = PARIS.format(handler.maintenant());
    const R = rapports(b.journal, auj);
    if (!R) return res.status(400).json({ error: 'journal' });
    if (!R.length) return res.status(200).json({ journal: true, ok: true });
    let cle = null;
    if (b.prenom !== undefined) {
      const p = typeof b.prenom === 'string' ? b.prenom.trim().replace(/’/g, "'") : '';
      if (p.length < 2 || p.length > 24 || !PRENOM.test(p)) return res.status(400).json({ error: 'prenom' });
      cle = norm(p);
    }
    try {
      let echec;
      for (let essai = 0; essai < 8; essai++) {
        if (essai) await new Promise(r => setTimeout(r, Math.random() * 80 * essai));
        const { o, etag } = await lireJson(FILE_JOURNAL, {});
        fusionner(o, cle, R, carte);
        const opts = { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60 };
        try {
          await put(FILE_JOURNAL, JSON.stringify(o), etag ? { ...opts, ifMatch: etag } : { ...opts, allowOverwrite: false });
          return res.status(200).json({ journal: true, ok: true });
        } catch (e) { echec = e; }
      }
      throw echec;
    } catch (e) {
      console.error('stats journal', e);
      return res.status(500).json({ error: 'serveur' });
    }
  }

  // Lecture : code d'administration ET profil de l'administrateur connecté (décision du 30 novembre). Le profil est la fiche
  // du joueur mémorisé sur l'appareil ({ code, prenom } d'enigme.js) ; son nom de liste doit être celui de la variable
  // ADMIN_JOUEUR (jamais dans le dépôt). Le code reste exigé : se connecter à une fiche ne prouve pas l'identité.
  if (!process.env.ADMIN_CODE || !stockage()) return res.status(503).json({ error: 'indisponible' });
  if (!codeOk(b.admin, process.env.ADMIN_CODE)) return res.status(401).json({ error: 'code' });
  if (b.action !== 'stats') return res.status(400).json({ error: 'action' });
  const admin = String(process.env.ADMIN_JOUEUR || '').trim();
  if (!admin) return res.status(503).json({ error: 'profil-config' });
  const pr = b.profil && typeof b.profil === 'object' ? b.profil : {};
  const pseudo = typeof pr.prenom === 'string' ? pr.prenom.trim().replace(/’/g, "'") : '';
  if (pseudo.length < 2 || pseudo.length > 24 || !PRENOM.test(pseudo)) return res.status(403).json({ error: 'profil' });
  const carteP = codeOk(pr.code, process.env.VOTE_CODE) ? 'j' : (await Restreint.duCode(pr.code)) ? 'r' : null;
  if (!carteP) return res.status(403).json({ error: 'profil' });
  try {
    const lu = (nom, defaut) => lireJson(nom, defaut).then(x => x.o, () => defaut);
    const [J, L, V, F, G] = await Promise.all([
      lu(FILE_JOUEURS, {}), lu(FILE_LISTE, { noms: [] }), lu(FILE_VOTES, {}), journalAllume() ? lu(FILE_JOURNAL, {}) : null, Restreint.lire().catch(() => null),
    ]);
    // Groupe restreint : ses deux fichiers ne sont lus que s'il est configuré.
    const [JR, VR] = G ? await Promise.all([lu(Restreint.FILE_JOUEURS, {}), lu(Restreint.FILE_VOTES, {})]) : [{}, {}];
    const moi = (J || {})[norm(pseudo)] || (carteP === 'r' ? (JR || {})[norm(pseudo)] : null);
    if (!moi || typeof moi.l !== 'string' || norm(moi.l.trim()) !== norm(admin)) return res.status(403).json({ error: 'profil' });
    const noms = L && Array.isArray(L.noms) ? L.noms : [];
    return res.status(200).json(calculer({ joueurs: J || {}, liste: noms, votes: V || {}, journal: F, restreint: G, joueursR: JR || {}, votesR: VR || {}, admin }, PARIS.format(handler.maintenant())));
  } catch (e) {
    console.error('stats', e);
    return res.status(500).json({ error: 'serveur' });
  }
}
handler.maintenant = () => new Date(); // remplaçable par le banc d'essai
module.exports = handler;
