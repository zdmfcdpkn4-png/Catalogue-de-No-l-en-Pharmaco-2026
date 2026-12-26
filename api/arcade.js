// Salle d'arcade des Pharmacogames (demandes du pharmacien, 23 décembre) : tableau commun des scores, à part du concours.
// Rien d'ici n'entre dans les points, le classement ni le palmarès : le magasin est un fichier séparé (arcade.json) et ce
// fichier ne fait que LIRE les fiches des joueurs (enigme.json, enigme-restreint.json) pour savoir qui joue.
// Contrat arrêté avec la session de la salle (en tête de jeux-carrousel.js) :
//   GET  -> 200 { t, g, c } : t, par jeu, vingt lignes au plus [initiales, score, niveau, médaille] ; g, grand chelem (dix
//           premiers : [initiales, points, bornes jouées]) ; c, championnat des coupes (dix premiers : [initiales, somme des
//           meilleurs totaux, coupes courues]). Ni nom ni pseudo. 403 `avenir` avant l'ouverture.
//   POST { code, prenom, jeu, score, niveau, initiales, medaille } -> 200 { t, g, c } : une entrée au tableau d'une borne ou
//           d'une coupe (jeu « coupe-<id> », niveau = circuit 1 à 3).
//   POST { action: "partie", code, prenom, jeu, score, niveau, duree, stats, initiales? } -> 200 { g } : une partie finie,
//           comptée dans les statistiques du joueur.
//   POST { action: "stats", code, prenom } -> 200 { s } : les statistiques du joueur connecté, lecture seule.
//   Refus : 401 `code` ; 403 `avenir` (avant le 6 janvier 2027, heure de Paris) ; 403 `joueur` (pas de fiche) ; 400 `jeu`,
//           `score`, `initiales`, `partie`.
// Qui joue : le code d'équipe ou celui du groupe restreint, et le pseudo d'une fiche existante. La salle est commune aux deux
// groupes ; une fiche du groupe restreint y est rangée à part (préfixe « r: »), pour qu'un même pseudo ne se confonde pas.
// Limites connues, acceptées : le score est calculé par la page (falsifiable par qui s'en donne la peine), et le code d'équipe
// avec un pseudo ne prouve pas l'identité. Seules les bornes sont gardées : multiple de 10, plafond par niveau, durée.
// Initiales : trois lettres ou chiffres ; une petite liste refusée (REFUS, complétée par l'administration), et l'administration
// peut effacer des initiales ou les lignes d'un joueur : POST { code: administration, effacer: { initiales } | { joueur, groupe },
// refuser: [...], lire: true }.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { get, put } = require('@vercel/blob');
const Restreint = require('./_restreint.js');

const FILE = 'arcade.json';
const OUVRE = '2027-01-06'; // la salle ouvre le 6 janvier, tous les jeux du concours clos ; l'annonce du 1er est une simple affiche
const NB = 20, NB_G = 10, SUR = 10, NIV_MAX = 30, DUREE_MAX = 7200, MAX_JOUEURS = 400;
const COMMUNES = ['mbr', 'mar', 'mor', 'mpl']; // niveaux médaillés, communs à toutes les bornes
const CIRCUITS = [9000, 24000, 52500]; // total d'une coupe au plus : 3, 4 et 5 épreuves
const REFUS = ['CON', 'CUL', 'PUT', 'BIT', 'SEX', 'NAZ', 'KKK', 'FDP', 'NTM', 'PED', 'ZOB', 'SUC', 'FUC', 'FUK', 'ASS', 'CUM', 'FAG', 'NIG'];
const INITIALES = /^[A-Z0-9]{3}$/, PRENOM = /^[\p{L}\p{N}][\p{L}\p{N} .'_-]{0,23}$/u;
const PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });

// Les bornes et les coupes se lisent dans les fichiers de la salle, pour qu'il n'y ait qu'une liste (arcade/donnees.js : champ
// `n` et clés de statistiques `st` ; arcade/coupe.js : champ `id` de COUPES). Fichiers joints à la fonction par vercel.json.
// S'ils manquaient au déploiement, le serveur accepterait tout nom bien formé plutôt que de refuser toute la salle.
const SALLE = (() => {
  const lire = f => fs.readFileSync(path.join(__dirname, '..', 'arcade', f), 'utf8');
  const o = { jeux: null, coupes: null };
  try { const w = {}; new Function('window', lire('donnees.js'))(w); if (Array.isArray(w.PharmacoArcadeJeux) && w.PharmacoArcadeJeux.length) o.jeux = new Map(w.PharmacoArcadeJeux.map(x => [x.n, (x.st || []).map(s => s.cle)])); } catch (e) { console.error('arcade : bornes illisibles', e && e.message); }
  try { const c = lire('coupe.js'), i = c.indexOf('const COUPES = ['), bloc = i < 0 ? '' : c.slice(i, c.indexOf('\n  ];', i)), ids = [...bloc.matchAll(/\bid: "([a-z]+)"/g)].map(m => m[1]); if (ids.length) o.coupes = new Set(ids); } catch (e) { console.error('arcade : coupes illisibles', e && e.message); }
  return o;
})();
const estBorne = n => (SALLE.jeux ? SALLE.jeux.has(n) : /^[a-z]{3,20}$/.test(n));
const estCoupe = n => /^coupe-[a-z]{3,20}$/.test(n) && (SALLE.coupes ? SALLE.coupes.has(n.slice(6)) : true);
const clesDe = n => COMMUNES.concat(SALLE.jeux && SALLE.jeux.get(n) ? SALLE.jeux.get(n) : []);
const plafond = (jeu, niveau) => (jeu.startsWith('coupe-') ? CIRCUITS[niveau - 1] : 3000 * (niveau + niveau * (niveau - 1) / 4)); // somme de 3000 x (1 + n/2), n de 0 à niveau - 1

const ready = () => Boolean(process.env.VOTE_CODE && (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID));
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const digest = s => crypto.createHash('sha256').update(s).digest();
const memeCode = (c, attendu) => typeof c === 'string' && c.length <= 64 && typeof attendu === 'string' && Boolean(attendu) && crypto.timingSafeEqual(digest(norm(c.trim())), digest(norm(attendu.trim())));
const entier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

const LECTURE = { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } };
const etiquette = e => (typeof e === 'string' ? e.replace(/^W\//, '') : e);
const vide = () => ({ j: {}, t: {}, x: [] });
async function lireSalle() {
  const r = await get(FILE, LECTURE);
  if (!r || r.statusCode !== 200) return { S: vide(), etag: null };
  const S = JSON.parse((await new Response(r.stream).text()) || 'null') || vide();
  return { S: { j: S.j || {}, t: S.t || {}, x: Array.isArray(S.x) ? S.x : [] }, etag: etiquette(r.blob.etag) };
}
function ecrireSalle(S, etag) {
  const opts = { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60 };
  return put(FILE, JSON.stringify(S), etag ? { ...opts, ifMatch: etag } : { ...opts, allowOverwrite: false });
}
// Lecture, modification, écriture conditionnelle ; reprise si un autre joueur a écrit entre-temps.
async function modifier(fn) {
  for (let essai = 0; ; essai++) {
    const { S, etag } = await lireSalle(), r = fn(S);
    if (r && r.fin) return r.fin(S);
    try { await ecrireSalle(S, etag); return r && r.ok ? r.ok(S) : S; } catch (e) { if (essai >= 5) throw e; await new Promise(f => setTimeout(f, 40 + Math.floor(Math.random() * 120))); }
  }
}

// La fiche du joueur : lue dans les fichiers du concours, jamais écrite. Gardée dix minutes par instance.
const connus = new Map();
async function cleJoueur(pseudo, G) {
  const cle = norm(pseudo), k = (G ? 'r:' : '') + cle, vu = connus.get(k);
  if (vu && Date.now() - vu.t < 600000) return vu.v;
  const lire = async f => { const r = await get(f, LECTURE); return r && r.statusCode === 200 ? JSON.parse((await new Response(r.stream).text()) || '{}') : {}; };
  let v = '';
  if (G) {
    if ((await lire(Restreint.FILE_JOUEURS))[cle]) v = 'r:' + cle;
    else { const j = (await lire('enigme.json'))[cle]; if (j && typeof j.l === 'string' && G.aussi.some(x => norm(x) === norm(j.l))) v = cle; } // fiche principale qui compte aussi dans le groupe
  } else if ((await lire('enigme.json'))[cle]) v = cle;
  if (v) connus.set(k, { t: Date.now(), v });
  return v;
}

// Vues servies : les tableaux, sans la clé du joueur ; le grand chelem et le championnat, recalculés à la lecture.
const tables = S => Object.fromEntries(Object.entries(S.t).map(([n, L]) => [n, L.map(x => x.slice(0, 4))]));
const grand = S => Object.values(S.j).filter(x => x.i).map(x => { const B = Object.entries(x.s || {}).filter(([n]) => estBorne(n)); return [x.i, B.reduce((t, [, v]) => t + Math.min(SUR, v.n || 0), 0), B.length, B.reduce((t, [, v]) => t + (v.b || 0), 0)]; })
  .filter(x => x[2] > 0).sort((a, b) => b[1] - a[1] || b[3] - a[3]).slice(0, NB_G).map(x => x.slice(0, 3));
const championnat = S => Object.values(S.j).filter(x => x.i && x.c && Object.keys(x.c).length).map(x => [x.i, Object.values(x.c).reduce((t, v) => t + v, 0), Object.keys(x.c).length])
  .sort((a, b) => b[1] - a[1] || b[2] - a[2]).slice(0, NB_G);
const vue = S => ({ t: tables(S), g: grand(S), c: championnat(S) });
const refusee = (S, i) => REFUS.includes(i) || S.x.includes(i);
const fiche = (S, k) => S.j[k] || (S.j[k] = { i: '', s: {}, c: {} });

const handler = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'methode' }); }
  if (!ready()) return res.status(503).json({ error: 'indisponible' });
  const ouvert = PARIS.format(handler.maintenant()) >= OUVRE;
  try {
    if (req.method === 'GET') return ouvert ? res.status(200).json(vue((await lireSalle()).S)) : res.status(403).json({ error: 'avenir', ouvre: OUVRE });
    let b = {};
    try { if (req.body && typeof req.body === 'object') b = req.body; } catch (e) { /* corps illisible */ }

    // Administration : relire, effacer des initiales ou les lignes d'un joueur, compléter la liste refusée. À toute date.
    if (memeCode(b.code, process.env.ADMIN_CODE)) {
      if (b.lire === true) { const S = (await lireSalle()).S; return res.status(200).json({ ok: true, joueurs: Object.keys(S.j).length, lignes: Object.values(S.t).reduce((t, L) => t + L.length, 0), refus: S.x, ...vue(S) }); }
      const R = Array.isArray(b.refuser) ? b.refuser.map(x => String(x).toUpperCase()) : null, E = b.effacer && typeof b.effacer === 'object' ? b.effacer : null;
      const ini = E && typeof E.initiales === 'string' ? E.initiales.toUpperCase() : '', qui = E && typeof E.joueur === 'string' ? (E.groupe ? 'r:' : '') + norm(E.joueur.trim()) : '';
      if ((R && R.some(x => !INITIALES.test(x))) || (E && !ini && !qui) || (ini && !INITIALES.test(ini)) || (!R && !E)) return res.status(400).json({ error: 'administration' });
      return res.status(200).json(await modifier(S => {
        let n = 0;
        if (R) S.x = [...new Set(S.x.concat(R))].slice(0, 200);
        const efface = [...new Set((R || []).concat(ini ? [ini] : []))];
        for (const jeu of Object.keys(S.t)) { const L = S.t[jeu].filter(x => !efface.includes(x[0]) && !(qui && x[4] === qui)); n += S.t[jeu].length - L.length; S.t[jeu] = L; }
        for (const x of Object.values(S.j)) if (efface.includes(x.i)) x.i = '';
        if (qui && S.j[qui]) { delete S.j[qui]; n++; }
        return { ok: () => ({ ok: true, effaces: n, refus: S.x }) };
      }));
    }

    const G = !memeCode(b.code, process.env.VOTE_CODE) ? await Restreint.duCode(b.code) : null;
    if (!memeCode(b.code, process.env.VOTE_CODE) && !G) return res.status(401).json({ error: 'code' });
    if (!ouvert) return res.status(403).json({ error: 'avenir', ouvre: OUVRE });
    const pseudo = typeof b.prenom === 'string' ? b.prenom.trim().replace(/’/g, "'") : '';
    const k = PRENOM.test(pseudo) ? await cleJoueur(pseudo, G) : '';
    if (!k) return res.status(403).json({ error: 'joueur' });

    if (b.action === 'stats') return res.status(200).json({ s: ((await lireSalle()).S.j[k] || {}).s || {} });

    const jeu = typeof b.jeu === 'string' ? b.jeu : '', coupe = estCoupe(jeu);
    if (!coupe && !estBorne(jeu)) return res.status(400).json({ error: 'jeu' });
    if (!entier(b.niveau, 1, coupe ? CIRCUITS.length : NIV_MAX) || !entier(b.score, 0, plafond(jeu, b.niveau)) || b.score % 10) return res.status(400).json({ error: 'score' });
    const ini = b.initiales === undefined ? '' : String(b.initiales).toUpperCase();
    if (ini && !INITIALES.test(ini)) return res.status(400).json({ error: 'initiales' });

    // Une partie finie : statistiques du joueur (par jeu : p parties, t secondes, b meilleur score, n meilleur niveau, s somme
    // des scores, d vingt derniers scores, k { clé: [somme, meilleur] }). Les coupes n'y entrent pas.
    if (b.action === 'partie') {
      if (coupe || !entier(b.duree, 0, DUREE_MAX) || (b.stats !== undefined && (typeof b.stats !== 'object' || b.stats === null || Array.isArray(b.stats)))) return res.status(400).json({ error: 'partie' });
      const cles = clesDe(jeu), st = Object.entries(b.stats || {}).filter(([c, v]) => cles.includes(c) && entier(v, 0, 1e6));
      return res.status(200).json(await modifier(S => {
        if (!S.j[k] && Object.keys(S.j).length >= MAX_JOUEURS) return { fin: () => ({ g: grand(S) }) };
        const f = fiche(S, k), x = f.s[jeu] || (f.s[jeu] = { p: 0, t: 0, b: 0, n: 0, s: 0, d: [], k: {} });
        if (ini && !refusee(S, ini)) f.i = ini;
        x.p++; x.t += b.duree; x.b = Math.max(x.b, b.score); x.n = Math.max(x.n, b.niveau); x.s += b.score; x.d = x.d.concat(b.score).slice(-20);
        for (const [c, v] of st) { const y = x.k[c] || (x.k[c] = [0, 0]); y[0] += v; y[1] = Math.max(y[1], v); }
        return { ok: () => ({ g: grand(S) }) };
      }));
    }

    // Une entrée au tableau d'une borne ou d'une coupe.
    if (!ini) return res.status(400).json({ error: 'initiales' });
    const med = entier(b.medaille, 0, 4) ? b.medaille : 0;
    const r = await modifier(S => {
      if (refusee(S, ini)) return { fin: () => ({ refus: true }) };
      if (!S.j[k] && Object.keys(S.j).length >= MAX_JOUEURS) return { fin: () => vue(S) };
      const f = fiche(S, k); f.i = ini;
      if (coupe) f.c[jeu.slice(6)] = Math.max(f.c[jeu.slice(6)] || 0, b.score);
      S.t[jeu] = (S.t[jeu] || []).concat([[ini, b.score, b.niveau, med, k]]).sort((a, c) => c[1] - a[1]).slice(0, NB);
      return { ok: () => vue(S) };
    });
    return r.refus ? res.status(400).json({ error: 'initiales' }) : res.status(200).json(r);
  } catch (e) {
    console.error('arcade', e);
    return res.status(500).json({ error: 'serveur' });
  }
};
handler.maintenant = () => new Date(); // remplaçable par le banc d'essai
handler.salle = SALLE;
module.exports = handler;
