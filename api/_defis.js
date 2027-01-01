// Défis de la salle d'arcade et échelle permanente (demandes du pharmacien, 31 décembre), à part des tournois. Clé facultative f du magasin arcade.json :
// { L: défis, e: échelle, de la première à la dernière place (uid), v: volontaires aux défis (uid) }. Aucune tâche planifiée : un délai passé se constate à la lecture (regler).
// Défi d = { id, a: qui défie, b: qui est défié, j: borne, n: niveau, c: créé, f: fin, ea, eb: essais (jeton lancé, puis score), r?: 1 défi d'échelle,
// z?: terminé, g?: 'a' | 'b' | '', x?: motif sans vainqueur, k?: 1 échelle mise à jour }. Heures en millisecondes. uid : comme dans _tournois.js.
// Défi : 48 heures, trois essais chacun, le meilleur compte, puis le deuxième, puis le troisième. Il faut que les deux aient joué, sinon personne ne gagne.
// Volontaires seulement (demande du pharmacien, 1er janvier) : il faut participer pour défier comme pour être défié ; qui arrête finit ses défis en cours. L'échelle a sa propre entrée.
// Échelle : sept jours (congés, repos), borne tirée au sort ; qui ne joue pas perd, à égalité la place ne change pas. Gagné : on prend la place, les autres descendent d'un rang.
const crypto = require('crypto');
const OUVRE = '2027-01-25'; // date du pharmacien (1er janvier) : avant, ni défi, ni échelle, ni petite finale, rien ne se voit
const H = 3600e3, ESSAIS = 3, DELAI = 48 * H, DELAI_E = 168 * H, GRACE = H / 2, REPOS = 168 * H, GARDE = 336 * H, ENVOIS = 3, RECUS = 5, ECART = 3, NIV_E = 2, MAX = 400;
const ACTIONS = ['participer', 'cesser', 'defier', 'retirer', 'rejoindre', 'quitter', 'essai-defi', 'resultat-defi'];
const PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' });
const entier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max, plafond = n => 3000 * (1 + (n - 1) / 2);
const base = S => { const F = S.f || (S.f = {}); if (!Array.isArray(F.L)) F.L = []; if (!Array.isArray(F.e)) F.e = []; if (!Array.isArray(F.v)) F.v = []; return F; };
const uidDe = q => q.u || q.k, notes = L => L.map(v => (typeof v === 'number' ? v : 0)).sort((a, b) => b - a);
const complet = L => L.length === ESSAIS && L.every(v => typeof v === 'number');

function terminer(d, z) {
  const A = notes(d.ea), B = notes(d.eb); d.z = z; d.g = '';
  if (!A.length && !B.length || !d.r && !(A.length && B.length)) { d.x = 'sans'; return; }
  const c = !B.length ? 1 : !A.length ? -1 : [0, 1, 2].reduce((r, i) => r || (A[i] || 0) - (B[i] || 0), 0);
  d.g = c > 0 ? 'a' : c < 0 || d.r ? 'b' : ''; if (!d.g) d.x = 'egal';
}
function regler(S, t) {
  const F = base(S);
  for (const d of F.L) if (!d.z && t > d.f + GRACE) terminer(d, d.f + GRACE);
  for (const d of F.L.filter(d => d.r && d.z && !d.k).sort((a, b) => a.z - b.z)) {
    d.k = 1; const i = F.e.indexOf(d.a), j = F.e.indexOf(d.b);
    if (d.g === 'a' && j >= 0 && i > j) { F.e.splice(i, 1); F.e.splice(j, 0, d.a); }
  }
  F.L = F.L.filter(d => !d.z || t - d.z < GARDE); return F;
}
const ouvert = date => PARIS.format(date) >= module.exports.OUVRE;
const ouverts = (S, date) => Boolean(S.f && Array.isArray(S.f.L) && S.f.L.some(d => !d.z && date <= d.f));

function noms(S) { const M = new Map(); for (const [k, f] of Object.entries(S.j)) if (f.i) M.set(f.u || k, f.i); return M; }
// Qui peut être défié à l'échelle : un à trois rangs au-dessus, personne d'occupé par un autre défi d'échelle, sept jours de repos entre les deux mêmes.
const pris = (F, u) => F.L.some(d => d.r && !d.z && (d.a === u || d.b === u));
function visable(F, uid, cible, t) {
  const i = F.e.indexOf(uid), j = F.e.indexOf(cible);
  if (i < 0 || j < 0 || i - j < 1 || i - j > ECART) return 'rang'; if (pris(F, uid) || pris(F, cible)) return 'occupe';
  return F.L.some(d => d.r && d.a === uid && d.b === cible && d.z && t - d.z < REPOS) ? 'repos' : '';
}

// Ce que voit un joueur connecté, en initiales : ses défis, l'échelle, qui il peut défier. Le score de l'autre reste caché jusqu'à la fin.
function vue(S, date, uid, T) {
  if (!ouvert(date)) return undefined;
  const t = +date, jour = PARIS.format(date), F = regler(S, t), N = noms(S), nom = u => N.get(u) || '???';
  const L = F.L.filter(d => d.a === uid || d.b === uid).map(d => {
    const m = d.a === uid ? 'a' : 'b', o = m === 'a' ? 'b' : 'a', M = d['e' + m], X = notes(M), Y = notes(d['e' + o]);
    const v = { id: d.id, contre: nom(d[o]), recu: m === 'b', borne: d.j, niveau: d.n, fin: d.f, echelle: Boolean(d.r), mieux: X.length ? X[0] : null };
    if (d.z) return { ...v, fini: d.z, lui: Y.length ? Y[0] : null, issue: d.x || (d.g === m ? 'gagne' : 'perdu') };
    return { ...v, reste: t <= d.f ? ESSAIS - M.length : 0, lui: Y.length > 0, retrait: !d.r && !d.eb.length };
  }).sort((a, b) => (a.fini || 0) - (b.fini || 0) || a.fin - b.fin);
  return { moi: nom(uid) === '???' ? '' : nom(uid), L: L.filter(d => !d.fini).concat(L.filter(d => d.fini).reverse().slice(0, 6)), volontaire: F.v.includes(uid), joueurs: [...N].filter(([u]) => u !== uid && F.v.includes(u)).map(x => x[1]).sort(), bornes: T.BORNES.filter(n => T.ouvre(n) <= jour), essais: ESSAIS,
    echelle: F.e.map(u => ({ i: nom(u), moi: u === uid, occupe: pris(F, u), defi: u !== uid && !visable(F, uid, u, t) && N.has(u) })) };
}

// Une action d'un joueur : { e: motif } ou { ok: réponse }. Ne touche qu'à S, peut être rejouée. T : _tournois.js (bornes au tirage fixe et leur date).
function agir(S, b, q, date, T) {
  if (!ouvert(date)) return { e: 'avenir' };
  const t = +date, F = regler(S, t), uid = uidDe(q), f = S.j[q.k];
  if (['participer', 'defier', 'rejoindre'].includes(b.action)) if (!f || !f.i) return { e: 'initiales' };
  if (b.action === 'participer') { if (!F.v.includes(uid)) F.v.push(uid); return { ok: {} }; }
  if (b.action === 'cesser') { F.v = F.v.filter(u => u !== uid); return { ok: {} }; }
  if (b.action === 'rejoindre') { if (!F.e.includes(uid)) F.e.push(uid); return { ok: {} }; }
  if (b.action === 'quitter') { for (const d of F.L) if (d.r && !d.z && (d.a === uid || d.b === uid)) Object.assign(d, { z: t, g: '', x: 'depart', k: 1 }); F.e = F.e.filter(u => u !== uid); return { ok: {} }; }
  if (b.action === 'defier') {
    const c = typeof b.contre === 'string' && Object.entries(S.j).find(([, x]) => x.i && x.i === b.contre), cible = c && (c[1].u || c[0]), jour = PARIS.format(date), libres = T.BORNES.filter(n => T.ouvre(n) <= jour);
    if (!cible || cible === uid) return { e: 'adversaire' }; if (F.L.length >= MAX || !libres.length) return { e: 'complet' };
    const neuf = x => { F.L.push({ id: crypto.randomBytes(5).toString('hex'), a: uid, b: cible, c: t, ea: [], eb: [], ...x }); return { ok: {} }; };
    if (b.echelle === true) { const e = visable(F, uid, cible, t); return e ? { e } : neuf({ r: 1, j: libres[crypto.randomInt(libres.length)], n: NIV_E, f: t + DELAI_E }); }
    if (!F.v.includes(uid)) return { e: 'volontaire' }; if (!F.v.includes(cible)) return { e: 'adversaire' };
    if (!libres.includes(b.borne) || !entier(b.niveau, 1, 10)) return { e: 'borne' };
    const O = F.L.filter(d => !d.r && !d.z), paire = d => d.a === uid && d.b === cible || d.a === cible && d.b === uid;
    if (O.some(paire)) return { e: 'deja' }; if (O.filter(d => d.a === uid).length >= ENVOIS) return { e: 'envois' }; if (O.filter(d => d.b === cible).length >= RECUS) return { e: 'recus' };
    if (F.L.some(d => !d.r && d.x === 'refus' && d.a === uid && d.b === cible && t - d.z < REPOS)) return { e: 'repos' };
    return neuf({ j: b.borne, n: b.niveau, f: t + DELAI });
  }
  const d = F.L.find(d => d.id === b.defi && (d.a === uid || d.b === uid)); if (!d) return b.action === 'resultat-defi' ? { ok: { deja: true } } : { e: 'defi' };
  const m = d.a === uid ? 'a' : 'b', L = d['e' + m];
  if (b.action === 'retirer') { if (d.r || d.z || d.eb.length) return { e: 'close' }; Object.assign(d, { z: t, g: '', x: m === 'a' ? 'annule' : 'refus' }); return { ok: {} }; }
  if (typeof b.jeton !== 'string' || !/^[a-z0-9]{12,24}$/.test(b.jeton)) return { e: 'jeton' };
  if (b.action === 'essai-defi') {
    if (d.z || t > d.f) return { e: 'close' }; if (!L.includes(b.jeton)) { if (L.length >= ESSAIS) return { e: 'essais' }; L.push(b.jeton); }
    return { ok: { reste: ESSAIS - L.length } };
  }
  const i = L.indexOf(b.jeton); if (i < 0) return { ok: { deja: true } }; if (d.z) return { e: 'close' };
  if (!entier(b.score, 0, plafond(d.n))) return { e: 'score' };
  L[i] = b.score; if (complet(d.ea) && complet(d.eb)) { terminer(d, t); regler(S, t); } return { ok: {} };
}
// Fiche effacée : ses défis et sa place partent avec elle.
function oublier(S, uid) { if (S.f) { const F = base(S); F.L = F.L.filter(d => d.a !== uid && d.b !== uid); F.e = F.e.filter(u => u !== uid); F.v = F.v.filter(u => u !== uid); } }
// Tableau de bord : totaux d'équipe, sans initiales ; null s'ils ne réunissent pas trois joueurs (à un ou deux, ce serait le relevé d'une personne).
function relever(S, date) {
  const F = regler({ j: {}, f: JSON.parse(JSON.stringify(S.f || {})) }, +date), D = F.L.filter(d => !d.r), E = F.L.filter(d => d.r), des = L => new Set(L.flatMap(d => [d.a, d.b])).size, n = (L, f) => (des(L) >= 3 ? f(L) : null);
  const bilan = L => n(L, L => ({ encours: L.filter(d => !d.z).length, joues: L.filter(d => d.z && (d.g || d.x === 'egal')).length, sans: L.filter(d => d.x === 'sans').length, declines: L.filter(d => d.x === 'refus').length }));
  return { ouvre: module.exports.OUVRE, jours: GARDE / 24 / H, defis: bilan(D), echelle: bilan(E), inscrits: F.e.length >= 3 ? F.e.length : null };
}
module.exports = { ACTIONS, OUVRE, vue, agir, ouverts, ouvert, oublier, regler, relever };
