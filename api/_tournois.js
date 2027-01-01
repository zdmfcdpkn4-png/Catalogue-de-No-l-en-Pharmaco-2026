// Tournois de la salle d'arcade, avec poules puis élimination directe (demande du pharmacien, 31 décembre), construits par
// l'administration depuis le tableau de bord. Appelé par api/arcade.js, qui reste seul à lire et à écrire arcade.json ; le préfixe _
// évite une fonction serveur de plus. Hors concours de Noël, hors records et classements des bornes : un tournoi garde ses propres essais.
// Magasin, clé facultative o : { id: T }. T : { n nom, e 'b' (brouillon) ou 'p' (publié), d premier jour des poules, dp jours de poules,
//   dt jours par tour, np poules voulues, q qualifiés par poule, b bornes des poules, f bornes de l'élimination (finale, demi-finales, quarts,
//   huitièmes), nb niveau des poules, nf niveau de l'élimination, g graine du tirage, i inscrits { uid: { k, i } }, m poules composées à la
//   main [[uid]] ou absent, r ordre figé du tirage (absent d'ordinaire), a essais { uid: { clé: [score, ou jeton d'un essai lancé] } } }. Clés d'une épreuve : p0, p1… (poules), t0, t1… (tours).
// Tout le reste (tirage, classements, tableau, vainqueur) se calcule à la lecture d'après la date : aucune tâche planifiée, personne à relancer.
// Règles : trois essais par épreuve, le meilleur compte, un essai lancé compte même interrompu. Poules : sur chaque borne, une victoire par
//   adversaire battu, une demie à égalité ; puis total des scores, somme des deuxièmes essais, tirage au sort. Élimination : meilleur score ;
//   puis deuxième, puis troisième essai, puis meilleure tête de série. Un absent perd ; deux absents : la meilleure tête de série passe.
//   Tirage : deux joueurs d'une même poule ne se retrouvent pas au premier tour quand c'est possible.
// Mode (1er janvier, demande du pharmacien ; à partir du 25 janvier), md : 'auto' (selon l'effectif), 'unique', 'direct' ; absent : nombre de poules et de
//   qualifiés fixés par np et q, règle des premiers tournois, qui la gardent. format(T, n) dit ce que donnent n joueurs : seule règle, servie à la page et au tableau de bord.
// Tirage : figé dès la clôture, et montré aux joueurs à partir de là. Un départ après la clôture ne déplace personne : la place reste, libérée (T.i['~1'].x, oublier),
//   et n'est jamais qualifiée. Plus de nouveau tirage ni de changement de mode ensuite, sauf à rouvrir les inscriptions (premier jour ou clôture reculés) ;
//   une composition à la main reste possible jusqu'au premier jour, et se dit. w : nombre de changements après coup, pour que la page rejoue l'animation.
// uid : empreinte du nom de liste (elle suit un changement de pseudo), à défaut la clé de la fiche ; jamais servie à la page.
const Defis = require('./_defis.js');
const ESSAIS = 3, MIN = 4, MAX = 64, QUALIFIES = 16, STOCK = 12, GRACE = 30 * 60000;
// Bornes au tirage fixe commun (PharmacoSocle.graineNiveau) : la même épreuve pour tous. Le banc vérifie cette liste contre arcade/jeux/.
const BORNES = 'arc badminton blisters bobsleigh caisses chariots curling escalade etageres haies halterophilie patinage penalty sautski seringue serpent tour velo voile'.split(' ');
const MODES = ['auto', 'unique', 'direct'], UNIQUE = 8, DIRECT = 16; // au plus : une poule unique de huit (sa grille se lit encore), un tableau de seize sans poules
const TOURS = ['Finale', 'Demi-finales', 'Quarts de finale', 'Huitièmes de finale'];
const JOUR = /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
const plus = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const entier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const nbTours = n => Math.ceil(Math.log2(Math.max(2, n)));
const plafond = niveau => 3000 * (1 + (niveau - 1) / 2); // un seul niveau joué
const jours = date => ({ vrai: PARIS.format(date), jeu: PARIS.format(new Date(date - GRACE)) }); // jeu : la phase change à 0 h 30, pour laisser finir un essai lancé avant minuit
const hasard = g => { let a = g >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const melanger = (L, g) => { const r = hasard(g), M = [...L]; for (let i = M.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [M[i], M[j]] = [M[j], M[i]]; } return M; };

const uidDe = q => q.u || q.k;
const ficheDe = (S, uid) => Object.values(S.j).find(f => f.u && f.u === uid) || (S.j[uid] && !S.j[uid].u ? S.j[uid] : null); // jamais par le pseudo gardé à l'inscription : il a pu changer de mains
const rangee = T => T.r || Object.keys(T.i).sort(); // ordre d'entrée dans le tirage ; r le fige quand une place devient anonyme
const iniDe = (S, T, uid) => { const f = ficheDe(S, uid); return f ? f.i || '???' : '???'; }; // initiales effacées par la modération : plus servies

// Inscriptions : des volontaires seulement (demande du pharmacien, 1er janvier). Elles ferment le soir de cloture(T), c jours avant le premier jour. L'administration
// invite, chacun répond : T.v { uid: 1 invité, 0 « pas cette fois » } ; seul T.i, rempli par les joueurs eux-mêmes, compte.
// Avant le 25 janvier (Defis.OUVRE), rien ne change : l'administration inscrit encore, et la page garde son premier affichage, en initiales.
const neuf = J => J.vrai >= Defis.OUVRE, cloture = T => plus(T.d, -(T.c || 1));
const libre = (T, u) => Boolean(u && T.i[u] && T.i[u].x), present = T => Object.keys(T.i).filter(u => !T.i[u].x), figee = (T, J) => T.e === 'p' && neuf(J) && J.vrai > cloture(T);

// ---------- Le mode de tournoi, selon l'effectif ----------
// Automatique : toujours deux, quatre, huit ou seize qualifiés, donc jamais d'exempt. 4 ou 5 joueurs : une poule, puis la finale ; 6 à 11 : deux poules, demi-finales ;
// 12 à 23 : quatre poules, quarts ; 24 à 64 : huit poules, huitièmes. Un mode fixé que l'effectif ne permet pas rend la main à l'automatique (repli).
function format(T, n, md = T.md) {
  if (n < MIN) return null; let m = md, repli = false; if (m === 'unique' && n > UNIQUE || m === 'direct' && n > DIRECT) { m = 'auto'; repli = true; }
  const k = m === 'direct' ? 0 : m === 'unique' ? 1 : m === 'auto' ? n < 6 ? 1 : n < 12 ? 2 : n < 24 ? 4 : 8 : Math.max(1, Math.min(T.np, Math.floor(n / 3))), t = Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
  const q = m ? 2 : k === 1 ? Math.max(2, T.q) : T.q, N = k ? t.reduce((a, x) => a + Math.min(q, x), 0) : n, nt = nbTours(N);
  return { md: k > 1 ? 'poules' : k ? 'unique' : 'direct', p: k, t, q, N, nt, ex: 2 ** nt - N, j: (k ? T.dp : 0) + nt * T.dt, ...(repli ? { repli } : {}) };
}
// Dates et bornes de ce format : une ligne par étape.
const etapes = (T, F) => { const fp = F.p ? plus(T.d, T.dp - 1) : plus(T.d, -1); return (F.p ? [{ nom: 'Poules', du: T.d, au: fp }] : []).concat(Array.from({ length: F.nt }, (_, i) => ({ nom: TOURS[F.nt - 1 - i], borne: T.f[F.nt - 1 - i], du: plus(fp, 1 + i * T.dt), au: plus(fp, (i + 1) * T.dt) }))); };
// Les paliers : à partir de combien d'inscrits le format change, et pour quoi.
function paliers(T) { const L = []; for (let n = MIN, D = null; n <= MAX; n++) { const F = format(T, n); if (!D || D.p !== F.p || D.nt !== F.nt || D.md !== F.md) L.push({ n, ...F }); D = F; } return L; }
// Tous les modes pour n inscrits, possibles ou non (et pourquoi) ; choisi : celui qui s'applique. L'administration en fixe un jusqu'à la clôture.
const modes = (T, n) => ['auto', 'unique', 'direct', 'fixe'].map(md => { const F = format(T, n, md === 'fixe' ? undefined : md), max = { unique: UNIQUE, direct: DIRECT }[md] || MAX; return { md, possible: Boolean(F) && !F.repli, choisi: (T.md || 'fixe') === md, max, ...(F && !F.repli ? { F, etapes: etapes(T, F) } : {}) }; });

// Meilleurs essais, du plus haut au plus bas ; un essai lancé jamais rendu vaut 0. null : aucun essai lancé.
const essais = (T, uid, cle) => { const L = T.a && T.a[uid] && T.a[uid][cle]; return L && L.length ? L.map(v => (typeof v === 'number' ? v : 0)).sort((a, b) => b - a) : null; };

function poules(T) {
  const U = rangee(T), n = U.length;
  if (T.m) {
    const vus = new Set(), M = T.m.map(P => P.filter(u => T.i[u] && !vus.has(u) && vus.add(u))).filter(P => P.length);
    if (M.length) for (const u of U) if (!vus.has(u)) M.reduce((a, b) => (b.length < a.length ? b : a)).push(u); // inscrit après la composition : la poule la moins remplie
    if (M.length && M.every(P => P.length >= 3)) return { P: M, main: true };
  }
  const F = format(T, n), k = F ? F.p : 1; if (!k) return { P: [], main: false };
  const P = Array.from({ length: k }, () => []);
  melanger(U, T.g).forEach((u, i) => P[i % k].push(u));
  return { P, main: false, repris: Boolean(T.m) };
}
function classer(T, P, rangTirage) {
  const L = P.map(u => ({ u, v: 0, s: 0, d: 0, j: 0 })), M = Object.fromEntries(L.map(x => [x.u, x]));
  T.b.forEach((_, e) => {
    const E = P.map(u => [u, essais(T, u, 'p' + e)]);
    for (const [u, x] of E) if (x) { const m = M[u]; m.j++; m.s += x[0]; m.d += x[1] || 0; for (const [w, y] of E) if (w !== u) m.v += !y || x[0] > y[0] ? 1 : x[0] === y[0] ? .5 : 0; }
  });
  return L.sort((a, b) => b.v - a.v || b.s - a.s || b.d - a.d || rangTirage(a.u) - rangTirage(b.u));
}
// Une poule en grille : bornes gagnées par a, puis par b, sur celles que l'un des deux a jouées (même compte que classer) ; null avant.
function face(T, a, b) {
  const R = [0, 0, 0]; T.b.forEach((_, e) => { const x = essais(T, a, 'p' + e), y = essais(T, b, 'p' + e); if (!x && !y) return; R[2]++; const c = !y ? 1 : !x ? 0 : x[0] > y[0] ? 1 : x[0] === y[0] ? .5 : 0; R[0] += c; R[1] += 1 - c; });
  return R[2] ? R.slice(0, 2) : null;
}
// Places d'un tableau de m : 1 contre m, 2 contre m - 1, les deux premières têtes de série dans deux moitiés.
const places = m => { let L = [1]; while (L.length < m) L = L.flatMap((x, i) => (i % 2 ? [L.length * 2 + 1 - x, x] : [x, L.length * 2 + 1 - x])); return L; };
const nbQualifies = (q, L) => { const Q = L.map(n => Math.min(q, n)); return L.length && Q.reduce((a, b) => a + b, 0) < 2 ? L.map(n => Math.min(2, n)) : Q; }; // deux qualifiés au moins, même après des départs

function calculer(T, jour) {
  const n = present(T).length, F = format(T, Object.keys(T.i).length), direct = Boolean(F && !F.p && !T.m), finP = plus(T.d, direct ? -1 : T.dp - 1), R = { n, finP, phase: T.e === 'b' ? 'brouillon' : 'inscriptions' };
  const { P, main, repris } = poules(T), qp = T.m && main && T.md ? 2 : P.length === 1 ? Math.max(2, F ? F.q : T.q) : F ? F.q : T.q, Q = nbQualifies(qp, P.map(x => x.filter(u => !libre(T, u)).length)), N = direct ? n : Q.reduce((a, b) => a + b, 0), nt = direct ? F.nt : nbTours(N);
  Object.assign(R, { direct, main, repris, qualifies: Q, nt, fin: plus(finP, nt * T.dt), P });
  if (n < MIN) { if (jour >= T.d && T.e === 'p') R.phase = 'annule'; return R; }
  const ordre = melanger(rangee(T), direct ? T.g : T.g ^ 0x5bd1e995), tir = u => ordre.indexOf(u);
  R.rangs = P.map(x => classer(T, x.filter(u => !libre(T, u)), tir));
  if (!direct && (T.e === 'b' || jour < T.d)) return R;
  if (jour <= finP && !direct) { R.phase = 'poules'; return R; }
  // Têtes de série : les premiers de poule d'abord, puis les deuxièmes ; à rang égal, part de victoires, puis score moyen par borne.
  // Sans poules : les têtes de série sont l'ordre du tirage, places libérées comprises, pour que le tableau montré à la clôture ne bouge plus.
  const S = direct ? ordre.map((u, i) => ({ u, p: 'd' + i, r: 0 })) : R.rangs.flatMap((L, p) => L.slice(0, Q[p]).map((x, r) => ({ ...x, p, r, part: x.v / Math.max(1, (L.length - 1) * T.b.length) }))).sort((a, b) => a.r - b.r || b.part - a.part || b.s - a.s || b.d - a.d || tir(a.u) - tir(b.u));
  const tete = new Map(S.map((x, i) => [x.u, i])), m = 2 ** nt, L = places(m).map(x => S[x - 1] || null), duel = [];
  for (let i = 0; i < m; i += 2) duel.push(L[i] && L[i + 1] && tete.get(L[i].u) > tete.get(L[i + 1].u) ? [L[i + 1], L[i]] : [L[i] || L[i + 1], L[i] ? L[i + 1] : null]);
  for (const x of duel) if (x[1] && x[0].p === x[1].p) { const y = duel.filter(y => y !== x && y[1] && y[1].p !== x[0].p && y[0].p !== x[1].p).sort((a, b) => Math.abs(tete.get(a[1].u) - tete.get(x[1].u)) - Math.abs(tete.get(b[1].u) - tete.get(x[1].u)))[0]; if (y) [x[1], y[1]] = [y[1], x[1]]; }
  const net = ([a, b]) => (b && libre(T, b) ? [a, null] : b && libre(T, a) ? [b, null] : [a, b]); // face à une place libérée, on passe sans jouer
  let M = duel.map(([a, b]) => net([a.u, b && b.u])); R.tours = []; if (jour >= T.d && T.e === 'p') R.phase = 'fini'; let M3 = null; // petite finale : les deux perdants des demi-finales, s'ils sont deux
  const perdant = d => (d.g === d.a ? d.b : d.a);
  for (let t = 0; t < nt; t++) {
    const du = plus(finP, 1 + t * T.dt), au = plus(du, T.dt - 1), clos = jour > au, rang = nt - 1 - t;
    const dueler = ([a, b]) => {
      const x = essais(T, a, 't' + t), y = b && essais(T, b, 't' + t), d = { a, b, x, y, g: null, ff: false };
      if (!b) d.g = a; else if (clos) { d.ff = !x || !y; const c = x && y ? [0, 1, 2].reduce((r, i) => r || (x[i] || 0) - (y[i] || 0), 0) : x ? 1 : y ? -1 : 0; d.g = c > 0 ? a : c < 0 ? b : tete.get(a) < tete.get(b) ? a : b; }
      return d;
    }, D = M.map(dueler);
    R.tours.push({ nom: TOURS[rang], borne: T.f[rang], du, au, clos, D, ...(M3 && !rang ? { P: dueler(M3) } : {}) });
    if (!clos) { if (R.phase === 'fini') { R.phase = 'tour'; R.t = t; } return R; }
    if (t < nt - 1) M = Array.from({ length: D.length / 2 }, (_, i) => net([D[2 * i].g, D[2 * i + 1].g]));
    if (T.pf && rang === 1) { const X = D.map(perdant).filter(u => u && !libre(T, u)); if (X.length === 2) M3 = X; }
  }
  const der = R.tours[nt - 1].D[0], P3 = R.tours[nt - 1].P;
  R.podium = P3 ? [[der.g], [perdant(der)], [P3.g], [perdant(P3)]] : [[der.g], [perdant(der)], nt > 1 ? R.tours[nt - 2].D.map(perdant).filter(Boolean) : []];
  return R;
}

// L'épreuve que ce joueur peut jouer maintenant : clés, borne, niveau, essais restants. L : jour vrai, pour ne rien lancer après minuit.
function aJouer(T, R, uid, J) {
  const un = (cle, borne, niveau) => { const L = (T.a && T.a[uid] && T.a[uid][cle]) || [], x = essais(T, uid, cle); return { cle, borne, niveau, reste: ESSAIS - L.length, mieux: x ? x[0] : null }; };
  if (!T.i[uid] || J.vrai !== J.jeu && (R.phase === 'poules' ? J.vrai > R.finP : R.phase === 'tour' && J.vrai > R.tours[R.t].au)) return [];
  if (R.phase === 'poules') return T.b.map((b, e) => un('p' + e, b, T.nb));
  if (R.phase === 'tour') { const t = R.tours[R.t], d = t.D.concat(t.P || []).find(x => x.a === uid || x.b === uid); return d && d.b ? [un('t' + R.t, t.borne, T.nf)] : []; }
  return [];
}

// Vue d'un tournoi, en initiales. Pendant un tour, le score de l'adversaire reste caché (« a joué » ou non) : l'ordre de passage n'avantage personne.
function voir(S, id, T, J, uid, admin) {
  const R = calculer(T, J.jeu), ini = u => (u ? iniDe(S, T, u) : null), fige = figee(T, J), tirage = admin || R.phase !== 'inscriptions' || fige;
  const v = { id, nom: T.n, phase: R.phase, d: T.d, finP: R.finP, fin: R.fin, dt: T.dt, bornes: T.b, finales: T.f, nb: T.nb, nf: T.nf, pf: Boolean(T.pf), q: T.q, n: R.n, inscrits: present(T).map(ini).sort(), essais: ESSAIS, clot: cloture(T), ferme: J.vrai > cloture(T) };
  if (tirage && R.phase !== 'annule' && R.n) v.poules = R.P.map((P, p) => ({ q: R.qualifies[p], l: (R.rangs ? R.rangs[p] : P.map(u => ({ u, v: 0, s: 0, j: 0 }))).map((x, i, L) => [ini(x.u), x.v, x.s, x.j, uid && x.u === uid ? 1 : 0, ...(neuf(J) ? [L.map(y => (y === x ? null : face(T, x.u, y.u)))] : [])]) }));
  if (neuf(J)) { // mode, prochain palier, et le tirage dans son ordre, pour l'animation (arcade/inscriptions.js) qui le montre sans rien tirer
    const F = format(T, Object.keys(T.i).length), nom = u => (libre(T, u) ? null : ini(u)); v.mode = F && { ...F, ...(R.main ? { md: 'poules', p: R.P.length, t: R.P.map(P => P.length) } : {}), nt: R.nt, N: R.direct ? R.n : R.qualifies.reduce((a, b) => a + b, 0) };
    if (R.phase === 'inscriptions' && !v.ferme) v.paliers = paliers(T);
    if (tirage && R.phase !== 'annule' && R.n >= MIN) v.tirage = { no: T.w || 0, main: R.main, fige, P: R.direct ? R.tours[0].D.map(d => [nom(d.a), nom(d.b)]) : R.P.map(P => P.map(nom)) };
  }
  const duel = (d, clos) => ({ a: ini(d.a), b: ini(d.b), x: d.x && (clos || d.a === uid || admin) ? d.x[0] : null, y: d.y && (clos || d.b === uid || admin) ? d.y[0] : null, ja: Boolean(d.x), jb: Boolean(d.y), g: d.g ? (d.g === d.a ? 'a' : 'b') : null, ff: d.ff, moi: uid ? (d.a === uid ? 'a' : d.b === uid ? 'b' : '') : '' });
  if (R.tours && tirage) v.tours = R.tours.map(t => ({ nom: t.nom, borne: t.borne, du: t.du, au: t.au, clos: t.clos, m: t.D.map(d => duel(d, t.clos)), ...(t.P ? { pf: duel(t.P, t.clos) } : {}) }));
  if (R.podium) v.podium = R.podium.map(L => L.map(ini));
  if (R.phase === 'tour') { v.t = R.t; v.tour = { nom: R.tours[R.t].nom, au: R.tours[R.t].au }; }
  if (uid) {
    v.moi = Boolean(T.i[uid]); if (v.moi && neuf(J)) v.ini = ini(uid); if (T.v && uid in T.v && !v.moi) v.invite = T.v[uid]; v.jouer = aJouer(T, R, uid, J);
    // Sa poule, pour lui seul : dès qu'elle est composée à la main ; un tirage au sort bouge à chaque inscription et ne se dit qu'à la clôture.
    const p = R.phase === 'poules' || R.phase === 'inscriptions' && (R.main || fige) ? R.P.findIndex(P => P.includes(uid)) : -1; if (p >= 0) v.poule = { n: p + 1, avec: R.P[p].filter(u => u !== uid && !libre(T, u)).map(ini).sort() };
  }
  if (!uid && !admin) { delete v.poules; delete v.tours; delete v.inscrits; delete v.tirage; delete v.mode; delete v.paliers; } // visiteur : l'annonce, la phase et le podium ; le parcours de chacun est réservé aux joueurs connectés (choix du pharmacien, 31 décembre)
  if (admin) Object.assign(v, { invites: Object.entries(T.v || {}).filter(([u]) => !T.i[u]).map(([u, x]) => [ini(u), x]).filter(x => x[0] !== '???').sort(), c: T.c || 1, e: T.e, dp: T.dp, np: T.np, main: R.main, repris: R.repris || false, modifiable: T.e === 'b' || J.vrai < T.d, ...(neuf(J) ? { md: T.md || 'fixe', modes: modes(T, Object.keys(T.i).length), fige } : {}) });
  return v;
}
const vue = (S, date, uid) => { const J = jours(date); return Object.entries(S.o || {}).filter(([, T]) => T.e === 'p').map(([id, T]) => voir(S, id, T, J, uid)).sort((a, b) => (a.d < b.d ? 1 : -1)); };

// ---------- Joueur : actions « tournois » (lecture), « inscrire », « decliner » (pas cette fois), « desister », « essai » (lancé), « resultat » ----------
// Chaque fonction rend { e: motif } (rien à écrire) ou { ok: réponse }. Elle ne touche qu'à S : elle peut être rejouée.
const ACTIONS = ['inscrire', 'decliner', 'desister', 'essai', 'resultat'];
function joueur(S, b, q, date) {
  const J = jours(date), T = S.o && typeof b.tournoi === 'string' && Object.hasOwn(S.o, b.tournoi) ? S.o[b.tournoi] : null, uid = uidDe(q);
  if (!T || T.e !== 'p') return { e: 'tournoi' };
  if (b.action === 'decliner') { if (!neuf(J)) return { e: 'avenir' }; if (J.vrai >= T.d) return { e: 'close' }; if (!T.i[uid]) (T.v || (T.v = {}))[uid] = 0; return { ok: true }; }
  if (b.action === 'inscrire' || b.action === 'desister') {
    if (J.vrai >= T.d) return { e: 'close' };
    if (b.action === 'desister') { if (figee(T, J)) liberer(T, uid, true); else delete T.i[uid]; return { ok: true }; }
    const f = S.j[q.k]; if (!f || !f.i) return { e: 'initiales' };
    if (!T.i[uid] && J.vrai > cloture(T)) return { e: 'cloture' };
    if (!T.i[uid] && Object.keys(T.i).length >= MAX) return { e: 'complet' };
    T.i[uid] = { k: q.k }; if (T.v) delete T.v[uid]; return { ok: true };
  }
  if (typeof b.jeton !== 'string' || !/^[a-z0-9]{12,24}$/.test(b.jeton)) return { e: 'jeton' };
  const R = calculer(T, J.jeu);
  if (b.action === 'essai') {
    const A = aJouer(T, R, uid, J).find(x => x.cle === b.epreuve); if (!A) return { e: 'close' };
    const M = T.a || (T.a = {}), L = (M[uid] || (M[uid] = {}))[A.cle] || (M[uid][A.cle] = []);
    if (!L.includes(b.jeton)) { if (L.length >= ESSAIS) return { e: 'essais' }; L.push(b.jeton); } // même jeton : la réponse s'était perdue
    return { ok: { borne: A.borne, niveau: A.niveau, reste: ESSAIS - L.length } };
  }
  const cle = String(b.epreuve), L = T.a && T.a[uid] && Object.hasOwn(T.a[uid], cle) ? T.a[uid][cle] : null, i = L ? L.indexOf(b.jeton) : -1;
  if (i < 0) return { ok: { deja: true } }; // déjà rendu, ou inconnu : rien ne change, la page cesse de renvoyer
  if (cle !== (R.phase === 'tour' ? 't' + R.t : R.phase === 'poules' && /^p\d$/.test(cle) ? cle : '')) return { e: 'close' };
  if (!entier(b.score, 0, plafond(cle[0] === 'p' ? T.nb : T.nf))) return { e: 'score' };
  L[i] = b.score; return { ok: {} };
}

// Effacer une personne (administration, ou fiche restée longtemps sans jouer) : avant le premier jour, son inscription disparaît ; ensuite sa place
// devient anonyme, scores compris, pour que ni le tirage ni les résultats des autres ne bougent. uid : f.u, à défaut la clé de sa fiche.
function oublier(S, uid, date) {
  Defis.oublier(S, uid);
  for (const T of Object.values(S.o || {})) {
    const J = jours(date); if (T.v) delete T.v[uid]; if (!T.i[uid]) continue; if (J.vrai >= T.d) liberer(T, uid, false); else if (figee(T, J)) liberer(T, uid, true); else delete T.i[uid];
  }
}
// La place devient anonyme ; x : partie avant le premier jour, elle ne jouera pas.
function liberer(T, uid, x) {
  if (!T.i[uid]) return; let k = 1; while (T.i['~' + k]) k++; const z = '~' + k, ch = u => (u === uid ? z : u);
  T.r = rangee(T).map(ch); if (T.m) T.m = T.m.map(P => P.map(ch)); T.i[z] = { k: '', ...(x ? { x: 1 } : {}) }; delete T.i[uid]; if (T.a && T.a[uid]) { T.a[z] = T.a[uid]; delete T.a[uid]; }
}

// ---------- Administration : { tournoi: { faire, id, … } } avec le code d'administration ----------
const candidats = S => [...new Set(Object.values(S.j).map(f => f.i).filter(Boolean))].sort();
const lireTout = (S, date) => { const J = jours(date); return { ok: true, jour: J.vrai, bornes: BORNES, tours: TOURS, essais: ESSAIS, candidats: candidats(S), tournois: Object.entries(S.o || {}).map(([id, T]) => voir(S, id, T, J, null, true)).sort((a, b) => (a.d < b.d ? 1 : -1)) }; };
function reglages(c, J, OUVRE) {
  if (!c || typeof c !== 'object') return 'reglages';
  const nom = typeof c.nom === 'string' ? c.nom.trim().replace(/\s+/g, ' ') : '', B = (L, min, max) => Array.isArray(L) && L.length >= min && L.length <= max && L.every(x => BORNES.includes(x));
  if (!nom || nom.length > 40) return 'nom';
  if (typeof c.d !== 'string' || !JOUR.test(c.d) || plus(c.d, 0) !== c.d || c.d <= J.vrai || c.d < OUVRE || c.d > plus(J.vrai, 366)) return 'date';
  if (!entier(c.dp, 3, 21) || !entier(c.dt, 2, 14)) return 'duree';
  if (c.c !== undefined && !entier(c.c, 1, 14) || plus(c.d, -(c.c || 1)) < J.vrai) return 'cloture';
  if (!entier(c.np, 1, 8) || !entier(c.q, 1, 4) || c.np * Math.max(c.q, c.np === 1 ? 2 : 1) > QUALIFIES) return 'poules';
  if (!B(c.b, 1, 5) || new Set(c.b).size !== c.b.length || !B(c.f, 4, 4)) return 'bornes';
  if (c.b.some(n => module.exports.ouvre(n) > c.d) || c.f.some(n => module.exports.ouvre(n) > plus(c.d, c.dp))) return 'fermee'; // borne pas encore libérée au premier jour des poules, ou de l'élimination (au plus tôt : le nombre de tours dépend des inscriptions)
  if (!entier(c.nb, 1, 10) || !entier(c.nf, 1, 10)) return 'niveau';
  if (c.md !== undefined && !MODES.includes(c.md)) return 'mode';
  if (c.md === 'direct' && c.f.some(n => module.exports.ouvre(n) > c.d)) return 'fermee'; // sans poules, l'élimination commence au premier jour
  return { n: nom, d: c.d, c: (neuf(J) && c.c) || 1, dp: c.dp, dt: c.dt, ...(neuf(J) && c.md ? { md: c.md } : {}), np: c.np, q: c.q, b: c.b, f: c.f, nb: c.nb, nf: c.nf, ...(c.pf === true && c.d >= Defis.OUVRE ? { pf: true } : {}) };
}
// Aperçu du formulaire : ce que donnent np, q et md pour chaque effectif, de 0 à 64. Rien n'est écrit.
const formats = c => (!c || !entier(c.np, 1, 8) || !entier(c.q, 1, 4) || c.md !== undefined && !MODES.includes(c.md) ? [] : Array.from({ length: MAX + 1 }, (_, n) => format({ np: c.np, q: c.q, md: c.md, dp: 0, dt: 0 }, n)));
const rouvrir = T => { for (const u of Object.keys(T.i)) if (T.i[u].x) delete T.i[u]; delete T.r; T.w = (T.w || 0) + 1; };
function administrer(S, t, date, OUVRE, id, graine) {
  const J = jours(date), O = S.o || (S.o = {}), T = typeof t.id === 'string' && Object.hasOwn(O, t.id) ? O[t.id] : null, qui = i => { const e = Object.entries(S.j).find(([, f]) => f.i && f.i === i); return e && { k: e[0], u: e[1].u }; };
  if (t.faire === 'creer') { const c = reglages(t.conf, J, OUVRE); if (typeof c === 'string') return { e: c }; if (Object.keys(O).length >= STOCK) return { e: 'stock' }; O[id] = { ...c, e: 'b', g: graine, i: {} }; return { ok: { id } }; }
  if (!T) return { e: 'tournoi' };
  if (t.faire === 'supprimer') { delete O[t.id]; return { ok: {} }; }
  if (t.faire === 'publier' && J.vrai >= T.d) return { e: 'date' }; if (t.faire === 'publier' && J.vrai > cloture(T)) return { e: 'cloture' };
  if (T.e === 'p' && J.vrai >= T.d) return { e: 'commence' }; // un tournoi commencé ne se modifie plus : seulement supprimer
  if (t.faire === 'modifier') { const c = reglages(t.conf, J, OUVRE); if (typeof c === 'string') return { e: c }; if (c.np !== T.np || c.md !== T.md) delete T.m; if (figee(T, J)) rouvrir(T); delete T.pf; delete T.md; Object.assign(T, c); return { ok: {} }; } // clôture passée, puis reculée : les inscriptions rouvrent, les places libérées s'effacent
  if (t.faire === 'publier') { T.e = 'p'; return { ok: {} }; }
  if (t.faire === 'retirer-annonce') { T.e = 'b'; return { ok: {} }; }
  if (t.faire === 'tirer' && figee(T, J)) return { e: 'tire' };
  if (t.faire === 'mode') { if (!neuf(J)) return { e: 'faire' }; if (figee(T, J)) return { e: 'tire' }; if (t.md !== 'fixe' && !MODES.includes(t.md)) return { e: 'mode' }; if (t.md === 'direct' && T.f.some(n => module.exports.ouvre(n) > T.d)) return { e: 'fermee' }; delete T.m; if (t.md === 'fixe') delete T.md; else T.md = t.md; return { ok: {} }; }
  if (t.faire === 'tirer') { delete T.m; T.g = graine; return { ok: {} }; }
  if (t.faire === 'inscrits' && !neuf(J)) { // liste complète voulue : ajoute et retire ; avant le 25 janvier seulement
    if (!Array.isArray(t.liste) || t.liste.length > MAX) return { e: 'inscrits' }; const N = {};
    for (const i of t.liste) { const q = qui(i); if (!q) return { e: 'inscrits' }; N[uidDe(q)] = { k: q.k }; }
    T.i = N; return { ok: {} };
  }
  if (!neuf(J) && t.faire !== 'poules') return { e: 'faire' };
  if (t.faire === 'inviter') { // jamais d'inscription d'office : une invitation, que chacun accepte ou non ; qui a dit « pas cette fois » n'est pas relancé
    if (!Array.isArray(t.qui) || !t.qui.length || t.qui.length > 400) return { e: 'inscrits' }; const L = t.qui.map(qui); if (L.some(q => !q)) return { e: 'inscrits' };
    const V = T.v || (T.v = {}); for (const q of L) { const u = uidDe(q); if (!T.i[u] && !(u in V)) V[u] = 1; } return { ok: {} };
  }
  if (t.faire === 'retirer') { const q = qui(t.qui); if (!q) return { e: 'inscrits' }; const u = uidDe(q); if (figee(T, J)) liberer(T, u, true); else delete T.i[u]; if (T.v && T.v[u] === 1) delete T.v[u]; return { ok: {} }; }
  if (t.faire === 'poules') {
    if (T.md === 'direct' && present(T).length <= DIRECT) return { e: 'poules' };
    if (!Array.isArray(t.poules) || !t.poules.length || t.poules.length > (T.md ? 8 : T.np) || !t.poules.every(Array.isArray)) return { e: 'poules' };
    const M = t.poules.map(P => P.map(i => { const q = qui(i); return q && T.i[uidDe(q)] ? uidDe(q) : null; })), L = M.flat();
    if (L.includes(null) || new Set(L).size !== L.length || L.length !== present(T).length || M.some(P => P.length < 3)) return { e: 'poules' };
    for (const u of Object.keys(T.i)) if (T.i[u].x) delete T.i[u]; delete T.r; T.m = M; if (figee(T, J)) T.w = (T.w || 0) + 1; return { ok: {} };
  }
  return { e: 'faire' };
}
module.exports = { format, formats, paliers, modes, MODES, vue, joueur, oublier, administrer, lireTout, cloture, ACTIONS, BORNES, uidDe, calculer, places, plus, jours, ouvre: () => '' }; // ouvre : date de libération d'une borne, fournie par api/arcade.js
