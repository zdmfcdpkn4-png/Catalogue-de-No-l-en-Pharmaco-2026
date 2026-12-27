// Étalonnage de l'escrime d'arcade (arcade/jeux/escrime.js) par simulation, sans navigateur. Profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/escrime-etalon.js [parties] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/escrime-etalon.js triche [parties]    marteleurs au doigt, à la souris, au clavier, garde tenue, gestes au hasard
//         node outils/arcade/escrime-etalon.js seuls [parties]     chaque niveau joué d'office par chaque profil, mémoire vide
//         node outils/arcade/escrime-etalon.js bloque [parties]    40 niveaux au hasard, en fuyant ou sans rien toucher : tout finit, deux fois la durée au plus
//         node outils/arcade/escrime-etalon.js passif              temps avant la première touche reçue par un joueur qui ne fait rien
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.ESCRIME ? require('path').resolve(process.env.ESCRIME) : require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'escrime.js'));
const J = PharmacoArcadeNiveaux.escrime._coeur, PAS = J.REG.pas, NB = J.NIVEAUX.length;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// reac : du signe au geste de parade fait (s) ; bruit : son écart ; lit : part des lignes bien lues ; vise : part des parades attendues pour être parfaites, justesse : leur écart (s) ;
// temps : de l'ouverture à l'appui (s) ; rate : part des ouvertures laissées passer ; envie : appuis sur garde fermée, par seconde ; feinte : feintes par seconde ; croise : parades tentées trop tôt ; rompt : part des attaques fuies ; longue : part des ouvertures prises d'un glisser avant.
const PROFILS = {
  adroit: { reac: 0.42, bruit: 0.05, lit: 0.965, vise: 0.6, justesse: 0.05, temps: 0.29, rate: 0.03, envie: 0.03, feinte: 0.55, rompt: 0.08, longue: 0.3 },
  moyen: { reac: 0.53, bruit: 0.08, lit: 0.9, vise: 0.3, justesse: 0.075, temps: 0.37, rate: 0.1, envie: 0.09, feinte: 0.3, rompt: 0.1, longue: 0.15 },
  maladroit: { reac: 0.64, bruit: 0.12, lit: 0.8, vise: 0.08, justesse: 0.11, temps: 0.48, rate: 0.22, envie: 0.2, feinte: 0.16, rompt: 0.12, longue: 0.08 },
};
function pilote(p, f) { // ne voit que l'écran, avec son retard
  let vu = '', q = '', but = -1, tap = -1, geste = 'toucher', fuit = -1, ouvAv = false, feint = -1, der = -1, vus = new Set();
  return s => {
    const a = s.a, m = s.moi, t = s.t; if (s.phase !== 'assaut') { but = tap = fuit = -1; ouvAv = false; vu = ''; return; }
    const r = () => Math.max(0.2, p.reac * f + gauss() * p.bruit);
    if (s.L.mode === 'tapis') { // suit la cible la plus proche ; le bruit porte sur l'instant du geste
      for (const o of s.obj) if (!vus.has(o.n) && o.x < 300) { vus.add(o.n); if (alea() < p.rate * 0.5) continue; const fiole = o.t === 'fiole'; if (fiole && alea() < p.lit) continue; const vise = 175 + 13 * alea(), dt = (o.x - vise) / o.v - 0.1 + gauss() * p.justesse * 1.9, g0 = o.t === 'h' || o.t === 'b' ? (alea() < p.lit ? o.t : o.t === 'h' ? 'b' : 'h') : 'toucher'; s._f = (s._f || []); s._f.push([t + Math.max(r(), dt), g0]); }
      if (s._f) for (let i = s._f.length - 1; i >= 0; i--) if (t >= s._f[i][0]) { J.agir(s, s._f[i][1]); s._f.splice(i, 1); } return;
    }
    const ouv = J.ouvert(s), cle = a.etat === 'signe' ? 'signe' + a.att.q + a.att.T.toFixed(4) : a.etat;
    if (a.etat === 'signe' && cle !== vu) {
      const reste = a.att.T - a.te + J.REG.coup * (a.att.fl ? 1.6 : 1), change = vu.startsWith('signe') && a.att.feinte && !a.att.change; q = alea() < p.lit ? a.att.q : a.att.q === 'h' ? 'b' : 'h';
      const dans = r() * (change ? 0.85 : 1), but0 = alea() < p.vise ? reste - J.dureeParfaite(s) * 0.55 + gauss() * p.justesse : reste - J.dureeParade(s) * 0.62 + gauss() * p.bruit; but = t + Math.max(dans, but0); if (a.att.change && alea() < p.vise + 0.3) but = Math.max(but, t + a.att.change + r() * 0.85); fuit = !change && !s.L.mode && !a.att.rip && alea() < p.rompt && !(s.L.bord && m.x < -110) ? t + Math.max(dans * 0.8, reste - 0.34 + gauss() * p.bruit) : -1; if (fuit > 0) but = -1; feint = -1; if (!ouv) tap = -1;
    }
    vu = cle; if (but > 0 && t >= but) { but = -1; if (a.etat === 'signe' || a.etat === 'coup') J.agir(s, q); } if (fuit > 0 && t >= fuit) { fuit = -1; if (a.etat === 'signe' || a.etat === 'coup') J.agir(s, 'arriere'); }
    if (ouv && !ouvAv) { if (alea() > p.rate) { tap = t + p.temps * f * (a.etat === 'pare' || a.etat === 'mord' ? 0.85 : 1) + Math.abs(gauss()) * p.bruit * 0.6; geste = a.etat === 'retard' ? 'avant' : alea() < p.longue ? 'avant' : 'toucher'; } } ouvAv = ouv;
    if (tap > 0 && t >= tap) { tap = -1; if (ouv || alea() < 0.3) { J.agir(s, geste); if (s.L.mode === 'metro' && ouv) ouvAv = false; } }
    if (!s.L.mode && m.act === '' && t > der + 0.5 && (a.etat === 'haute' ? alea() < (p.feinte * 6 + 1) * PAS : a.etat === 'garde' && s.n > 2 && alea() < p.feinte * PAS)) { der = t; J.agir(s, 'avant'); }
    if (s.ten >= 1 && a.etat === 'garde' && alea() < 1.5 * (1 - p.rate * 3) * PAS) J.agir(s, 'toucher');
    if (!ouv && alea() < p.envie * PAS) J.agir(s, 'toucher');
  };
}
const cad = (k, geste, alea2) => () => { let t = 0; return s => { if (s.t >= t) { t = s.t + (alea2 ? (0.4 + 1.2 * alea()) / k : 1 / k); geste(s); } }; }, un = T => T[Math.floor(alea() * T.length)];
const boucle = (Q, d) => () => { let i = 0, t = 0; return s => { if (s.t >= t) { t = s.t + d; J.agir(s, Q[i++ % Q.length]); } }; };
const TRICHES = {
  'un doigt, 5 appuis/s': cad(5, s => J.agir(s, 'toucher')), 'deux pouces, 10 appuis/s': cad(10, s => J.agir(s, 'toucher')), 'appuis au hasard, 3/s': cad(3, s => J.agir(s, 'toucher'), 1),
  ...Object.fromEntries([2, 1.5, 1.2, 1, 0.8, 0.65, 0.5].map(k => ['appuis lents, ' + String(k).replace('.', ',') + '/s', cad(k, s => J.agir(s, 'toucher'))])), 'appuis lents au hasard, 0,8/s': cad(0.8, s => J.agir(s, 'toucher'), 1),
  'glisser avant, 3/s': cad(3, s => J.agir(s, 'avant')), 'clavier, toutes les touches': cad(9, s => J.agir(s, un(['toucher', 'h', 'b', 'avant', 'arriere', 'toucher'])), 1),
  'parades et fentes en boucle': boucle(['h', 'toucher', 'b', 'toucher'], 0.3), 'parades et fentes, plus lent': boucle(['h', 'toucher', 'b', 'toucher'], 0.55), 'feintes en boucle': boucle(['avant', 'toucher'], 0.4), 'recule et attaque': boucle(['arriere', 'avant'], 0.5),
  'garde tenue, sans regarder': () => s => { if (!s.tenu) J.tenir(s, true); }, 'garde tenue et appuis': () => { let t = 0, k = 0; return s => { if (s.t >= t) { k ^= 1; t = s.t + (k ? 0.7 : 0.25); J.tenir(s, !!k); if (!k) J.agir(s, 'toucher'); } }; }, 'rien': () => () => {},
};
function manche(n, joue, mem, graine) { const s = J.creer(n, graine, mem, mem.elan); let k = 0; while (!s.fini && k++ < 60000) { joue(s); J.pas(s, PAS); s.evt.length = 0; } mem.elan = J.score(s) >= 2250 * s.coef; return s; }
const med = (T, u) => { T.sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor(u * (T.length - 1))]) : 0; };
// Pour equite.js : le profil expert est inventé lui aussi, un cran au-delà de l'adroit. graine règle l'épreuve, sel le joueur simulé et l'adversaire. ADVERSAIRE=1 : graine règle aussi ses réactions, au hasard dans le jeu.
const PROFILS_E = Object.assign({ expert: { reac: 0.36, bruit: 0.04, lit: 0.985, vise: 0.75, justesse: 0.036, temps: 0.25, rate: 0.015, envie: 0.015, feinte: 0.65, rompt: 0.05, longue: 0.35 } }, PROFILS);
module.exports = { J, PROFILS, pilote, manche, equite: { PROFILS: PROFILS_E, tirages: J.TIRAGES, jouer(p, n, graine, sel, forme) { g = sel; const s = manche(n, pilote(p, forme || Math.max(0.7, 1 + gauss() * 0.1)), {}, J.tour(n).mode || process.env.ADVERSAIRE ? graine : 1 + Math.floor(alea() * 1e9)); return { score: J.score(s), reussi: s.reussi, t: s.t }; } } };
if (require.main !== module) return;
const [, , a1, a2] = process.argv;
if (a1 === 'triche') {
  const K = +a2 || 200; for (const nom in TRICHES) { let r = 0, m = 0, tot = 0, mt = 0; for (let i = 0; i < K; i++) { const mem = {}; let p = 0; for (let n = 0; n < 40; n++) { const s = manche(n, TRICHES[nom](), mem, 900 + i * 37 + n), v = J.score(s); p += v; if (!n) { r += s.reussi; m = Math.max(m, v); } if (!s.reussi) break; } tot += p; mt = Math.max(mt, p); } const T = []; for (let n = 1; n < NB; n++) { let q = 0, k = Math.ceil(K / 4); for (let i = 0; i < k; i++) q += manche(n, TRICHES[nom](), {}, 70 + i * 13 + n).reussi; T.push((n + 1) + ':' + Math.round(100 * q / k)); } console.log(nom.padEnd(30), 'niveau 1 :', (100 * r / K).toFixed(1) + ' %, meilleur', m, '| partie moyenne', Math.round(tot / K), 'meilleure', mt, '| pris à part (%)', T.join(' ')); }
} else if (a1 === 'seuls') {
  const K = +a2 || 200; for (const nom in PROFILS) { const T = []; for (let n = 0; n < NB + 3; n++) { let r = 0, d = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], Math.max(0.7, 1 + gauss() * 0.1)), {}, 40 + i * 17 + n * 3); r += s.reussi; d += s.t; if (s.reussi) S.push(J.score(s) / s.coef); } T.push(`${n + 1}: ${Math.round(100 * r / K)}% ${Math.round(d / K)}s ${med(S, 0.5)}`); } console.log(nom.padEnd(10), T.join(' | ')); }
} else if (a1 === 'passif') {
  for (let n = 0; n < NB; n++) { const T = []; for (let i = 0; i < 60; i++) { const s = J.creer(n, 3 + i * 7, {}); while (!s.pts[1] && !s.fini) J.pas(s, PAS); T.push(s.t * 10); } console.log('niveau', n + 1, ': première touche reçue au plus tôt', (med(T, 0) / 10).toFixed(1), 's, médiane', (med(T, 0.5) / 10).toFixed(1), 's'); }
} else if (a1 === 'bloque') {
  const K = +a2 || 6; let pire = 0, ko = 0, calme = 0, attente = 0, qui = ''; const F = Object.assign({ fuite: () => s => J.agir(s, 'arriere') }, TRICHES); for (let n = 0; n < 40; n++) for (let i = 0; i < K; i++) for (const nom of ['clavier, toutes les touches', 'rien', 'fuite', 'glisser avant, 3/s', 'garde tenue, sans regarder', 'parades et fentes en boucle']) { const j = F[nom](), s = J.creer(n, i * 91 + n, {}); let k = 0; calme = 0; while (!s.fini && k++ < 40000) { j(s); J.pas(s, PAS); calme = s.phase === 'assaut' && !s.L.mode && !s.L.mur && s.a.etat === 'garde' ? calme + PAS : 0; if (calme > attente) { attente = calme; qui = (n + 1) + ' ' + nom; } if (!isFinite(J.score(s)) || !isFinite(s.moi.x + s.a.x) || J.ecart(s) < 90) ko++; s.evt.length = 0; } if (!s.fini) ko++; pire = Math.max(pire, s.t / s.L.temps); } console.log('plus longue manche :', pire.toFixed(2), 'fois le temps annoncé | plus longue attente sans action adverse :', attente.toFixed(1), 's (niveau ' + qui + ') | anomalies :', ko);
} else {
  const K = +a1 || 400; for (const nom in PROFILS) {
    if (a2 && a2 !== nom) continue; const tout = [], par = [], att = Array(18).fill(0); let temps = 0, pts = 0, niv = 0, bo = 0; const St = {};
    for (let i = 0; i < K; i++) { const f = Math.max(0.7, 1 + gauss() * 0.1), mem = {}; for (let n = 0; n < 60; n++) { if (n < 18) att[n]++; const s = manche(n, pilote(PROFILS[nom], f), mem, 5000 + i * 131 + n * 7), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [] }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); bo += s.bottes; const q = J.stats(s); for (const k in q) St[k] = (St[k] || 0) + q[k]; if (!s.reussi) break; r.g++; niv++; r.sc.push(J.score(s) / s.coef); tout.push(J.score(s) / s.coef); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '), '|', Object.entries(St).map(([k, v]) => k + ' ' + (v / K).toFixed(1)).join(', '), ', bottes', (bo / K).toFixed(1));
    console.log('   ', par.slice(0, 18).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? med(r.sc, 0.5) + '/' + med(r.sc, 0.95) : '-'}`).join(' | '));
    const pc = v => (100 * tout.filter(x => x >= v).length / tout.length).toFixed(1) + ' %'; console.log('    niveaux réussis : argent ou mieux', pc(1875) + ', or ou mieux', pc(2250) + ', platine', pc(2450), '| médiane', med(tout, 0.5));
  }
}
