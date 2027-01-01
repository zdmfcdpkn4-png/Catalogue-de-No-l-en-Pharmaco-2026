// Salle d'arcade des Pharmacogames (demandes du pharmacien, 23 décembre) : tableau commun des scores, à part du concours.
// Rien d'ici n'entre dans les points, le classement ni le palmarès : le magasin est un fichier séparé (arcade.json) et ce
// fichier ne fait que LIRE les fiches des joueurs (enigme.json, enigme-restreint.json) pour savoir qui joue.
// Contrat arrêté avec la session de la salle (en tête de jeux-carrousel.js) :
//   GET  -> 200 { t, g, c, w, q } : t, par jeu, vingt lignes au plus [initiales, score, niveau, médaille] ; g, grand chelem (dix
//           premiers : [initiales, points, bornes jouées]) ; c, championnat des coupes (dix premiers : [initiales, somme des
//           meilleurs totaux, coupes courues]) ; w, classement de la semaine { d: lundi, j: dix premiers [initiales, points, bornes], a: les trois premiers
//           de la semaine passée } ; q, les six disciplines [[nom, [bornes]], …].
//           Ni nom ni pseudo, ni temps de jeu ni nombre de parties d'une personne. 403 `avenir` avant l'ouverture.
//   POST { action: "salle", code, prenom } -> 200 : la même réponse, plus k, les détails de chaque joueur (voir classer), réservés aux joueurs
//           connectés (choix du pharmacien, 31 décembre).
//   POST { code, prenom, jeu, score, niveau, initiales, medaille } -> 200 { t, g, c } : une entrée au tableau d'une borne ou
//           d'une coupe (jeu « coupe-<id> », niveau = circuit 1 à 3).
//   POST { action: "partie", code, prenom, jeu, score, niveau, duree, stats, initiales?, id? } -> 200 { g } : une partie finie,
//           comptée dans les statistiques du joueur, dans sa semaine et dans la journée de la salle (d : par jour, joueurs venus,
//           parties, secondes, parties par borne ; aucun nom, demande du pharmacien, 30 décembre). id : tiré au hasard par la page, le même quand elle
//           renvoie une partie après une coupure ; déjà reçu, il ne compte pas deux fois (z : les quarante derniers de la fiche).
//   POST { action: "stats", code, prenom } -> 200 { s, i?, h? } : les statistiques du joueur connecté, ses initiales s'il en a et
//           son historique par semaine { lundi: [total au grand chelem, parties, somme des records] }, lecture seule.
//   Refus : 401 `code` ; 403 `avenir` (avant le 6 janvier 2027, heure de Paris) ; 403 `joueur` (pas de fiche) ; 400 `jeu`,
//           `score`, `initiales`, `prises` (initiales déjà portées par un autre joueur), `partie`.
// Qui joue : le code d'équipe ou celui du groupe restreint, et le pseudo d'une fiche existante. La salle est commune aux deux
// groupes ; une fiche du groupe restreint y est rangée à part (préfixe « r: »), pour qu'un même pseudo ne se confonde pas.
// Limites connues, acceptées : le score est calculé par la page (falsifiable par qui s'en donne la peine), et le code d'équipe
// avec un pseudo ne prouve pas l'identité. Seules les bornes sont gardées : nombre entier, plafond par niveau, durée.
// Initiales : trois lettres ou chiffres ; une petite liste refusée (REFUS, complétée par l'administration), et l'administration
// peut effacer des initiales ou les lignes d'un joueur : POST { code: administration, effacer: { initiales } | { joueur, groupe },
// refuser: [...], lire: true, tableau: true }. « tableau » sert le tableau de bord (tableau.js) : des chiffres d'équipe seulement,
// jamais le temps de jeu d'une personne (choix proposé au pharmacien et retenu avec la maquette, 30 décembre).
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { get, put } = require('@vercel/blob');
const Restreint = require('./_restreint.js');
const Tournois = require('./_tournois.js'); // tournois à poules et élimination (31 décembre) : clé facultative o du magasin

const FILE = 'arcade.json';
const OUVRE = '2027-01-06'; // la salle ouvre le 6 janvier, tous les jeux du concours clos ; l'annonce du 1er est une simple affiche
const NB = 20, NB_G = 10, SUR = 10, NIV_MAX = 30, DUREE_MAX = 7200, MAX_JOUEURS = 400;
const COMMUNES = ['mbr', 'mar', 'mor', 'mpl']; // niveaux médaillés, communs à toutes les bornes
const CIRCUITS = [9000, 24000, 52500]; // total d'une coupe au plus : 3, 4 et 5 épreuves
const REFUS = ['CON', 'CUL', 'PUT', 'BIT', 'SEX', 'NAZ', 'KKK', 'FDP', 'NTM', 'PED', 'ZOB', 'SUC', 'FUC', 'FUK', 'ASS', 'CUM', 'FAG', 'NIG'];
const INITIALES = /^[A-Z0-9]{3}$/, PRENOM = /^[\p{L}\p{N}][\p{L}\p{N} .'_-]{0,23}$/u;
// Heure de Paris, de 0 à 23.
const HEURE = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' });
const PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });

// Les bornes et les coupes se lisent dans les fichiers de la salle, pour qu'il n'y ait qu'une liste (arcade/donnees.js : champ
// `n` et clés de statistiques `st` ; arcade/coupe.js : champ `id` de COUPES). Fichiers joints à la fonction par vercel.json.
// S'ils manquaient au déploiement, le serveur accepterait tout nom bien formé plutôt que de refuser toute la salle.
const SALLE = (() => {
  const lire = f => fs.readFileSync(path.join(__dirname, '..', 'arcade', f), 'utf8');
  const o = { jeux: null, coupes: null, noms: [], dates: new Map(), series: new Map() };
  try { const w = {}; new Function('window', lire('donnees.js'))(w); if (Array.isArray(w.PharmacoArcadeJeux) && w.PharmacoArcadeJeux.length) o.jeux = new Map(w.PharmacoArcadeJeux.map(x => [x.n, (x.st || []).map(s => s.cle)])); for (const [d, B] of w.PharmacoArcadeLots || []) for (const n of B) o.dates.set(n, d); } catch (e) { console.error('arcade : bornes illisibles', e && e.message); }
  try { const c = lire('coupe.js'), i = c.indexOf('const COUPES = ['), bloc = i < 0 ? '' : c.slice(i, c.indexOf('\n  ];', i)), ids = [...bloc.matchAll(/\bid: "([a-z]+)"/g)].map(m => m[1]); if (ids.length) o.coupes = new Set(ids); for (const C of new Function('return [' + bloc.slice(bloc.indexOf('[') + 1) + ']')()) { o.noms.push([C.id, C.nom]); o.series.set(C.id, [0, 1, 2].map(k => C.e.concat(C.plus.slice(0, k)))); } } catch (e) { console.error('arcade : coupes illisibles', e && e.message); }
  return o;
})();
const estBorne = n => (SALLE.jeux ? SALLE.jeux.has(n) : /^[a-z]{3,20}$/.test(n));
const estCoupe = n => /^coupe-[a-z]{3,20}$/.test(n) && (SALLE.coupes ? SALLE.coupes.has(n.slice(6)) : true);
// Libération par lots (arcade/donnees.js) : une borne ne s'enregistre qu'à partir de sa date, un circuit de coupe qu'une fois toutes ses épreuves libérées.
const ouvre = n => (handler.toutOuvert ? '' : SALLE.dates.get(n) || ''), ouvreCoupe = (id, circuit) => ((SALLE.series.get(id) || [])[circuit - 1] || []).map(ouvre).sort().pop() || '';
const disciplines = jour => DISCIPLINES.map(([nom, B]) => [nom, B.filter(n => ouvre(n) <= jour)]);
Tournois.ouvre = n => ouvre(n);
const clesDe = n => COMMUNES.concat(SALLE.jeux && SALLE.jeux.get(n) ? SALLE.jeux.get(n) : []);
const plafond = (jeu, niveau) => (jeu.startsWith('coupe-') ? CIRCUITS[niveau - 1] : 3000 * (niveau + niveau * (niveau - 1) / 4)); // somme de 3000 x (1 + n/2), n de 0 à niveau - 1

const ready = () => Boolean(process.env.VOTE_CODE && (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID));
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const digest = s => crypto.createHash('sha256').update(s).digest();
const memeCode = (c, attendu) => typeof c === 'string' && c.length <= 64 && typeof attendu === 'string' && Boolean(attendu) && crypto.timingSafeEqual(digest(norm(c.trim())), digest(norm(attendu.trim())));
const entier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

const LECTURE = { access: 'private', useCache: false, headers: { 'accept-encoding': 'identity' } };
const etiquette = e => (typeof e === 'string' ? e.replace(/^W\//, '') : e);
const vide = () => ({ j: {}, t: {}, x: [], d: {} });
async function lireSalle() {
  const r = await get(FILE, LECTURE);
  if (!r || r.statusCode !== 200) return { S: vide(), etag: null };
  const S = JSON.parse((await new Response(r.stream).text()) || 'null') || vide();
  return { S: { j: S.j || {}, t: S.t || {}, x: Array.isArray(S.x) ? S.x : [], d: S.d || {}, ...(S.o ? { o: S.o } : {}), ...(Array.isArray(S.h) ? { h: S.h } : {}) }, etag: etiquette(r.blob.etag) };
}
function ecrireSalle(S, etag) {
  const opts = { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60 };
  return put(FILE, JSON.stringify(S), etag ? { ...opts, ifMatch: etag } : { ...opts, allowOverwrite: false });
}
// Lecture, modification, écriture conditionnelle ; reprise si une autre instance a écrit entre-temps. Les demandes arrivées
// pendant une écriture sont regroupées dans la suivante (30 décembre : sur quinze parties finies au même instant, quatre se
// perdaient). fn peut être rejouée sur un magasin relu : elle ne touche qu'à S. Elle rend { fin } (rien à écrire) ou { ok }.
const attente = []; let ecrit = false;
const modifier = fn => new Promise((ok, ko) => { attente.push({ fn, ok, ko }); if (!ecrit) vider(); });
async function vider() {
  ecrit = true;
  while (attente.length) { const lot = attente.splice(0, 50); try { await traiter(lot); } catch (e) { lot.forEach(x => x.ko(e)); } }
  ecrit = false;
}
async function traiter(lot) {
  for (let essai = 0; ; essai++) {
    const { S, etag } = await lireSalle(), R = lot.map(x => x.fn(S));
    try { if (R.some(r => !r.fin)) await ecrireSalle(S, etag); } catch (e) { if (essai >= 11) throw e; await new Promise(f => setTimeout(f, 40 + Math.random() * 120 * Math.min(essai + 1, 6))); continue; }
    lot.forEach((x, i) => { try { x.ok((R[i].fin || R[i].ok)(S)); } catch (e) { x.ko(e); } }); return;
  }
}

// La fiche du joueur : lue dans les fichiers du concours, jamais écrite. Gardée dix minutes par instance. Rend { k, b, u } : sa clé,
// sa brigade (null dans le groupe restreint) et l'empreinte de son nom de liste, qui ne change pas avec le pseudo ; ou null.
const connus = new Map();
async function cleJoueur(pseudo, G) {
  const cle = norm(pseudo), k = (G ? 'r:' : '') + cle, vu = connus.get(k);
  if (vu && Date.now() - vu.t < 600000) return vu.v;
  const lire = async f => { const r = await get(f, LECTURE); return r && r.statusCode === 200 ? JSON.parse((await new Response(r.stream).text()) || '{}') : {}; };
  const brigade = j => (Number.isInteger(j.b) && j.b >= 0 && j.b < 10 ? j.b : null);
  const nom = j => (typeof j.l === 'string' && j.l ? digest(norm(j.l.trim())).toString('hex').slice(0, 16) : '');
  let v = null;
  if (G) {
    const r = (await lire(Restreint.FILE_JOUEURS))[cle];
    if (r) v = { k: 'r:' + cle, b: null, u: nom(r) && 'r:' + nom(r) };
    else { const j = (await lire('enigme.json'))[cle]; if (j && typeof j.l === 'string' && G.aussi.some(x => norm(x) === norm(j.l))) v = { k: cle, b: brigade(j), u: nom(j) }; } // fiche principale qui compte aussi dans le groupe
  } else { const j = (await lire('enigme.json'))[cle]; if (j) v = { k: cle, b: brigade(j), u: nom(j) }; }
  if (v) connus.set(k, { t: Date.now(), v });
  return v;
}

// Pseudo et meeple de chacun (demande du pharmacien, 1er janvier), rangés aux initiales : lus dans les fiches du concours, gardés dix minutes par
// instance, jamais le nom de liste. Servis aux joueurs connectés seulement (k.g) ; fiches illisibles : la page montre les initiales.
let fiches = { t: 0, M: new Map() };
async function lireFiches() {
  if (Date.now() - fiches.t < 600000) return fiches.M;
  const M = new Map(), lire = async f => { const r = await get(f, LECTURE); return r && r.statusCode === 200 ? JSON.parse((await new Response(r.stream).text()) || '{}') : {}; }, u = j => (typeof j.l === 'string' && j.l ? digest(norm(j.l.trim())).toString('hex').slice(0, 16) : '');
  for (const [f, x] of [['enigme.json', ''], [Restreint.FILE_JOUEURS, 'r:']]) for (const [k, j] of Object.entries(await lire(f))) if (j && typeof j.p === 'string') M.set(x + (u(j) || k), [j.p, Array.isArray(j.a) ? j.a : null]);
  fiches = { t: Date.now(), M }; return M;
}
async function visages(S) {
  let M; try { M = await lireFiches(); } catch (e) { return {}; } const G = {};
  // Une ligne d'un tableau peut porter d'anciennes initiales de la même personne : elle garde son pseudo.
  for (const L of Object.values(S.t)) for (const x of L) { const f = S.j[x[4]], g = M.get((f && f.u) || x[4]); if (g) G[x[0]] = g; }
  for (const [k, f] of Object.entries(S.j)) { const g = f.i && M.get(f.u || k); if (g) G[f.i] = g; }
  return G;
}

// Vues servies : les tableaux, sans la clé du joueur ; le grand chelem et le championnat, recalculés à la lecture.
const tables = S => Object.fromEntries(Object.entries(S.t).map(([n, L]) => [n, L.map(x => x.slice(0, 4))]));
const grand = S => Object.values(S.j).filter(x => x.i).map(x => { const B = Object.entries(x.s || {}).filter(([n]) => estBorne(n)); return [x.i, B.reduce((t, [, v]) => t + Math.min(SUR, v.n || 0), 0), B.length, B.reduce((t, [, v]) => t + (v.b || 0), 0)]; })
  .filter(x => x[2] > 0).sort((a, b) => b[1] - a[1] || b[3] - a[3]).slice(0, NB_G).map(x => x.slice(0, 3));
const championnat = S => Object.values(S.j).filter(x => x.i && x.c && Object.keys(x.c).length).map(x => [x.i, Object.values(x.c).reduce((t, v) => t + v, 0), Object.keys(x.c).length])
  .sort((a, b) => b[1] - a[1] || b[2] - a[2]).slice(0, NB_G);
// Semaine, du lundi au dimanche, heure de Paris : même compte que le grand chelem, sur les seules parties de la semaine. Chaque
// joueur garde ses deux dernières semaines (w : { lundi: { borne: niveau } }).
const lundi = (jour, n = 0) => { const d = new Date(jour + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7 - 7 * n); return d.toISOString().slice(0, 10); };
const rangs = (S, l, nb) => Object.values(S.j).filter(x => x.i && x.w && x.w[l]).map(x => { const L = Object.values(x.w[l]); return [x.i, L.reduce((t, v) => t + Math.min(SUR, v), 0), L.length]; }).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1] || b[2] - a[2]).slice(0, nb);
const semaine = (S, jour) => ({ d: lundi(jour), j: rangs(S, lundi(jour), NB_G), a: rangs(S, lundi(jour, 1), 3) });
// Six disciplines, qui partagent les bornes sans recouvrement : la somme des six points fait le grand chelem. Seule liste, servie à la page.
const DISCIPLINES = [
  ['Neige et glace', 'ski bobsleigh sautski patinage hockey curling biathlon'], ['Eaux', 'natation plongeon kayak surf voile aviron'],
  ['Stade et agrès', 'haies halterophilie athletisme velo escalade seringue gym twirling'], ['Ballons et raquettes', 'basket handball penalty volley rugby tennis badminton'],
  ['Duels et visée', 'boxe judo escrime duel arc tir bowling minigolf'], ['Paillasse et réserve', 'flipper labyrinthe etageres pastilles tour blisters gelule chariots caisses serpent pharmadoku'],
].map(([nom, b]) => [nom, b.split(' ')]);
// Classements du Palmarès. q : disciplines ; j : joueurs qui ont des initiales, du premier au dernier du grand chelem [initiales, points par
// discipline, médailles [platine, or, argent, bronze], bornes jouées, coupes courues, meilleur niveau, disciplines où il a joué, a le bronze, a
// l'or, records tenus, bornes menées au niveau 10 (médailles d'iridium), rang à la fin de chaque semaine de r (null : pas encore joué)] ; e : par borne, toute l'équipe [meilleur niveau, joueurs, brevets de bronze, d'argent, d'or] ;
// d : quatorze derniers jours joués [jour, parties] ; n : [joueurs venus, parties] ; r : lundis des
// douze dernières semaines finies depuis l'ouverture, vide la première. Un rang passé est recalculé parmi les joueurs classés aujourd'hui,
// avec la même règle d'égalité que le classement (somme des records).
const classer = (S, jour) => {
  const R = [], H = []; for (let i = 12; i > 0; i--) if (lundi(jour, i) >= lundi(OUVRE)) R.push(lundi(jour, i));
  const E = {}, J = [], tenus = {}; for (const [n, L] of Object.entries(S.t)) if (estBorne(n) && L[0]) tenus[L[0][4]] = (tenus[L[0][4]] || 0) + 1;
  for (const [cle, x] of Object.entries(S.j)) {
    const N = {}, s = x.s || {}; for (const n of Object.keys(s)) if (estBorne(n) && s[n].n) N[n] = s[n].n; const L = Object.values(N); if (!L.length) continue;
    for (const [n, v] of Object.entries(N)) { const y = E[n] || (E[n] = [0, 0, 0, 0, 0]); y[0] = Math.max(y[0], v); y[1]++; [3, 5, 8].forEach((q, i) => { if (v >= q) y[2 + i]++; }); }
    const d = DISCIPLINES.map(([, b]) => b.reduce((t, n) => t + Math.min(SUR, N[n] || 0), 0)), large = q => DISCIPLINES.filter(([, b]) => b.some(n => N[n] >= q)).length;
    if (!x.i) continue;
    const m = ['mpl', 'mor', 'mar', 'mbr'].map(c => Object.values(s).reduce((t, y) => t + ((y.k && y.k[c] || [0])[0] || 0), 0));
    J.push([x.i, d, m, L.length, Object.keys(x.c || {}).length, Math.max(...L), large(1), large(3), large(8), tenus[cle] || 0, Object.values(s).reduce((t, y) => t + (y.b || 0), 0), L.filter(v => v >= SUR).length]);
    const h = Object.entries(x.h || {}).sort(); H.push(R.map(l => { const y = h.filter(z => z[0] <= l).pop(); return y ? y[1] : null; })); J[J.length - 1].push(H.length - 1);
  }
  // Rang d'une ligne à la fin de la semaine n : ceux qui avaient plus de points, ou autant et une plus grande somme de records.
  const rang = (i, n) => { const y = H[i][n]; return y && 1 + H.filter((z, q) => z[n] && (z[n][0] - y[0] || (z[n][2] || 0) - (y[2] || 0) || i - q) > 0).length; };
  const som = L => L.reduce((t, v) => t + v, 0), D = Object.keys(S.d).sort();
  return { q: disciplines(jour), j: J.sort((a, b) => som(b[1]) - som(a[1]) || b[10] - a[10]).map(x => [...x.slice(0, 10), x[11], R.map((l, n) => rang(x[12], n))]), r: R, e: E,
    d: D.slice(-14).map(d => [d, S.d[d].p]), n: [Object.values(S.j).filter(x => Object.keys(x.s || {}).length).length, D.reduce((t, d) => t + S.d[d].p, 0)] };
};
const vue = (S, jour) => ({ t: tables(S), g: grand(S), c: championnat(S), w: semaine(S, jour), q: disciplines(jour), ...(S.o ? { o: Tournois.vue(S, handler.maintenant()) } : {}) });
// Détails de chaque joueur (k) : pour un joueur connecté seulement (choix du pharmacien, 31 décembre), jamais dans la lecture publique.
const vueJoueur = (S, jour, g) => ({ ...vue(S, jour), k: { ...classer(S, jour), ...(g ? { g } : {}) } });
const refusee = (S, i) => REFUS.includes(i) || S.x.includes(i);
// Initiales déjà portées par un autre joueur, sur sa fiche ou sur une ligne d'un tableau.
const prise = (S, i, k) => Object.entries(S.j).some(([q, x]) => q !== k && x.i === i) || Object.values(S.t).some(L => L.some(x => x[0] === i && x[4] !== k));
const fiche = (S, q) => { const f = S.j[q.k] || (S.j[q.k] = { i: '', s: {}, c: {} }); if (q.b === null) delete f.b; else f.b = q.b; if (q.u) f.u = q.u; return f; };
// Pseudo changé (possible à tout moment aux Pharmacogames) : la fiche de la salle, rangée au pseudo, suit la personne (u). Un
// pseudo libéré puis repris par quelqu'un d'autre ne lui donne pas les chiffres du premier, mis de côté sous « ~ » jusqu'à son retour.
const sienne = (S, q) => { const f = S.j[q.k]; if (!q.u || (f && (!f.u || f.u === q.u))) return q.k; return Object.keys(S.j).find(c => S.j[c].u === q.u) || null; };
const suivre = (S, q) => {
  const de = sienne(S, q); if (de === q.k) return;
  const bouger = (a, b) => { S.j[b] = S.j[a]; delete S.j[a]; for (const L of Object.values(S.t)) for (const x of L) if (x[4] === a) x[4] = b; };
  if (S.j[q.k]) bouger(q.k, '~' + S.j[q.k].u); if (de) bouger(de, q.k);
};
// Tableau de bord : par borne, parties, secondes, joueurs venus et joueurs ayant atteint chaque niveau de 1 à 10 ; par jour, S.d.
// Un temps de jeu n'est servi (sinon null) que s'il réunit trois joueurs au moins : à un ou deux, ce serait celui d'une personne.
// De même, le détail d'une journée par borne (b) et les niveaux d'une borne (n, e) ne partent qu'à partir de trois joueurs.
const MINI = 3, temps = ({ b, n, e, ...x }) => (x.j >= MINI ? { ...x, ...(b && { b }), ...(n && { n }), ...(e && { e }) } : { ...x, t: null });
const relever = S => { const J = {}; for (const x of Object.values(S.j)) for (const [n, v] of Object.entries(x.s || {})) { if (!estBorne(n)) continue; const y = J[n] || (J[n] = { p: 0, t: 0, j: 0, n: new Array(SUR).fill(0), e: new Array(SUR).fill(0) }); (v.e || []).forEach((q, i) => { y.e[i] += q; }); y.p += v.p || 0; y.t += v.t || 0; y.j++; for (let i = 0; i < Math.min(SUR, v.n || 0); i++) y.n[i]++; }
  const I = {}; for (const L of Object.values(S.t)) for (const x of L) I[x[0]] = (I[x[0]] || 0) + 1; for (const x of Object.values(S.j)) if (x.i && !I[x.i]) I[x.i] = 0;
  const venus = Object.values(S.j).filter(x => Object.keys(x.s || {}).length).length;
  // Coupes : joueurs ayant déposé un total, null à un ou deux ; heures : rien tant que la salle n'a pas reçu trois joueurs.
  const coupes = SALLE.noms.map(([id, nom]) => { const n = Object.values(S.j).filter(x => x.c && id in x.c).length; return [nom, n && n < MINI ? null : n]; });
  return { joueurs: venus, ...(coupes.length ? { coupes } : {}), ...(S.h && venus >= MINI ? { heures: S.h } : {}), bornes: SALLE.jeux ? SALLE.jeux.size : null, jours: Object.fromEntries(Object.entries(S.d).map(([d, x]) => [d, temps(x)])), jeux: Object.fromEntries(Object.entries(J).map(([n, x]) => [n, temps(x)])), q: DISCIPLINES, initiales: Object.entries(I).sort((a, b) => a[0].localeCompare(b[0])), refus: S.x }; };

const handler = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return res.status(405).json({ error: 'methode' }); }
  if (!ready()) return res.status(503).json({ error: 'indisponible' });
  const jour = PARIS.format(handler.maintenant()), ouvert = jour >= OUVRE;
  try {
    if (req.method === 'GET') return ouvert ? res.status(200).json(vue((await lireSalle()).S, jour)) : res.status(403).json({ error: 'avenir', ouvre: OUVRE });
    let b = {};
    try { if (req.body && typeof req.body === 'object') b = req.body; } catch (e) { /* corps illisible */ }

    // Administration : relire, effacer des initiales ou les lignes d'un joueur, compléter la liste refusée. À toute date.
    if (memeCode(b.code, process.env.ADMIN_CODE)) {
      if (b.lire === true) { const S = (await lireSalle()).S; return res.status(200).json({ ok: true, joueurs: Object.keys(S.j).length, lignes: Object.values(S.t).reduce((t, L) => t + L.length, 0), refus: S.x, ...vueJoueur(S, jour) }); }
      // Tournois : { tournoi: { faire: "lire" | "creer" | "modifier" | "publier" | "retirer-annonce" | "inscrits" | "tirer" | "poules" | "supprimer", … } }.
      if (b.tournoi && typeof b.tournoi === 'object') {
        const date = handler.maintenant(); if (b.tournoi.faire === 'lire') return res.status(200).json(Tournois.lireTout((await lireSalle()).S, date));
        const id = crypto.randomBytes(5).toString('hex'), graine = crypto.randomInt(2 ** 32);
        const r = await modifier(S => { const x = Tournois.administrer(S, b.tournoi, date, OUVRE, id, graine); return x.e ? { fin: () => x } : { ok: () => ({ ...Tournois.lireTout(S, date), ...x.ok }) }; });
        return r.e ? res.status(400).json({ error: r.e }) : res.status(200).json(r);
      }
      if (b.tableau === true) return res.status(200).json({ ok: true, ...relever((await lireSalle()).S) });
      const R = Array.isArray(b.refuser) ? b.refuser.map(x => String(x).toUpperCase()) : null, E = b.effacer && typeof b.effacer === 'object' ? b.effacer : null;
      const ini = E && typeof E.initiales === 'string' ? E.initiales.toUpperCase() : '', qui = E && typeof E.joueur === 'string' ? (E.groupe ? 'r:' : '') + norm(E.joueur.trim()) : '';
      if ((R && R.some(x => !INITIALES.test(x))) || (E && !ini && !qui) || (ini && !INITIALES.test(ini)) || (!R && !E)) return res.status(400).json({ error: 'administration' });
      return res.status(200).json(await modifier(S => {
        let n = 0;
        if (R) S.x = [...new Set(S.x.concat(R))].slice(0, 200);
        const efface = [...new Set((R || []).concat(ini ? [ini] : []))];
        for (const jeu of Object.keys(S.t)) { const L = S.t[jeu].filter(x => !efface.includes(x[0]) && !(qui && x[4] === qui)); n += S.t[jeu].length - L.length; S.t[jeu] = L; }
        for (const x of Object.values(S.j)) if (efface.includes(x.i)) x.i = '';
        if (qui && S.j[qui]) { Tournois.oublier(S, S.j[qui].u || qui, handler.maintenant()); delete S.j[qui]; n++; }
        return { ok: () => ({ ok: true, effaces: n, refus: S.x }) };
      }));
    }

    const G = !memeCode(b.code, process.env.VOTE_CODE) ? await Restreint.duCode(b.code) : null;
    if (!memeCode(b.code, process.env.VOTE_CODE) && !G) return res.status(401).json({ error: 'code' });
    if (!ouvert) return res.status(403).json({ error: 'avenir', ouvre: OUVRE });
    const pseudo = typeof b.prenom === 'string' ? b.prenom.trim().replace(/’/g, "'") : '';
    const qui = PRENOM.test(pseudo) ? await cleJoueur(pseudo, G) : null, k = qui && qui.k;
    if (!qui) return res.status(403).json({ error: 'joueur' });

    if (b.action === 'salle') { const S = (await lireSalle()).S; return res.status(200).json(vueJoueur(S, jour, await visages(S))); }
    if (b.action === 'stats') { const S = (await lireSalle()).S, f = S.j[sienne(S, qui)] || {}; return res.status(200).json({ s: f.s || {}, ...(f.i ? { i: f.i } : {}), ...(f.h ? { h: f.h } : {}) }); }

    // Tournois : lecture (« tournois »), puis inscription, retrait, essai lancé, résultat (api/_tournois.js).
    if (b.action === 'tournois') { const S = (await lireSalle()).S; return res.status(200).json({ o: Tournois.vue(S, handler.maintenant(), Tournois.uidDe(qui)) }); }
    if (Tournois.ACTIONS.includes(b.action)) {
      const date = handler.maintenant(), i = b.initiales === undefined ? '' : String(b.initiales).toUpperCase(); if (i && !INITIALES.test(i)) return res.status(400).json({ error: 'initiales' });
      const r = await modifier(S => {
        suivre(S, qui);
        if (b.action === 'inscrire' && !(S.j[k] && S.j[k].i) && i) { if (refusee(S, i)) return { fin: () => ({ e: 'initiales' }) }; if (prise(S, i, k)) return { fin: () => ({ e: 'prises' }) }; if (S.j[k] || Object.keys(S.j).length < MAX_JOUEURS) fiche(S, qui).i = i; }
        const x = Tournois.joueur(S, b, qui, date); return x.e ? { fin: () => x } : { ok: () => ({ o: Tournois.vue(S, date, Tournois.uidDe(qui)), ...(x.ok === true ? {} : x.ok) }) };
      });
      return r.e ? res.status(400).json({ error: r.e }) : res.status(200).json(r);
    }

    const jeu = typeof b.jeu === 'string' ? b.jeu : '', coupe = estCoupe(jeu);
    if (!coupe && !estBorne(jeu)) return res.status(400).json({ error: 'jeu' });
    if (!entier(b.niveau, 1, coupe ? CIRCUITS.length : NIV_MAX) || !entier(b.score, 0, plafond(jeu, b.niveau))) return res.status(400).json({ error: 'score' });
    const libre = coupe ? ouvreCoupe(jeu.slice(6), b.niveau) : ouvre(jeu); if (libre > jour) return res.status(403).json({ error: 'avenir', ouvre: libre });
    const ini = b.initiales === undefined ? '' : String(b.initiales).toUpperCase();
    if (ini && !INITIALES.test(ini)) return res.status(400).json({ error: 'initiales' });

    // Une partie finie : statistiques du joueur (par jeu : p parties, t secondes, b meilleur score, n meilleur niveau, s somme
    // des scores, d vingt derniers scores, e parties finies à chaque niveau de 1 à 10 et plus, k { clé: [somme, meilleur] }), et
    // h, par semaine : [total au grand chelem, parties], soixante semaines. Les coupes n'y entrent pas.
    if (b.action === 'partie') {
      if (coupe || !entier(b.duree, 0, DUREE_MAX) || (b.stats !== undefined && (typeof b.stats !== 'object' || b.stats === null || Array.isArray(b.stats)))) return res.status(400).json({ error: 'partie' });
      const cles = clesDe(jeu), st = Object.entries(b.stats || {}).filter(([c, v]) => cles.includes(c) && entier(v, 0, 1e6));
      const id = typeof b.id === 'string' && /^[a-z0-9]{12,24}$/.test(b.id) ? b.id : '';
      return res.status(200).json(await modifier(S => {
        suivre(S, qui);
        if (id && S.j[k] && (S.j[k].z || []).includes(id)) return { fin: () => ({ g: grand(S) }) };
        if (!S.j[k] && Object.keys(S.j).length >= MAX_JOUEURS) return { fin: () => ({ g: grand(S) }) };
        const f = fiche(S, qui), x = f.s[jeu] || (f.s[jeu] = { p: 0, t: 0, b: 0, n: 0, s: 0, d: [], k: {} });
        if (ini && !refusee(S, ini) && !prise(S, ini, k)) f.i = ini;
        if (id) f.z = (f.z || []).concat(id).slice(-40);
        x.p++; x.t += b.duree; x.b = Math.max(x.b, b.score); x.n = Math.max(x.n, b.niveau); x.s += b.score; x.d = x.d.concat(b.score).slice(-20);
        x.e = x.e || new Array(SUR).fill(0); x.e[Math.min(SUR, b.niveau) - 1]++;
        for (const [c, v] of st) { const y = x.k[c] || (x.k[c] = [0, 0]); y[0] += v; y[1] = Math.max(y[1], v); }
        const l = lundi(jour), w = f.w || (f.w = {}), s = w[l] || (w[l] = {}); s[jeu] = Math.max(s[jeu] || 0, b.niveau);
        for (const c of Object.keys(w).sort().slice(0, -2)) delete w[c];
        const h = f.h || (f.h = {}), y = h[l] || (h[l] = [0, 0, 0]); y[0] = Object.entries(f.s).reduce((t, [n, v]) => t + (estBorne(n) ? Math.min(SUR, v.n || 0) : 0), 0); y[1]++; y[2] = Object.values(f.s).reduce((t, v) => t + (v.b || 0), 0);
        for (const c of Object.keys(h).sort().slice(0, -60)) delete h[c];
        const d = S.d[jour] || (S.d[jour] = { j: 0, p: 0, t: 0, b: {} }); if (f.v !== jour) { d.j++; f.v = jour; } d.p++; d.t += b.duree; d.b[jeu] = (d.b[jeu] || 0) + 1;
        // Heures de jeu de l'équipe (accord du pharmacien, 31 décembre) : vingt-quatre totaux de parties, sans date ni joueur.
        const H = S.h || (S.h = new Array(24).fill(0)); H[Number(HEURE.format(handler.maintenant()))]++;
        return { ok: () => ({ g: grand(S) }) };
      }));
    }

    // Une entrée au tableau d'une borne ou d'une coupe.
    if (!ini) return res.status(400).json({ error: 'initiales' });
    const med = entier(b.medaille, 0, 4) ? b.medaille : 0;
    const r = await modifier(S => {
      suivre(S, qui);
      if (refusee(S, ini)) return { fin: () => ({ refus: 'initiales' }) };
      if (prise(S, ini, k)) return { fin: () => ({ refus: 'prises' }) };
      if (!S.j[k] && Object.keys(S.j).length >= MAX_JOUEURS) return { fin: () => vue(S, jour) };
      const f = fiche(S, qui); f.i = ini;
      if (coupe) f.c[jeu.slice(6)] = Math.max(f.c[jeu.slice(6)] || 0, b.score);
      S.t[jeu] = (S.t[jeu] || []).concat([[ini, b.score, b.niveau, med, k]]).sort((a, c) => c[1] - a[1]).slice(0, NB);
      return { ok: () => vue(S, jour) };
    });
    return r.refus ? res.status(400).json({ error: r.refus }) : res.status(200).json(r);
  } catch (e) {
    console.error('arcade', e);
    return res.status(500).json({ error: 'serveur' });
  }
};
handler.maintenant = () => new Date(); // remplaçable par le banc d'essai
handler.oublier = () => { connus.clear(); fiches.t = 0; }; // fiches gardées dix minutes, oubliées par le banc d'essai
handler.toutOuvert = false; // vrai dans les bancs qui ne jouent pas le calendrier
handler.salle = SALLE; handler.disciplines = DISCIPLINES;
module.exports = handler;
