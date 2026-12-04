// Groupe restreint : quelques joueurs à part du groupe principal, qui jouent les mêmes portes mais ne sont classés
// qu'entre eux, sans brigade ni enquête, avec leur propre palmarès. Le serveur les reconnaît à leur code, distinct du code
// d'équipe (VOTE_CODE) et du code d'administration. Leurs fiches vivent dans leur propre fichier (FILE_JOUEURS), leurs votes
// aussi (FILE_VOTES) : rien du groupe ne sort vers le groupe principal, puisque ses fichiers n'y sont jamais lus.
// `aussi` : des noms de la liste principale dont la fiche, unique et jouée une fois, compte aussi dans le groupe restreint.
// La configuration { code, noms, aussi } vit dans le magasin privé (FILE), posée par l'administration (action `restreint`
// de api/enigme.js), jamais dans le dépôt. Sans configuration, aucun code de groupe n'est reconnu : tout reste comme avant.
const crypto = require('crypto');
const { get, put } = require('@vercel/blob');

const FILE = 'restreint.json', FILE_JOUEURS = 'enigme-restreint.json', FILE_VOTES = 'votes-restreint.json';
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const digest = s => crypto.createHash('sha256').update(s).digest();
const memeCode = (c, attendu) => typeof c === 'string' && c.length <= 64 && typeof attendu === 'string' && Boolean(attendu) &&
  crypto.timingSafeEqual(digest(norm(c.trim())), digest(norm(attendu.trim())));
const noms = L => (Array.isArray(L) ? L.filter(x => typeof x === 'string') : []);

// Relue au plus toutes les 15 secondes par instance ; l'écriture par l'administration la remet à jour aussitôt.
let cache = { t: 0, v: null };
async function lire() {
  if (Date.now() - cache.t < 15000) return cache.v;
  const r = await get(FILE, { access: 'private', useCache: false });
  let v = null;
  if (r && r.statusCode === 200) {
    const o = JSON.parse((await new Response(r.stream).text()) || 'null');
    if (o && typeof o.code === 'string' && o.code) v = { code: o.code, noms: noms(o.noms), aussi: noms(o.aussi) };
  }
  cache = { t: Date.now(), v };
  return v;
}
async function ecrire(v) {
  await put(FILE, v ? JSON.stringify(v) : '', { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60, allowOverwrite: true });
  cache = { t: Date.now(), v };
}
// La configuration du groupe si `c` est son code, sinon rien. Un magasin injoignable vaut « pas de groupe ».
async function duCode(c) {
  if (typeof c !== 'string' || !c.trim() || c.length > 64) return null;
  try { const v = await lire(); return v && memeCode(c, v.code) ? v : null; } catch (e) { return null; }
}
// Les noms que le groupe voit dans son menu : les siens, puis ceux de la liste principale qui y comptent aussi.
const liste = v => v.noms.concat(v.aussi);

module.exports = { FILE, FILE_JOUEURS, FILE_VOTES, lire, ecrire, duCode, liste, memeCode, norm };
