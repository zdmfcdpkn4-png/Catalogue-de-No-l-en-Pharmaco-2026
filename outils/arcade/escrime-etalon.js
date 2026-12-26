// Étalonnage de l'escrime d'arcade (arcade/jeux/escrime.js) par simulation, sans navigateur. Profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/escrime-etalon.js [parties] [adroit|moyen|maladroit]   la partie complète, niveau par niveau
//         node outils/arcade/escrime-etalon.js triche [parties]    marteleurs au doigt, à la souris, au clavier, gestes au hasard
//         node outils/arcade/escrime-etalon.js seuls [parties]     chaque niveau joué d'office par chaque profil, mémoire vide
//         node outils/arcade/escrime-etalon.js bloque [parties]    40 niveaux au hasard, en fuyant ou sans rien toucher : tout finit, deux fois la durée au plus
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = {};
require(process.env.ESCRIME || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'escrime.js'));
const J = PharmacoArcadeNiveaux.escrime._coeur, PAS = J.REG.pas;
let g = 77; const alea = () => { g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.7;
// reac : du signe au geste de parade fait (s) ; bruit : son écart ; lit : part des lignes bien lues ; vise : part des parades retardées pour être parfaites ; temps : de l'ouverture au toucher (s) ;
// oeil : erreur sur la distance (cm) ; loin : part des touchers tentés hors de mesure ; envie : touchers sur garde fermée, par seconde ; feinte : feintes par seconde quand rien ne vient ; rompt : part des attaques fuies ; temps2 : part des attaques prises de vitesse.
const PROFILS = {
  adroit: { reac: 0.43, bruit: 0.06, lit: 0.96, vise: 0.6, temps: 0.3, oeil: 6, loin: 0.05, envie: 0.03, feinte: 0.75, rompt: 0.05, prise: 0.3 },
  moyen: { reac: 0.53, bruit: 0.09, lit: 0.88, vise: 0.25, temps: 0.39, oeil: 12, loin: 0.15, envie: 0.09, feinte: 0.4, rompt: 0.1, prise: 0.1 },
  maladroit: { reac: 0.64, bruit: 0.12, lit: 0.8, vise: 0.05, temps: 0.48, oeil: 20, loin: 0.35, envie: 0.18, feinte: 0.22, rompt: 0.15, prise: 0.03 },
};
function pilote(p, f) { // ne voit que l'écran, avec son retard
  let vu = '', q = '', but = -1, tap = -1, lache = -1, fuit = -1, err = gauss() * p.oeil, chg = 0, ouvAv = false, tenu = -1, main = 0, dxVu = 0;
  return s => {
    const a = s.a, m = s.moi, d = J.ecart(s), t = s.t, all = J.allonge(s), ouv = J.ouvert(s); if (s.phase !== 'assaut') { J.bouger(s, 0); but = tap = lache = fuit = -1; ouvAv = false; vu = ''; return; }
    if ((chg -= PAS) < 0) { chg = 0.5 + alea(); err = gauss() * p.oeil; }
    const r = () => Math.max(0.2, p.reac * f + gauss() * p.bruit), cle = a.etat + (a.att && a.etat === 'signe' ? a.att.q + a.att.T.toFixed(3) : '');
    if (a.etat === 'signe' && cle !== vu) {
      const reste = a.att.T - a.te + J.REG.coup, change = vu.startsWith('signe') && a.att.feinte && !a.att.change; q = alea() < p.lit ? a.att.q : a.att.q === 'h' ? 'b' : 'h'; let dans = r() * (change ? 0.85 : 1); const but0 = alea() < p.vise ? reste - 0.08 + gauss() * 0.045 : reste - 0.2 + gauss() * p.bruit; but = t + Math.max(dans, but0); if (a.att.change && alea() < p.vise + 0.2) but = Math.max(but, t + a.att.change + r() * 0.85);
      fuit = !change && alea() < p.rompt ? t + r() * 0.7 : -1; if (!a.att.rip && J.ouvert(s) && alea() < p.prise && d < all) { tap = t + p.temps * f; }
    }
    vu = cle;
    if (but > 0 && t >= but) { but = -1; if (a.etat === 'signe' || a.etat === 'coup') J.agir(s, q); }
    if (ouv && !ouvAv && a.etat !== 'signe') { if (tenu > 0) lache = t + p.temps * 0.85 * f + Math.abs(gauss()) * 0.03; else tap = t + p.temps * f * (a.etat === 'pare' ? 0.85 : 1) + Math.abs(gauss()) * 0.05; } ouvAv = ouv;
    if (tenu > 0 && (t >= lache && lache > 0)) { tenu = lache = -1; if (d < all + err) J.agir(s, 'toucher'); else { J.baisser(s); if (ouv) tap = t + 0.12; } }
    else if (tenu > 0 && lache < 0 && t > tenu + 0.75) { tenu = -1; J.baisser(s); }
    if (a.etat === 'signe' && tenu > 0) { tenu = lache = -1; J.baisser(s); }
    if (tap > 0 && t >= tap && tenu < 0) { const pres = d <= all + err || m.elan > J.REG.elan && d < J.allonge(s, true) + err; if (!ouv && alea() > 0.25) tap = -1; else if (pres || alea() < p.loin * 0.05) { tap = -1; J.agir(s, 'toucher'); if (s.L.mode === 'metro' && ouv) ouvAv = false; } }
    if (s.L.mode !== 'metro' && a.etat === 'garde' && m.act === '' && tenu < 0) { if (alea() < p.feinte * (s.L.mur ? 2.4 : 1) * PAS && d < 215) { tenu = t; lache = -1; J.agir(s, 'menace'); } }
    if (!ouv && alea() < p.envie * PAS && d < 200) J.agir(s, 'toucher');
    const cible = ouv ? all - 14 : a.etat === 'signe' ? 172 : all + 4, e = d + err - cible; let dx = fuit > 0 && t > fuit && a.etat === 'signe' ? -1 : Math.abs(e) < 9 ? 0 : e > 0 ? 1 : -0.8; if (ouv && tap > 0 && e > 0) dx = 1; if (m.x < -s.L.piste + 40 && dx < 0) dx = 0.4; dxVu += (dx - dxVu) * PAS / 0.09; J.bouger(s, Math.abs(dxVu) < 0.15 ? 0 : dxVu); void main;
  };
}
const cad = (k, geste, alea2) => () => { let t = 0; return s => { if (s.t >= t) { t = s.t + (alea2 ? (0.4 + 1.2 * alea()) / k : 1 / k); geste(s); } }; }, un = T => T[Math.floor(alea() * T.length)];
const TRICHES = {
  'un doigt, 5 touchers/s': cad(5, s => J.agir(s, 'toucher')), 'deux pouces, 10 touchers/s': cad(10, s => J.agir(s, 'toucher')), 'touchers au hasard, 3/s': cad(3, s => J.agir(s, 'toucher'), 1),
  'avance tenue, 5 touchers/s': cad(5, s => { J.bouger(s, 1); J.agir(s, 'toucher'); }), 'avance tenue, 1,5 toucher/s': cad(1.5, s => { J.bouger(s, 1); J.agir(s, 'toucher'); }),
  ...Object.fromEntries([1.2, 1, 0.8, 0.65, 0.5].map(k => ['avance tenue, ' + String(k).replace('.', ',') + ' toucher/s', cad(k, s => { J.bouger(s, 1); J.agir(s, 'toucher'); })])), 'avance tenue, au hasard, 0,8/s': cad(0.8, s => { J.bouger(s, 1); J.agir(s, 'toucher'); }, 1),
  'clavier, toutes les touches': cad(9, s => { const k = un(['toucher', 'h', 'b', 'av', 're', 'toucher']); k === 'av' ? J.bouger(s, 1) : k === 're' ? J.bouger(s, -1) : J.agir(s, k); }, 1),
  'parades et fentes en boucle': (() => { const Q = ['h', 'toucher', 'b', 'toucher']; return () => { let i = 0, t = 0; return s => { J.bouger(s, 0.6); if (s.t >= t) { t = s.t + 0.3; J.agir(s, Q[i++ % 4]); } }; }; })(),
  'feintes en boucle': () => { let t = 0, bas = 0; return s => { J.bouger(s, 0.7); if (s.t >= t) { bas ^= 1; t = s.t + (bas ? 0.4 : 0.35); bas ? J.agir(s, 'menace') : J.agir(s, 'toucher'); } }; },
  'rien': () => () => {},
};
function manche(n, joue, mem, graine) { const s = J.creer(n, graine, mem, mem.elan); let k = 0; while (!s.fini && k++ < 60000) { joue(s); J.pas(s, PAS); s.evt.length = 0; } mem.elan = J.score(s) >= 2250 * s.coef; return s; }
const med = (T, u) => { T.sort((a, b) => a - b); return T.length ? Math.round(T[Math.floor(u * (T.length - 1))]) : 0; };
const [, , a1, a2] = process.argv;
if (a1 === 'triche') {
  const K = +a2 || 300; for (const nom in TRICHES) { let r = 0, m = 0, tot = 0, mt = 0, nv = 0; for (let i = 0; i < K; i++) { const mem = {}; let p = 0; for (let n = 0; n < 40; n++) { const s = manche(n, TRICHES[nom](), mem, 900 + i * 37 + n), v = J.score(s); p += v; if (!n) { r += s.reussi; m = Math.max(m, v); } if (!s.reussi) { nv += n; break; } } tot += p; mt = Math.max(mt, p); } const T = []; for (let n = 1; n < 12; n++) { let q = 0; for (let i = 0; i < K / 3; i++) q += manche(n, TRICHES[nom](), {}, 70 + i * 13 + n).reussi; T.push((n + 1) + ':' + Math.round(300 * q / K)); } console.log(nom.padEnd(30), 'niveau 1 :', (100 * r / K).toFixed(1) + ' %, meilleur', m, '| partie moyenne', Math.round(tot / K), 'meilleure', mt, '| pris à part (%)', T.join(' ')); }
} else if (a1 === 'seuls') {
  const K = +a2 || 200; for (const nom in PROFILS) { const T = []; for (let n = 0; n < 16; n++) { let r = 0, d = 0; const S = []; for (let i = 0; i < K; i++) { const s = manche(n, pilote(PROFILS[nom], Math.max(0.7, 1 + gauss() * 0.1)), {}, 40 + i * 17 + n * 3); r += s.reussi; d += s.t; if (s.reussi) S.push(J.score(s) / s.coef); } T.push(`${n + 1}: ${Math.round(100 * r / K)}% ${Math.round(d / K)}s ${med(S, 0.5)}`); } console.log(nom.padEnd(10), T.join(' | ')); }
} else if (a1 === 'bloque') {
  const K = +a2 || 10; let pire = 0, ko = 0, calme = 0, attente = 0; const F = Object.assign({ fuite: () => s => J.bouger(s, -1), 'colle': () => s => J.bouger(s, 1) }, TRICHES); for (let n = 0; n < 40; n++) for (let i = 0; i < K; i++) for (const nom of ['clavier, toutes les touches', 'rien', 'fuite', 'colle', 'parades et fentes en boucle']) { const j = F[nom](), s = J.creer(n, i * 91 + n, {}); let k = 0; calme = 0; while (!s.fini && k++ < 40000) { j(s); J.pas(s, PAS); calme = s.phase === 'assaut' && s.L.mode !== 'metro' && !s.L.mur && s.a.etat === 'garde' ? calme + PAS : 0; attente = Math.max(attente, calme); if (!isFinite(J.score(s)) || !isFinite(s.moi.x + s.a.x) || J.ecart(s) < 90) ko++; s.evt.length = 0; } if (!s.fini) ko++; pire = Math.max(pire, s.t / s.L.temps); } console.log('plus longue manche :', pire.toFixed(2), 'fois le temps annoncé | plus longue attente sans action adverse :', attente.toFixed(1), 's | anomalies :', ko);
} else {
  const K = +a1 || 500; for (const nom in PROFILS) {
    if (a2 && a2 !== nom) continue; const tout = [], par = [], att = Array(16).fill(0); let temps = 0, pts = 0, niv = 0; const St = {};
    for (let i = 0; i < K; i++) { const f = Math.max(0.7, 1 + gauss() * 0.1), mem = {}; for (let n = 0; n < 60; n++) { if (n < 16) att[n]++; const s = manche(n, pilote(PROFILS[nom], f), mem, 5000 + i * 131 + n * 7), r = par[n] = par[n] || { j: 0, g: 0, t: 0, sc: [], air: 0 }; r.j++; r.t += s.t; temps += s.t; pts += J.score(s); const q = J.stats(s); for (const k in q) St[k] = (St[k] || 0) + q[k]; if (!s.reussi) break; r.g++; niv++; r.sc.push(J.score(s) / s.coef); tout.push(J.score(s) / s.coef); } }
    console.log(nom.padEnd(10), 'niveaux réussis :', (niv / K).toFixed(1), '| durée :', Math.round(temps / K), 's | score :', Math.round(pts / K), '| % qui atteint 1, 2, … :', att.map(x => Math.round(100 * x / K)).join(' '), '|', Object.entries(St).map(([k, v]) => k + ' ' + (v / K).toFixed(1)).join(', '));
    console.log('   ', par.slice(0, 16).map((r, i) => `${i + 1}: ${Math.round(100 * r.g / r.j)}% ${Math.round(r.t / r.j)}s ${r.g ? med(r.sc, 0.5) + '/' + med(r.sc, 0.95) : '-'}`).join(' | '));
    const pc = v => (100 * tout.filter(x => x >= v).length / tout.length).toFixed(1) + ' %'; console.log('    niveaux réussis : argent ou mieux', pc(1875) + ', or ou mieux', pc(2250) + ', platine', pc(2450), '| médiane', med(tout, 0.5));
  }
}
