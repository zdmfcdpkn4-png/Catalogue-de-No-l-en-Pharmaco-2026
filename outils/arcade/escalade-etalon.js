// Étalonnage de l'escalade (arcade/jeux/escalade.js) par simulation, sans navigateur : des grimpeurs simulés glissent, lâchent, se balancent, et enchaînent
// les niveaux jusqu'à leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/escalade-etalon.js partie [parties par profil] [profil]   la partie complète, niveau par niveau
//         node outils/arcade/escalade-etalon.js niveaux [parties] [profil] [2-7]   chaque niveau joué à part, sans élimination
//         node outils/arcade/escalade-etalon.js voies [niveaux]           un guide sans erreur (quatre essais au plus) : chaque variante de chaque niveau se finit, rien ne se bloque
//         node outils/arcade/escalade-etalon.js triche [parties]          marteleurs (doigt, souris, clavier), et le joueur qui ne touche à rien
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
require(process.env.ESCALADE || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'escalade.js'));
const J = PharmacoArcadeNiveaux.escalade._coeur;
if (process.env.REGLE) for (const [n, r] of Object.entries(JSON.parse(process.env.REGLE))) Object.assign(J.NIVEAUX[n - 1], r); // essai d'un réglage : REGLE='{"4":{"cout":1.3}}'
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// sig (s) : erreur au lâcher de la jauge, autour du doré ; min (s) : temps entre un lâcher et le doigt reposé, prise visée ; ang (degrés) et lon (px) : erreurs de visée ; lire : erreurs de lecture de la voie ;
// repos : force sous laquelle il se repose sur une vire, puis force où il repart ; or : part des gélules d'or qu'il va chercher ; attend : écoute les annonces (vent) ; oubli : hésitations ;
// magn : adhérence sous laquelle il pense à la magnésie (une fois sur deux s'il est maladroit) ; voit : corrige sa visée quand rien de bon ne s'allume ; bal : reconnaît le bon moment du balancier ; saute : goût du saut.
const PROFILS = {
  guide: { magn: 50, sig: 0, voit: 1, min: 0.15, ang: 0, lon: 0, lire: 0, repos: [70, 96], or: 0, attend: 1, oubli: 0, bal: 1, saute: 0 },
  adroit: { magn: 48, sig: 0.055, voit: 0.95, min: 0.2, ang: 5, lon: 7, lire: 0.3, repos: [66, 92], or: 0.8, attend: 0.92, oubli: 0.05, bal: 0.92, saute: 0.12 },
  moyen: { magn: 36, sig: 0.1, voit: 0.85, min: 0.3, ang: 9, lon: 13, lire: 0.9, repos: [52, 85], or: 0.5, attend: 0.65, oubli: 0.13, bal: 0.7, saute: 0.06 },
  maladroit: { magn: 24, sig: 0.165, voit: 0.95, min: 0.42, ang: 14, lon: 20, lire: 1.8, repos: [42, 74], or: 0.25, attend: 0.35, oubli: 0.24, bal: 0.4, saute: 0.03 },
};
const DT = 1 / 60;
// Le glissé qui vise la prise h : direction depuis le milieu des mains, longueur selon la distance. Le même calcul que pour un vrai doigt.
function glisser(s, h, p) {
  const [ox, oy] = J.origine(s), dx = h.x - ox, dy = h.y - oy, d = Math.hypot(dx, dy) || 0.1; let a = Math.atan2(dy, dx) + gauss() * p.ang * Math.PI / 180, e = J.membrePour(s, h); e = e ? e.e : 0; if (s.T.oppose) a = Math.atan2(1, h.x < 0 ? -0.8 : 0.8) + gauss() * p.ang * Math.PI / 180;
  let l = e > 0 ? J.REG.long + 10 + borne((d - 1.05) / 0.8 * 90, 0, 90) + Math.abs(gauss()) * p.lon : J.REG.court + (d - 0.34) / 0.6 * (J.REG.long - J.REG.court) + gauss() * p.lon; l = e > 0 ? Math.max(J.REG.long + 2, l) : borne(l, J.REG.court + 2, J.REG.long - 2); return [Math.cos(a), Math.sin(a), l];
}
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
function partie(p, n, graine) {
  const s = J.creer(n, graine), tour = {}; let der = 0, quand = null, tient = null, poudre = 0, veut = new Set(), bloque = 0, hmax = 0, pire = 0, vise = 0, muet = 0, rate = 0; const tirer = () => s.hs.forEach(h => { if (h.or && alea() < p.or) veut.add(h); }); tirer();
  while (!s.fini && s.tout < 900) {
    if (s.haut > hmax + 0.01 || s.ph !== 'grimpe') { hmax = Math.max(hmax, s.haut); bloque = 0; } else bloque += DT; pire = Math.max(pire, bloque);
    for (const e of s.evt.splice(0)) { const cle = e.k + (e.quoi ? '-' + e.quoi : ''); tour[cle] = (tour[cle] || 0) + 1; if (e.k === 'voie') { hmax = 0; tirer(); vise = 0; } if (e.k === 'prise') quand = null; if (e.k === 'decroche' || e.k === 'reprise' || e.k === 'chute' || e.k === 'voie') { quand = null; tient = null; J.armer(s, null); } }
    // Le doigt gardé : la jauge monte ; il lâche au doré, à son erreur près. Une prise qui n'est plus à portée, ou une rafale annoncée : il relâche tout.
    if (tient) { const bon = s.ph === 'grimpe' && (s.T.libre || !(tient.c.h.casse > 0) && J.membrePour(s, tient.c.h)); if (!bon || s.rafale && s.rafale.t > 0 && alea() < p.attend * 0.1) { J.armer(s, null); tient = null; quand = null; } else { const j = J.armer(s, tient.c); if (!j) { tient = null; quand = null; } else if (tient.z === undefined) { tient.z = 1; tient.e = gauss() * p.sig; } else if (j.t >= J.zone(s, tient.c).p * s.T.jg[0] + tient.e || tient.e < -0.3) { const r = J.lancer(s, tient.c); tour['r-' + r] = (tour['r-' + r] || 0) + 1; J.armer(s, null); tient = null; quand = null; der = 0; if (r !== 'geste' && r !== 'saut' && r !== 'garde') quand = 0.15 + p.min * 0.5; } } }
    else if (s.T.adh && s.adh < p.magn && !s.T.vite && s.ph === 'grimpe' && !s.geste && poudre !== s.gestes) { poudre = s.gestes; if (alea() < 0.3 + p.bal * 0.7) { if (J.poudrer(s)) tour.poudre = (tour.poudre || 0) + 1; } }
    const joue = s.ph === 'grimpe' || s.ph === 'balance' || s.ph === 'lecture' && !s.feu && s.tp > 0.6; der += DT; muet -= DT;
    if (joue && !tient && muet <= 0) {
      const surVire = ['mg', 'md'].some(k => s.m[k].h && s.m[k].h.t === 'repos') || s.T.libre && ['mg', 'md'].every(k => s.m[k].h && s.m[k].h.g > 0.62); if (surVire && s.force < p.repos[0] && !s.T.vite && s.ph === 'grimpe') vise = p.repos[1]; if (!surVire || s.force >= vise) vise = 0;
      const attendVent = s.rafale && (s.rafale.t > 0 || s.rafale.a < 0.5) && s.ph === 'grimpe' && s.calmeVent !== s.rafale; if (attendVent && !s.rafale.vu) s.rafale.vu = alea() < p.attend ? 1 : 2;
      if (!vise && !(attendVent && s.rafale.vu === 1) && !(J.occupe(s) > 0.12)) {
        if (quand === null) { // le temps de lire la suite et de reposer le doigt
          const reste = p.min * (s.T.vite ? 0.85 : 1) * (1 + 0.15 * gauss()) - der + (alea() < p.oubli ? 0.25 + 0.7 * alea() : 0); if (s.ph === 'balance') quand = 0.3 + p.min * 0.5; else quand = Math.max(reste, 0.03);
        }
        quand -= DT; if (quand <= 0) {
          let c = null; for (const h of veut) if (h.or && !(h.casse > 0) && Math.abs(h.y - s.c.y - 1) < 0.9) { const m = J.membrePour(s, h); if (m && m.e === 0) c = { h }; } if (!c && s.orsG && p.or) for (const o of s.orsG) if (!o.pris && (o.t0 === undefined ? o.t0 = alea() < p.or : o.t0) && Math.hypot(o.x - s.c.x, o.y - s.c.y - 1) < 0.75) c = { h: o };
          if (!c && s.force < p.repos[0] && !s.T.vite && s.ph === 'grimpe' && alea() < p.bal) for (const h of s.hs) if (h.t === 'repos' && h.y > s.c.y + 0.7 && h.y < s.c.y + 2.2 && s.m.mg.h !== h && s.m.md.h !== h) { const m = J.membrePour(s, h); if (m && m.e === 0) c = { h }; } // à court de force, il rejoint une vire
          if (!c) { const L = J.conseils(s, p.lire ? () => gauss() * p.lire * 0.6 : null); c = L[0] || J.conseil(s); if (L.length > 1 && s.force > 60 && alea() < p.saute) c = L.find(x => x.e > 0) || c; }
          if (c && c.h.rot && !c.h.rot.fixe && s.ph === 'grimpe' && alea() < 0.5 + p.bal / 2) { const b = Math.abs(Math.sin(J.angle(c.h) + gauss() * p.sig * 1.2)); if (b > 0.3) { quand = 0.02; c = null; } }
          if (c && s.ph === 'balance' && s.bal.t < 3.2) { const v = J.elanBal(s, c.h); if (v < 0.86 && alea() < 0.75 + p.bal * 0.25) { quand = 0.01; c = null; } else if (alea() > p.bal) { quand = 0.12 * alea(); if (v > 0.2) s.bal.t += 0; c = alea() < 0.3 ? c : null; } }
          if (c) { const [ux, uy, l] = glisser(s, c.h, p); let t = J.choisir(s, ux, uy, l); if ((!t || t.court || t.h && t.h.hors) && alea() < p.voit) { if (++rate < 5) { quand = 0.13 + 0.1 * alea(); continue; } const m = s.T.libre ? null : J.membrePour(s, c.h); t = m ? { h: c.h, k: m.k, e: m.e } : t; } rate = 0; // masquée par une autre, il finit par toucher la prise elle-même
            if (t && t.h && !t.court && !t.h.hors && s.ph !== 'balance' && !(t.h.rot && !t.h.rot.fixe)) { tient = { c: t }; J.armer(s, t); quand = null; continue; }
            const r = t ? J.lancer(s, t) : J.manquer(s); tour['r-' + r] = (tour['r-' + r] || 0) + 1; quand = null; if (r === 'geste' || r === 'saut' || r === 'garde') { der = 0; } else quand = 0.12 + p.min * 0.45; } else if (quand === null || quand <= 0) quand = Math.max(quand || 0, 0.02);
        }
      }
    }
    J.pas(s, DT);
  }
  return { s, tour, pire };
}
// Expert : inventé lui aussi, à peine au-delà de l'adroit, un humain très entraîné. Réservé à la mesure commune (equite.js), absent des bilans ci-dessous.
const EXPERT = { magn: 50, sig: 0.04, voit: 0.97, min: 0.17, ang: 3.8, lon: 5, lire: 0.2, repos: [68, 93], or: 0.88, attend: 0.95, oubli: 0.03, bal: 0.95, saute: 0.14 };
// Ces grimpeurs n'ont pas de forme du jour : le dernier argument de `jouer` est sans effet.
module.exports = { J, PROFILS, partie, equite: { PROFILS: { maladroit: PROFILS.maladroit, moyen: PROFILS.moyen, adroit: PROFILS.adroit, expert: EXPERT }, tirages: J.TIRAGES, jouer(p, n, graine, sel) { g = sel | 0; const { s } = partie(p, n, graine); return { score: J.score(s), reussi: s.reussi, t: s.tout }; } } };
if (require.main !== module) return;
const seul = process.argv[4] ? [process.argv[4]] : ['maladroit', 'moyen', 'adroit'];
const med = L => { L = L.slice().sort((a, b) => a - b); return L[L.length >> 1] || 0; }, cent = v => Math.round(100 * v) + ' %', part = (L, m) => cent(L.filter(v => v >= m - 0.5).length / (L.length || 1)), [a1, a2] = process.argv.slice(2);
if (a1 === 'voies') {
  const N = +a2 || 28; let ko = 0, pires = 0; for (let n = 0; n < N; n++) { const vus = {}; for (let k = 1; Object.keys(vus).length < 3 && k < 60; k++) { const va = J.creer(n, k).va; if (vus[va]) continue; let q = partie(PROFILS.guide, n, k), essais = 1; while (!q.s.reussi && essais < 4) { let k2 = k + 100 * essais; while (J.creer(n, k2).va !== va) k2++; q = partie(PROFILS.guide, n, k2); essais++; } const { s, tour, pire } = q; vus[va] = 1; pires = Math.max(pires, pire); const L = `niveau ${n + 1} (${s.T.fam}, ${s.T.lieu}) voie ${'ABC'[va]} : ${s.reussi ? 'finie' : 'KO'} en ${s.t.toFixed(0)} s sur ${s.T.duree}, ${s.gestes} gestes (repère ${s.par}), ${s.chutes} chutes, ${tour['decroche-vide'] || 0}+${tour['decroche-glisse'] || 0}+${tour['decroche-casse'] || 0} décrochés, ${s.stats.sauts} sauts${essais > 1 ? ', essai n° ' + essais : ''}, arrêt le plus long ${pire.toFixed(1)} s, ${J.score(s)} points`; if (!s.reussi) { ko++; console.log('KO', L, JSON.stringify(tour), 'haut', s.haut.toFixed(1), 'voie', s.ib); } else if (n < 12 || va === 0 || pire > 9) console.log(L); } }
  console.log(ko ? ko + ' voies à revoir' : 'toutes les voies se finissent ; plus long arrêt, repos compris : ' + pires.toFixed(1) + ' s'); process.exit(ko ? 1 : 0);
}
if (a1 === 'niveaux') { const K = +a2 || 150; for (const nom of seul) { console.log('--- ' + nom); const [n0, n1] = (process.argv[5] || '1-14').split('-').map(Number); for (let n = n0 - 1; n < n1; n++) { let ok = 0, sc = [], t = [], ch = 0, mu = 0, f = {}, pu = 0, ge = 0; for (let k = 0; k < K; k++) { const { s, tour } = partie(PROFILS[nom], n, k * 7 + 3); if (s.reussi) { ok++; sc.push(J.score(s) / J.coef(n)); } t.push(s.tout); ch += s.chutes; mu += J.parts(s).moy; pu += s.purs; ge += s.gestes; for (const x in tour) f[x] = (f[x] || 0) + tour[x]; } const m = x => ((f[x] || 0) / K).toFixed(1); console.log(`${n + 1} ${cent(ok / K)}  points / coef ${Math.round(med(sc))} (argent ${part(sc, 1875)}, or ${part(sc, 2250)}, platine ${part(sc, 2450)})  x${(mu / K).toFixed(1)}  éclairs ${cent(pu / ge)}  ${Math.round(med(t))} s  chutes ${(ch / K).toFixed(1)} (${['force', 'casse', 'mal'].map(q => q + ' ' + m('chute-' + q)).join(', ')})  temps ${m('temps')}  or ${m('or')}  tôt ${m('tot')}  sauts ${m('saute')}  décrochés ${['vide', 'saut', 'casse', 'glisse', 'vent'].map(q => q + ' ' + m('decroche-' + q)).join(', ')} contretemps ${m('contre')}  tard ${m('tard')}  à vide ${m('bref')}  magnésie ${m('poudre')}`); } } process.exit(0); }
if (a1 === 'triche') {
  const K = +a2 || 200, res = [];
  // Le marteleur : au doigt ou à la souris, des glissés vers le haut au hasard, ou toujours tout droit ; au clavier, une flèche au hasard puis Espace. Cadence fixe ou au hasard.
  for (const quoi of ['doigt', 'droit', 'clavier', 'eclat', 'rien']) for (const cad of quoi === 'rien' ? [0] : [0.1, 0.25, 0.45, 0.6, 0.75, 0.95, 1.3, 'hasard']) { let ok = 0, m = 0, som = 0; for (let k = 0; k < K; k++) { const s = J.creer(0, k * 13 + 1); let t = 0.5, tenu = -1, cible = null; while (!s.fini && s.tout < 400) { s.evt.length = 0; t -= DT; if (quoi !== 'rien' && t <= 0) { t = cad === 'hasard' ? 0.1 + alea() * 1.1 : cad; const a = quoi === 'droit' ? Math.PI / 2 : quoi === 'clavier' ? [Math.PI / 2, 0, Math.PI, Math.PI / 4, Math.PI * 3 / 4][Math.floor(alea() * 5)] : alea() * Math.PI, cl = quoi === 'clavier'; let c = J.choisir(s, Math.cos(a), Math.sin(a), cl ? 62 : 20 + alea() * 120, null, cl ? 38 : 0); if (cl && (!c || c.court)) c = J.choisir(s, Math.cos(a), Math.sin(a), 152, null, 38); if (c && tenu < 0) { J.armer(s, c); cible = c; tenu = quoi === 'eclat' ? 0 : Math.min(cad === 'hasard' ? alea() * 0.8 : cad * 0.6, 0.5); } else if (!c) J.manquer(s); } if (tenu >= 0) { if (s.j) J.armer(s, cible); tenu -= DT; if (tenu < 0) { J.lancer(s, cible); J.armer(s, null); } } J.pas(s, DT); } if (s.reussi) ok++; const v = J.score(s); m = Math.max(m, v); som += v; } res.push(`${quoi} cadence ${cad} : réussit ${cent(ok / K)}, moyenne ${Math.round(som / K)}, au plus ${m}`); } console.log(res.join('\n')); process.exit(0);
}
const K = +a1 || +a2 || 300; for (const nom of seul) { const att = [], ok = [], sc = [], du = []; let tot = [], dur = []; for (let k = 0; k < K; k++) { let n = 0, T = 0, D = 0; for (; n < 30; n++) { const { s } = partie(PROFILS[nom], n, k * 31 + 5); att[n] = (att[n] || 0) + 1; T += J.score(s); D += s.tout; (du[n] = du[n] || []).push(s.tout); if (!s.reussi) break; ok[n] = (ok[n] || 0) + 1; (sc[n] = sc[n] || []).push(J.score(s) / J.coef(n)); } tot.push(T); dur.push(D); }
  console.log(`--- ${nom} : partie médiane ${Math.round(med(dur) / 6) / 10} min, total médian ${med(tot)} ; atteint le 3 : ${cent((att[2] || 0) / K)}, le 5 : ${cent((att[4] || 0) / K)}, le 8 : ${cent((att[7] || 0) / K)}, le 11 : ${cent((att[10] || 0) / K)}`); console.log(att.map((a, i) => `${i + 1}: ${cent((ok[i] || 0) / a)} (${Math.round(med(sc[i] || []))} pts/coef, ${Math.round(med(du[i]))} s)`).join('  ')); }
