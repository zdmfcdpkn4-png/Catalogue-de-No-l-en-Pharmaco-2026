// Étalonnage du hockey d'arcade (arcade/jeux/hockey.js) par simulation, sans navigateur : des joueurs simulés enchaînent les niveaux jusqu'à leur
// première défaite. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/hockey-etalon.js [parties] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/hockey-etalon.js seuls [parties]     chaque niveau joué d'office par chaque profil (pas de sélection des meilleurs)
//         node outils/arcade/hockey-etalon.js detail <indice du niveau>   issue des descentes, points par but et ce qu'il reste : de quoi caler un niveau
//         node outils/arcade/hockey-etalon.js triche [parties]    marteleurs (doigt, clavier, gestes au hasard) : premier niveau et partie
//         node outils/arcade/hockey-etalon.js bloque [parties]    40 niveaux au hasard ou sans rien toucher : tout finit, au plus deux fois la durée normale
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.HOCKEY || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'hockey.js'));
const J = PharmacoArcadeNiveaux.hockey._coeur, PAS = J.PAS;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
const borne = (v, a, b) => Math.max(a, Math.min(b, v)), signe = v => v < 0 ? -1 : 1;
// reac : délai de décision (s) ; bruit : écart du viseur (m) ; doigt : écart du lâcher (part de l'armé) ; lit : part des bonnes lectures (coin ouvert, équipier libre) ;
// evite : adresse à contourner un défenseur ; reprise : part des tirs pris sans attendre après une passe ; loin : distance à laquelle il tire (m).
const PROFILS = {
  adroit: { reac: 0.16, bruit: 0.13, doigt: 0.055, lit: 0.93, evite: 0.85, reprise: 0.9, loin: 7.6 },
  moyen: { reac: 0.3, bruit: 0.24, doigt: 0.11, lit: 0.75, evite: 0.65, reprise: 0.5, loin: 7.6 },
  maladroit: { reac: 0.46, bruit: 0.36, doigt: 0.17, lit: 0.55, evite: 0.35, reprise: 0.2, loin: 8.8 },
};
// Un joueur simulé : il ne regarde l'écran que toutes les « reac » secondes.
const voie = (s, X) => !s.D.some(q => { const u = 1 - q.z / s.b.z; return u > 0.04 && Math.abs(q.x - s.b.x - (X - s.b.x) * u) < 0.55; });
function pilote(p, f) {
  let prochain = 0, cible = null, but = 0, att = -1, dx = 0, dy = -1, zt = 7, tRec = -9, patient = false;
  const reac = p.reac * f, viseur = s => {
    const T = s.T, G = s.G, m = J.BL, bon = alea() < p.lit; let X, Y;
    if (T.mode === 'cibles') { [X, Y] = J.CIBLES[s.cible]; }
    else {
      const E = G.E, mv = E.bal ? Math.sign(G.vx || 1) : 0; let c = bon ? (E.bal ? -mv : G.x > 0 ? -1 : 1) : (alea() < 0.5 ? -1 : 1); if (Math.abs(G.x) < 0.12 && !E.bal && bon) c = s.b.x > 0 ? -1 : 1; X = c * (m - 0.3); Y = E.nom === 'Culbuto' ? (bon ? 1.22 : 0.5) : E.nom === 'Auvent' ? (bon ? 0.2 : 1) : alea() < 0.5 ? 0.25 : 1.15;
      if (alea() < p.lit) for (const e of [c, -c]) if (voie(s, e * (m - 0.3))) { X = e * (m - 0.3); break; } // le coin que la défense laisse voir
      if (T.mur) { const d = s.b.x > 0.3 ? 1 : s.b.x < -0.3 ? -1 : alea() < 0.5 ? -1 : 1; X = d * (2 * T.hw) + (bon ? c : -c) * -0.95; Y = 0.3; }
      // La suite des quatre coins : il tente le coin attendu, sauf quand la garde le ferme.
      if (T.suite) { const q = J.CIBLES[s.seq[s.rg]], ferme = G.k === 'culbuto' && q[1] < 0.8 || G.k === 'auvent' && q[1] > 0.8; if (!ferme && alea() < p.lit) [X, Y] = q; }
    }
    return { X: X + gauss() * p.bruit * f * (T.mur ? 1.3 : 1), Y: borne(Y + gauss() * p.bruit * f * 0.7, 0.08, 1.7), X0: G && G.E.lit && bon ? -X * 0.9 : 0 };
  };
  return s => {
    if (s.ph === 'res') { J.patiner(s, 0, 0); cible = null; return; } const a = s.A[s.por], T = s.T;
    if (s.att !== att) { att = s.att; patient = alea() < p.lit; prochain = s.tr + reac * 0.6; zt = p.loin + gauss() * 1.1; if (T.mur) zt = 9 + alea() * 2; }
    if (s.arme) { if (!cible) { cible = viseur(s); but = J.REG.vert + T.fen / 2 + gauss() * p.doigt * f; } const u = borne(s.arme.p / Math.max(0.2, but - 0.05), 0, 1); J.viser(s, cible.X0 && u < 0.62 ? cible.X0 : cible.X * Math.min(1, u * 1.6), cible.Y * Math.min(1, 0.3 + u)); if (s.arme.p >= but) { J.lacher(s); cible = null; prochain = s.tr + reac; } return; }
    if (s.tr < prochain) return; prochain = s.tr + reac * (0.7 + alea() * 0.6);
    if (s.ph === 'contre') { const c = s.b, x = c.x - a.x, z = c.z + 1.4 * (0.4 + p.evite) - a.z; J.patiner(s, x, z); return; } if (s.ph !== 'jeu' || s.vol) { J.patiner(s, 0, 0); return; }
    let d = null; for (const q of s.D) if (q.z < a.z + 0.3 && (!d || Math.hypot(q.x - a.x, q.z - a.z) < Math.hypot(d.x - a.x, d.z - a.z))) d = q; const e = d ? Math.hypot(d.x - a.x, d.z - a.z) : 9;
    if (T.mode === 'cibles') { if (J.armer(s)) cible = null; return; }
    // La ligne de tir est-elle fermée par un défenseur ?
    const mur = !voie(s, -1.1) && !voie(s, 1.1), presse = s.tj > T.passif * (0.35 + 0.4 * (1 - p.lit)), recu = s.t - s.tRec < 0.5 && s.t > 0.6;
    // L'éclaircie s'annonce : celui qui lit le jeu garde le palet pour l'or ; au marché, il passe avant de tirer.
    const attend = T.eclair && !s.or && s.nuage < 2.6 && s.tj < T.passif - 3 && patient, veutOr = T.or && !s.or && !presse && patient;
    if (veutOr && a.z < 13) { const i = J.meilleur(s); if (J.ouvert(s, i) > (alea() < p.lit ? 0 : -1)) { J.passer(s, i); return; } }
    if (!attend) if (a.z < zt + (presse ? 3 : 1.5) && (!mur || alea() > p.lit) && (recu && alea() < p.reprise || presse || a.z < zt) || s.tj > T.passif - 2.2) { if (J.armer(s)) { cible = null; return; } }
    if (s.A.length > 1 && (e < 3.1 || a.z < zt + 2 && (mur || alea() < 0.35))) { let i = J.meilleur(s); if (alea() > p.lit) { do i = Math.floor(alea() * s.A.length); while (i === s.por); } if (J.ouvert(s, i) > (alea() < p.lit ? 0 : -1)) { J.passer(s, i); return; } }
    let x = T.mur ? 0 : -a.x * 0.12, y = a.z > zt - 1.2 ? -1 : 0; if (T.mur) { x = Math.abs(a.x) < 0.8 ? 0.4 * signe(a.x) : 0; } for (const k of s.K) if (k.z < a.z && a.z - k.z < 3 && Math.abs(k.x - a.x) < 1 && alea() < p.evite) x += signe(a.x - k.x);
    if (d && e < 3 && alea() < p.evite) { const c = Math.abs(a.x) > T.hw - 1.8 ? -signe(a.x) : signe(a.x - d.x + 0.3 * signe(-a.x)); x = c * (e < 1.8 ? 0.95 : 0.5); y = -0.8; } if (T.zone && a.z < 8) y = 0; if (s.A.length < 2 && a.z < 10 && alea() < 0.08 * p.lit) J.passer(s);
    J.patiner(s, x, y);
  };
}
const armeAuHasard = (min, max, vis) => () => { let t = 0, fin = 0; return s => { if (s.arme) { if (s.tr >= fin) J.lacher(s); else if (vis && !s._v) { s._v = 1; J.viser(s, (alea() - 0.5) * 2 * vis, alea() * 1.6); } } else if (s.tr >= t) { s._v = 0; J.armer(s); fin = s.tr + min + alea() * (max - min); t = s.tr + 0.1; } }; };
const TRICHES = {
  'touchers 6/s': () => { let t = 0; return s => { if (s.tr >= t) { t = s.tr + 1 / 6; J.passer(s); } }; },
  'tenir et lâcher sans viser': armeAuHasard(0.3, 0.9, 0),
  'tenir 0,6 s et lâcher, cadence fixe': armeAuHasard(0.6, 0.6, 0),
  'tenir, viser au hasard, lâcher': armeAuHasard(0.3, 1, 2.4),
  'tout droit puis lâcher au hasard': () => { const f = armeAuHasard(0.2, 1, 1.9)(); return s => { J.patiner(s, (alea() - 0.5) * 0.4, -1); if (s.A[s.por].z < 9) f(s); }; },
  'clavier, tout au hasard': () => { let t = 0; return s => { if (s.tr < t) return; t = s.tr + 0.05 + alea() * 0.12; const k = Math.floor(alea() * 5); if (k < 2) J.patiner(s, alea() * 2 - 1, alea() * 2 - 1); else if (k === 2) J.passer(s); else if (k === 3) J.armer(s); else if (s.arme) { J.viser(s, (alea() - 0.5) * 3, alea() * 1.4); J.lacher(s); } }; },
  'doigt tenu sans fin': () => s => { J.armer(s); },
  'rien': () => () => {},
};
function manche(n, joue, mem, graine) { const s = J.creer(n, graine, mem.elan); let k = 0; while (!s.fini && k++ < 40000) { joue(s); J.pas(s, PAS); s.evt.length = 0; } mem.elan = s.reussi && J.score(s) >= 2250 * J.coef(s); return s; }
const med = (T, u) => { T.sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor(u * (T.length - 1))]) : 0; };
const [, , a1, a2] = process.argv;
if (a1 === 'triche') {
  const K = +a2 || 300; for (const nom in TRICHES) { let r = 0, m = 0, tot = 0, nv = 0; for (let i = 0; i < K; i++) { const mem = {}; let p = 0; for (let n = 0; n < 20; n++) { const s = manche(n, TRICHES[nom](), mem, 900 + i * 37 + n), v = J.score(s); p += v; if (!n) { r += s.reussi; m = Math.max(m, v); } if (!s.reussi) { nv += n; break; } } tot += p; } console.log(nom.padEnd(38), 'premier niveau réussi', (100 * r / K).toFixed(1) + ' %, meilleur', m, '| partie moyenne', Math.round(tot / K), 'niveaux', (nv / K).toFixed(2)); }
} else if (a1 === 'seuls') {
  const K = +a2 || 200; for (const nom in PROFILS) { if (process.argv[4] && process.argv[4] !== nom) continue; const T = []; for (let n = 0; n < 16; n++) { let r = 0, d = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], Math.max(0.7, 1 + gauss() * 0.1)), {}, 40 + i * 17 + n * 3); r += s.reussi; d += s.tr; if (s.reussi) S.push(J.score(s) / J.coef(s)); } T.push(`${n + 1}: ${Math.round(100 * r / K)}% ${Math.round(d / K)}s ${med(S, 0.5)}/${med(S, 0.95)}`); } console.log(nom.padEnd(10), T.join(' | ')); }
} else if (a1 === 'bloque') {
  const K = +a2 || 6; let plus = 0, ou = '', ko = 0; for (let n = 0; n < 40; n++) for (let i = 0; i < K; i++) for (const nom of Object.keys(TRICHES)) { const j = TRICHES[nom](), s = J.creer(n, i * 91 + n); let k = 0; while (!s.fini && k++ < 40000) { j(s); J.pas(s, PAS); if (!isFinite(s.b.x + s.b.z + s.mult + J.score(s)) || s.A.some(a => !isFinite(a.x + a.z))) { ko++; break; } s.evt.length = 0; } if (!s.fini) ko++; if (s.tr > plus) { plus = s.tr; ou = nom + ', niveau ' + (n + 1); } } console.log('plus longue manche :', plus.toFixed(0), 's (' + ou + ') | anomalies :', ko);
} else if (a1 === 'detail') {
  const n = +a2 || 0; for (const nom in PROFILS) { const R = {}, Q = [], E = [], V = []; let j = 0, ok = 0, d = 0; for (let i = 0; i < 60; i++) { const s = manche(n, pilote(PROFILS[nom], 1), {}, 50 + i * 7); d += s.tr; if (s.reussi) { ok++; V.push(J.score(s) / J.coef(s)); Q.push(100 * s.pts / (s.T.corde ? Math.max(s.T.but, s.buts) : s.T.but)); E.push(100 * J.economie(s)); } for (const f of s.faits) { R[f] = (R[f] || 0) + 1; j++; } } console.log(nom.padEnd(10), 'réussi', Math.round(100 * ok / 60) + ' %', Math.round(d / 60) + ' s, score', med(V, 0.5) + '/' + med(V, 0.95) + ' |', Object.entries(R).map(([k, v]) => k + ' ' + Math.round(100 * v / j) + '%').join(', '), '| par but', med(Q, 0.2), med(Q, 0.5), med(Q, 0.8), med(Q, 0.97), '| reste', med(E, 0.2), med(E, 0.5), med(E, 0.8)); }
} else {
  const K = +a1 || 500; for (const nom in PROFILS) {
    if (a2 && a2 !== nom) continue; const tout = [], par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0;
    for (let i = 0; i < K; i++) { const f = Math.max(0.7, 1 + gauss() * 0.1), mem = {}; for (let n = 0; n < 60; n++) { if (n < 16) att[n]++; const s = manche(n, pilote(PROFILS[nom], f), mem, 5000 + i * 131 + n * 7), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [] }, v = J.score(s) / J.coef(s); r.j++; r.t += s.tr; temps += s.tr; pts += J.score(s); if (!s.reussi) break; r.g++; niv++; r.sc.push(v); tout.push(v); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '));
    console.log('   réussite, durée, score médian et 95e centile ramenés au niveau 1 :', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? med(r.sc, 0.5) + '/' + med(r.sc, 0.95) : '-'}`).join(' | '));
    const pc = v => (100 * tout.filter(x => x >= v).length / tout.length).toFixed(1) + ' %'; console.log('   niveaux réussis : argent ou mieux', pc(1875) + ', or ou mieux', pc(2250) + ', platine', pc(2450), '| médiane', med(tout, 0.5));
  }
}
