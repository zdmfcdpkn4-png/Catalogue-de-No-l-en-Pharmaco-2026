// Étalonnage de l'escalade (arcade/jeux/escalade.js) par simulation, sans navigateur : des grimpeurs simulés enchaînent les niveaux
// jusqu'à leur premier échec. Ce sont des profils inventés, pas des mesures sur de vrais joueurs.
// Usage : node outils/arcade/escalade-etalon.js partie [parties par profil] [profil]   la partie complète, niveau par niveau
//         node outils/arcade/escalade-etalon.js niveaux [parties] [profil] [2-7]   chaque niveau joué à part, sans élimination
//         node outils/arcade/escalade-etalon.js voies [niveaux]           un guide sans erreur (quatre essais au plus) : chaque variante de chaque niveau se finit, rien ne se bloque
//         node outils/arcade/escalade-etalon.js triche [parties]          marteleurs (doigt, souris, clavier), et le joueur qui ne touche à rien
globalThis.PharmacoSocle = { W: 360 }; globalThis.PharmacoArcadeNiveaux = globalThis.PharmacoArcadeNiveaux || {};
require(process.env.ESCALADE || require('path').join(__dirname, '..', '..', 'arcade', 'jeux', 'escalade.js'));
const J = PharmacoArcadeNiveaux.escalade._coeur;
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// sig (s) : erreur au lâcher ; pense (s) : temps de choix ; lire : erreurs de lecture de la voie ; repos : force sous laquelle il se repose sur une vire, puis force où il repart ;
// or : part des gélules d'or qu'il va chercher ; attend : écoute les annonces (vent) ; oubli : gestes lâchés n'importe quand ; vise : part de visées à côté.
const PROFILS = {
  guide: { sig: 0, pense: 0.12, lire: 0, repos: [70, 96], or: 0, attend: 1, oubli: 0 },
  adroit: { sig: 0.047, pense: 0.28, lire: 0.35, repos: [72, 92], or: 0.8, attend: 0.95, oubli: 0.01 },
  moyen: { sig: 0.085, pense: 0.55, lire: 1, repos: [58, 85], or: 0.5, attend: 0.7, oubli: 0.03 },
  maladroit: { sig: 0.135, pense: 0.85, lire: 2, repos: [48, 74], or: 0.25, attend: 0.4, oubli: 0.07 },
};
const DT = 1 / 60;
function partie(p, n, graine) {
  const s = J.creer(n, graine), tour = {}; let att = 1 + p.pense, lache = null, veut = new Set(), bloque = 0, hmax = 0, pire = 0; s.hs.forEach(h => { if (h.or && alea() < p.or) veut.add(h); });
  while (!s.fini && s.tout < 900) {
    if (s.haut > hmax + 0.01 || s.ph !== 'grimpe') { hmax = Math.max(hmax, s.haut); bloque = 0; } else bloque += DT; pire = Math.max(pire, bloque);
    for (const e of s.evt.splice(0)) { const cle = e.k + (e.quoi ? '-' + e.quoi : ''); tour[cle] = (tour[cle] || 0) + 1; if (e.k === 'voie') { hmax = 0; s.hs.forEach(h => { if (h.or && alea() < p.or) veut.add(h); }); } }
    const q = s.geste;
    if (q) {
      if (lache === null) { // le moment visé, avec l'erreur de la main
        const e = alea() < p.oubli ? gauss() * 0.4 : gauss() * p.sig;
        if (q.elan) lache = Math.max(0.13, q.c * J.REG.elan + e); else if (q.h.rot) { const v = Math.abs(q.h.rot.v), th = q.h.rot.p + q.h.rot.v * (s.tout + q.arr + 0.12 - q.t), r = ((Math.PI - ((th * Math.sign(q.h.rot.v)) % Math.PI)) % Math.PI + Math.PI) % Math.PI; lache = q.arr + 0.12 + r / v + e; } else lache = q.arr + q.quart + e;
        if (s.T.vent && s.rafale && s.rafale.t > 0 && alea() < p.attend) lache += 0; }
      if (q.t >= lache) { J.lacher(s); lache = null; att = p.pense * (0.6 + 0.8 * alea()) * (s.T.vite ? 0.45 : s.T.noir ? 1.3 : 1); }
    } else if (s.ph === 'grimpe' || s.ph === 'lecture' && s.tp > 0.6) {
      lache = null; att -= DT; const surVire = ['mg', 'md'].some(k => s.m[k].h && s.m[k].h.t === 'repos') || s.T.libre && ['mg', 'md'].every(k => s.m[k].h && s.m[k].h.g > 0.7); if (surVire && s.force < p.repos[0] && !s.T.vite) s.vise = p.repos[1]; if (s.vise) { if (s.force < s.vise && surVire) att = Math.max(att, 0.05); else s.vise = 0; }
      if (s.rafale && alea() < 0.3 + p.attend) att = Math.max(att, DT); if (s.T.bouffees && s.force < 30 && s.bouffee > 0) att = Math.min(att, 0.1);
      if (att <= 0) {
        let c = null; for (const h of veut) if (h.or && !(h.casse > 0) && Math.abs(h.y - s.c.y - 0.9) < 0.9) { const m = J.membrePour(s, h); if (m && m.e === 0) c = { h }; } if (!c && s.orsG && p.or) for (const o of s.orsG) if (!o.pris && (o.t0 === undefined ? o.t0 = alea() < p.or : o.t0)) { const m = J.membrePour(s, { x: o.x, y: o.y, t: 'glace' }); if (m && m.e === 0 && J.glaceEn(s, o.x, o.y) > 0.15) c = { h: o }; }
        if (!c) c = J.conseil(s, p.lire ? () => gauss() * p.lire * 0.6 : null) || J.conseil(s); if (c) { const r = J.presser(s, c.h.t || !s.T.libre ? c.h : { x: c.h.x, y: c.h.y }, null); if (r === 'loin' || r === null) att = 0.3; } else att = 0.4; }
    }
    J.pas(s, DT);
  }
  return { s, tour, pire };
}
const seul = process.argv[4] ? [process.argv[4]] : ['maladroit', 'moyen', 'adroit'];
const med = L => { L = L.slice().sort((a, b) => a - b); return L[L.length >> 1] || 0; }, cent = v => Math.round(100 * v) + ' %', part = (L, m) => cent(L.filter(v => v >= m - 0.5).length / (L.length || 1)), [a1, a2] = process.argv.slice(2);
if (a1 === 'voies') {
  const N = +a2 || 24; let ko = 0, pires = 0; for (let n = 0; n < N; n++) { const vus = {}; for (let k = 1; Object.keys(vus).length < 3 && k < 60; k++) { const va = J.creer(n, k).va; if (vus[va]) continue; let q = partie(PROFILS.guide, n, k), essais = 1; while (!q.s.reussi && essais < 4) { let k2 = k + 100 * essais; while (J.creer(n, k2).va !== va) k2++; q = partie(PROFILS.guide, n, k2); essais++; } const { s, tour, pire } = q; vus[va] = 1; pires = Math.max(pires, pire); const L = `niveau ${n + 1} voie ${'ABC'[va]} : ${s.reussi ? 'finie' : 'KO'} en ${s.t.toFixed(0)} s sur ${s.T.duree}, ${s.gestes} gestes (repère ${s.par}), ${s.chutes} chutes${essais > 1 ? ', essai n° ' + essais : ''}, arrêt le plus long ${pire.toFixed(1)} s, ${J.score(s)} points`; if (!s.reussi) { ko++; console.log('KO', L, JSON.stringify(tour), 'haut', s.haut.toFixed(1), 'bloc', s.ib); } else if (n < 10 || va === 0 || pire > 9) console.log(L); } }
  console.log(ko ? ko + ' voies à revoir' : 'toutes les voies se finissent ; plus long arrêt, repos compris : ' + pires.toFixed(1) + ' s'); process.exit(ko ? 1 : 0);
}
if (a1 === 'niveaux') { const K = +a2 || 150; for (const nom of seul) { console.log('--- ' + nom); const [n0, n1] = (process.argv[5] || '1-14').split('-').map(Number); for (let n = n0 - 1; n < n1; n++) { let ok = 0, sc = [], t = [], ch = 0, mu = 0, f = {}; for (let k = 0; k < K; k++) { const { s, tour } = partie(PROFILS[nom], n, k * 7 + 3); if (s.reussi) { ok++; sc.push(J.score(s) / J.coef(n)); } t.push(s.t); ch += s.chutes; mu += J.parts(s).moy; for (const x in tour) f[x] = (f[x] || 0) + tour[x]; } console.log(`${n + 1} ${cent(ok / K)}  points / coef ${Math.round(med(sc))} (argent ou mieux ${part(sc, 1875)}, or ou mieux ${part(sc, 2250)}, platine ${part(sc, 2450)}), multiplicateur x${(mu / K).toFixed(1)}  ${Math.round(med(t))} s  chutes ${(ch / K).toFixed(1)}  temps ${f.temps || 0}  or ${((f.or || 0) / K).toFixed(1)} zip ${((f.zip || 0) / K).toFixed(1)} sauts ${((f.saute || 0) / K).toFixed(1)} ; chutes : ${['force', 'court', 'long', 'casse', 'mal'].map(q => q + ' ' + ((f['chute-' + q] || 0) / K).toFixed(1)).join(', ')}`); } } process.exit(0); }
if (a1 === 'triche') {
  const K = +a2 || 200, W2 = 1.8, res = [];
  // Le marteleur : au doigt ou à la souris, il vise au hasard au-dessus du corps ; au clavier, flèche du haut (la prise la plus proche au-dessus) puis Espace. Tenue fixe ou au hasard.
  for (const quoi of ['doigt', 'clavier', 'rien']) for (const tenue of quoi === 'rien' ? [0] : [0.06, 0.3, 0.5, 0.7, 0.9, 1.2, 'hasard']) { let ok = 0, m = 0, som = 0; for (let k = 0; k < K; k++) { const s = J.creer(0, k * 13 + 1); let t = 0, pause = 0, dur = 0; while (!s.fini && s.tout < 400) { s.evt.length = 0; if (quoi !== 'rien') { if (s.geste) { t += DT; if (t >= dur) { J.lacher(s); pause = 0.08 + (tenue === 'hasard' ? alea() * 0.3 : 0); } } else if (s.ph === 'grimpe' || s.ph === 'lecture') { pause -= DT; if (pause <= 0) { let h = null; if (quoi === 'clavier') { const y0 = Math.max(s.m.mg.ay, s.m.md.ay); let d = 9; for (const q of s.hs) { const e = Math.hypot((q.x - s.c.x) * 1.4, q.y - y0 - 0.12); if (q.y > y0 + 0.05 && e < d && q.t !== 'pied') { d = e; h = q; } } } else { const x = s.c.x + (alea() * 2 - 1) * W2, y = s.c.y - 1.6 + alea() * 4.6; let d = 0.33; for (const q of s.hs) { const e = Math.hypot(q.x - x, q.y - y); if (e < d && !(q.casse > 0)) { d = e; h = q; } } } t = 0; dur = tenue === 'hasard' ? 0.05 + alea() * 1.3 : tenue; if (h) J.presser(s, h, null); if (!s.geste) pause = 0.12; } } } J.pas(s, DT); } if (s.reussi) ok++; const v = J.score(s); m = Math.max(m, v); som += v; } res.push(`${quoi} tenue ${tenue} : réussit ${cent(ok / K)}, moyenne ${Math.round(som / K)}, au plus ${m}`); } console.log(res.join('\n')); process.exit(0);
}
const K = +a1 || +a2 || 300; for (const nom of seul) { const att = [], ok = [], sc = [], du = []; let tot = [], dur = []; for (let k = 0; k < K; k++) { let n = 0, T = 0, D = 0; for (; n < 30; n++) { const { s } = partie(PROFILS[nom], n, k * 31 + 5); att[n] = (att[n] || 0) + 1; T += J.score(s); D += s.tout; (du[n] = du[n] || []).push(s.tout); if (!s.reussi) break; ok[n] = (ok[n] || 0) + 1; (sc[n] = sc[n] || []).push(J.score(s) / J.coef(n)); } tot.push(T); dur.push(D); }
  console.log(`--- ${nom} : partie médiane ${Math.round(med(dur) / 6) / 10} min, total médian ${med(tot)} ; atteint le 3 : ${cent((att[2] || 0) / K)}, le 5 : ${cent((att[4] || 0) / K)}, le 8 : ${cent((att[7] || 0) / K)}, le 11 : ${cent((att[10] || 0) / K)}`); console.log(att.map((a, i) => `${i + 1}: ${cent((ok[i] || 0) / a)} (${Math.round(med(sc[i] || []))} pts/coef, ${Math.round(med(du[i]))} s)`).join('  ')); }
