// Tableau de bord de fréquentation : réservé à l'administration (code ADMIN_CODE, vérifié ici à chaque demande).
// Deux usages :
//  1. Lecture des statistiques ({ admin, action: 'stats' }) : calculées à partir de ce que le magasin garde déjà
//     (enigme.json : fiches et parties ; participants.json : la liste ; votes.json : le palmarès), et du journal des
//     connexions s'il est allumé. Rien n'est écrit. Les statistiques nominatives ne sortent qu'avec le code d'administration.
//  2. Journal des connexions ({ code, prenom?, journal: [...] }), envoyé par stats.js en temps réel : à chaque connexion et à
//     la première ouverture d'un module dans la journée (décision du 29 novembre, après le passage en Vercel Pro).
//     ÉTEINT PAR DÉFAUT : sans la variable STATS_JOURNAL=1, la demande est refusée poliment sans aucune lecture ni écriture
//     du magasin.
//     Allumé, il garde un seul fichier, frequentation.json : par jour, pour chaque joueur identifié sur l'appareil, son nombre
//     de connexions, les modules ouverts (oui ou non), le type d'appareil (téléphone ou ordinateur) et l'heure de sa
//     dernière activité ; sans joueur identifié, des compteurs anonymes ; les heures de connexion, toujours sans nom.
//     Ni adresse IP, ni empreinte du navigateur, ni outil tiers.
// Le module peut manquer ou tomber en panne sans rien changer aux pages des joueurs.
const crypto = require('crypto');
const { get, put } = require('@vercel/blob');

const FILE_JOUEURS = 'enigme.json', FILE_LISTE = 'participants.json', FILE_VOTES = 'votes.json', FILE_JOURNAL = 'frequentation.json';
const MODULES = ['catalogue', 'sapin', 'pharmacogames', 'enquete', 'palmares', 'podcast'];
const PRENOM = /^\p{L}+(?:[-']\p{L}+)*$/u;
const JOUR = /^\d{4}-\d{2}-\d{2}$/;
const ACTIF = 7; // jours : « actif sur 7 jours »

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
    (r.g || []).forEach(g => g && (g.e || []).forEach(ajoute));
  }
  for (const x of Object.values(j.x || {})) ajoute(x);
  return T;
}
const typeDe = r => (!r ? '' : r.e ? 'jeu' : r.g ? 'duo' : r.q ? 'quiz' : 'question');

function calculer(joueurs, liste, votes, journal, auj) {
  const jours = {}, heures = new Array(24).fill(0), grille = {}, portes = [], gouttes = new Array(25).fill(0);
  const brigades = [0, 1, 2, 3, 4].map(b => ({ b, membres: 0, actifs: 0, portes: 0 }));
  const jour = d => jours[d] || (jours[d] = { joueurs: 0, actions: 0, inscriptions: 0, votes: 0 });
  for (let n = 1; n <= 25; n++) portes.push({ n, type: '', lances: 0, libres: 0 });

  const fiches = Object.keys(joueurs).map(cle => {
    const j = joueurs[cle] || {}, T = instants(j), vus = new Set();
    for (const t of T) { const d = jourDe(t), hh = heureDe(t); jour(d).actions++; vus.add(d); heures[hh]++; (grille[d] || (grille[d] = new Array(24).fill(0)))[hh]++; }
    vus.forEach(d => jour(d).joueurs++);
    if (Number.isFinite(j.t)) jour(jourDe(j.t)).inscriptions++;
    for (const [n, r] of Object.entries(j.r || {})) { const P = portes[Number(n) - 1]; if (P) { P.lances++; P.type = P.type || typeDe(r); } }
    for (const [k, v] of Object.entries(j.l2 || {})) { const P = portes[parseInt(k, 10) - 1]; if (P && Number.isInteger(v)) P.libres += v; }
    for (const n of Object.keys(j.s || {})) if (gouttes[Number(n) - 1] !== undefined) gouttes[Number(n) - 1]++;
    const derniere = Math.max(Number.isFinite(j.t) ? j.t : 0, ...T, 0) || null;
    const actif = derniere && ecart(jourDe(derniere), auj) < ACTIF;
    const B = brigades[j.b];
    if (B) { B.membres++; B.portes += Object.keys(j.r || {}).length; if (actif) B.actifs++; }
    return {
      cle, nom: j.l || j.p || cle, pseudo: j.p || '', liste: Boolean(j.l), b: Number.isInteger(j.b) ? j.b : null,
      a: Array.isArray(j.a) && j.a.every(Number.isInteger) ? j.a : null, // avatar, pour le dessin du meeple
      inscrit: Number.isFinite(j.t) ? j.t : null, portes: Object.keys(j.r || {}).length, gouttes: Object.keys(j.s || {}).length,
      libres: Object.values(j.l2 || {}).reduce((s, v) => s + (Number.isInteger(v) ? v : 0), 0), enquete: Object.keys(j.x || {}).length,
      joursActifs: vus.size, derniere,
    };
  });

  const V = Object.values(votes || {});
  for (const v of V) if (v && Number.isFinite(v.t)) jour(jourDe(v.t)).votes++;
  const pris = new Set(fiches.filter(f => f.liste).map(f => norm(f.nom)));
  const noms = (liste || []).filter(x => typeof x === 'string');

  const sortie = {
    auj,
    journal: { allume: journalAllume() },
    resume: {
      liste: noms.length, inscrits: fiches.length, inscritsListe: fiches.filter(f => f.liste).length,
      actifsAuj: fiches.filter(f => f.derniere && jourDe(f.derniere) === auj).length,
      actifs7: fiches.filter(f => f.derniere && ecart(jourDe(f.derniere), auj) < ACTIF).length,
      gouttes: gouttes.reduce((s, x) => s + x, 0), votes: V.length,
    },
    jours: Object.keys(jours).sort().map(d => Object.assign({ d }, jours[d])),
    heures, grille, portes, gouttes, brigades, // grille : actions du concours par jour et par heure (carte de chaleur)
    joueurs: fiches,
    nonInscrits: noms.filter(x => !pris.has(norm(x))).sort((a, b) => a.localeCompare(b, 'fr')),
  };

  // Journal des connexions, s'il existe : agrégats par jour et totaux par joueur.
  if (journal && typeof journal === 'object') {
    const J = [], parJoueur = {};
    for (const d of Object.keys(journal).filter(x => JOUR.test(x)).sort()) {
      const e = journal[d] || {}, M = Object.fromEntries(MODULES.map(m => [m, 0])), app = { t: 0, o: 0 };
      let c = 0, n = 0;
      for (const [cle, x] of Object.entries(e.j || {})) {
        n++; c += x.c || 0;
        (x.m || []).forEach(m => { if (m in M) M[m]++; });
        if (/t/.test(x.a || '')) app.t++;
        if (/o/.test(x.a || '')) app.o++;
        const p = parJoueur[cle] || (parJoueur[cle] = { connexions: 0, jours: 0, dernier: null });
        p.connexions += x.c || 0; p.jours++; p.dernier = Math.max(p.dernier || 0, x.h || 0) || p.dernier;
      }
      const an = e.an || {};
      (an.m || []).forEach((v, i) => { if (MODULES[i]) M[MODULES[i]] += v || 0; });
      J.push({ d, connexions: c + (an.c || 0), joueurs: n, anonymes: an.c || 0, modules: M, appareils: { t: app.t + ((an.a || [])[0] || 0), o: app.o + ((an.a || [])[1] || 0) }, heures: Array.isArray(e.hs) ? e.hs : new Array(24).fill(0) });
    }
    sortie.journal.jours = J;
    for (const f of fiches) if (parJoueur[f.cle]) f.connexions = parJoueur[f.cle];
  }
  return sortie;
}

// Fusion d'un rapport d'appareil dans le journal (temps réel : l'appareil envoie l'état de sa journée et ce qui a changé
// depuis son dernier envoi réussi). Joueur identifié : idempotent (maximum des connexions, union des modules et des
// appareils, dernière activité la plus tardive). Appareil sans joueur identifié et heures de connexion : seuls les
// changements sont additionnés (dc nouvelles connexions, dm modules ouverts pour la première fois du jour, dh nouvelles
// heures, n première fois du jour pour cet appareil).
function fusionner(journal, cle, R) {
  for (const r of R) {
    const e = journal[r.j] || (journal[r.j] = {});
    if (cle) {
      const J = e.j || (e.j = {}), x = J[cle] || (J[cle] = { c: 0, m: [], a: '', h: 0 });
      x.c = Math.max(x.c, r.c);
      x.m = MODULES.filter(m => x.m.includes(m) || r.m.includes(m));
      x.a = ['t', 'o'].filter(a => x.a.includes(a) || r.a === a).join('');
      x.h = Math.max(x.h || 0, r.h || 0);
    } else {
      const an = e.an || (e.an = { c: 0, m: MODULES.map(() => 0), a: [0, 0] });
      an.c += r.dc;
      MODULES.forEach((m, i) => { if (r.dm.includes(m)) an.m[i]++; });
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
    R.push({ j: r.j, c, m: modules(r.m), a: r.a === 't' ? 't' : 'o', h, dc, dm: modules(r.dm), dh: heures(r.dh), n: r.n === true });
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
    if (!codeOk(b.code, process.env.VOTE_CODE)) return res.status(401).json({ error: 'code' });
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
        fusionner(o, cle, R);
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

  // Lecture : code d'administration exigé, rien d'autre ne l'ouvre.
  if (!process.env.ADMIN_CODE || !stockage()) return res.status(503).json({ error: 'indisponible' });
  if (!codeOk(b.admin, process.env.ADMIN_CODE)) return res.status(401).json({ error: 'code' });
  if (b.action !== 'stats') return res.status(400).json({ error: 'action' });
  try {
    const [J, L, V, F] = await Promise.all([
      lireJson(FILE_JOUEURS, {}), lireJson(FILE_LISTE, { noms: [] }), lireJson(FILE_VOTES, {}),
      journalAllume() ? lireJson(FILE_JOURNAL, {}) : Promise.resolve({ o: null }),
    ]);
    const noms = L.o && Array.isArray(L.o.noms) ? L.o.noms : [];
    return res.status(200).json(calculer(J.o || {}, noms, V.o || {}, F.o, PARIS.format(handler.maintenant())));
  } catch (e) {
    console.error('stats', e);
    return res.status(500).json({ error: 'serveur' });
  }
}
handler.maintenant = () => new Date(); // remplaçable par le banc d'essai
module.exports = handler;
