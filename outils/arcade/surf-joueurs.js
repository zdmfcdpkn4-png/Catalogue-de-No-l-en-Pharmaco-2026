// Les surfeurs simulés du surf, partagés par l'étalon et le banc de cadrage : profils inventés, pas des mesures sur de vrais joueurs.
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
let g = 11; const alea = () => { g = g + 0x6D2B79F5 | 0; let x = Math.imul(g ^ g >>> 15, 1 | g); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }, gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
// dep : erreur au départ (s) ; levre : erreur sur le lâcher (part de la pente) ; retard : temps de réaction (s) ; main : vitesse du doigt ; lit : part des situations bien lues ;
// tube : justesse dans le tube ; nez : justesse de l'équilibre ; patient : attend une meilleure vague ; ose : cherche la vitesse avant la lèvre ; marge : avance gardée sur la mousse avant de monter.
const PROFILS = {
  adroit: { dep: 0.07, levre: 0.05, retard: 0.14, main: 3.2, lit: 0.96, tube: 0.05, nez: 0.1, patient: 0.9, ose: 0.8, marge: 0.46 },
  moyen: { dep: 0.13, levre: 0.09, retard: 0.24, main: 2.4, lit: 0.82, tube: 0.08, nez: 0.24, patient: 0.6, ose: 0.45, marge: 0.36 },
  maladroit: { dep: 0.21, levre: 0.15, retard: 0.36, main: 1.8, lit: 0.6, tube: 0.17, nez: 0.42, patient: 0.25, ose: 0.15, marge: 0.26 },
};
const DT = 1 / 60;
function joueur(J, s, nom, graine, forme) {
  if (nom === 'pilote') { const m = {}, A = { appui: () => J.appui(s), relache: () => J.relache(s), bouger: (a, b) => J.bouger(s, a, b) }; return dt => J.auto(s, m, A, dt); }
  const p = PROFILS[nom]; g = graine * 7919 + 11; forme = forme || 1; const e = () => gauss() * forme; let plan = null, err = 0, prend = null, iv = '', file = [], but = 0.4, lev = 0.95, mode = 'descend', tm = 0, lache = 0, biais = 0, tb = 0, cote = 0, seuil = 1.05;
  return () => {
    if (s.phase === 'serie') {
      const c = s.i + '/' + s.iv; if (c !== iv) { iv = c; const V = s.vagues, k = s.iv, reste = V.length - 1 - k; err = e() * p.dep; prend = !reste || V[k].pot === 3 || alea() > p.patient || V[k].pot === 2 && !V.slice(k + 1).some(x => x.dit === 3) || V[k].pot >= Math.max(...V.slice(k + 1).map(x => x.dit)); if (alea() < 0.02 * forme) prend = false; }
      const d = s.tp - J.arrivee(s, s.iv); if (prend && !s.tenu && d > -1.3 && d < 0) J.appui(s); if (s.tenu && d >= err) { J.relache(s); lache = 0.15 + p.retard; mode = 'descend'; tm = 0; seuil = 1.02; }
    } else if (s.phase === 'glisse') {
      const D = s.ride, vu = { q: D.q, v: D.v, S: D.S, cr: D.cr, vv: D.vv, t: D.t, tube: !!D.tube, bal: D.bal, w: D.w }; file.push(vu); const o = file[Math.max(0, file.length - 1 - Math.round(p.retard / DT))]; if (file.length > 60) file.shift(); tm += DT; tb -= DT; if (tb <= 0) { tb = 0.5 + alea() * 0.5; biais = e() * p.tube; }
      lache -= DT; if (!s.tenu && lache <= 0 && (!D.fig || D.fig.t > D.fig.d - 0.32 + e() * 0.12)) { J.appui(s); mode = D.fig ? 'descend' : mode; }
      if (s.tenu && !D.fig) {
        const av = D.ferme.find(f => f.avis && !f.vu), clap = D.objets.filter(x => !x.pris && x.t > D.t && x.t < D.t + 0.95);
        if (D.tube) { const u = D.tube, sort = u.avis && u.t > 0 || o.q < -0.95 || D.t > D.duree - 0.4; but = sort ? 0.14 : 0.42 + biais + (o.q + 0.55) * 0.12; mode = 'tube'; }
        else if (D.nez) { const f = -(o.bal * 1.5 + o.w * 0.9) + cote; if (tb > 0.45) cote = e() * p.nez; J.bouger(s, 0, borne(f - D.dx, -4 * DT, 4 * DT)); but = null; }
        else {
          if (mode === 'tube') mode = 'descend';
          if (tm > 0.12 && mode !== 'monte') { const lit = alea() < p.lit; tm = 0; seuil = alea() < p.ose ? 1.2 : 1.0;
            if (s.T.jeu === 'nez' && o.q > 0.25 && o.q < 1.1 && s.t - (D.tNez || -9) > 0.6) mode = 'nez'; else if (o.q < 0.12 && !(o.cr > 0.6)) mode = 'descend'; else if (tubeurOk(J, s, o, p.lit)) mode = 'attend'; else if (o.q > 1.25) mode = 'monte'; else if (o.v < 0.36 && (o.S > seuil || D.t - (D.tm || 0) > 1.2) && (o.q > 0.12 && o.q + (o.S - D.vp) * 1.3 > p.marge) && !(s.regle === 'clapot' && alea() < p.lit && D.objets.some(x => !x.pris && x.t > D.t && x.t < D.t + 0.8 && x.v > 0.3))) mode = 'monte'; else if (mode !== 'monte') mode = 'descend'; if (mode === 'monte') { lev = 0.93 + e() * p.levre; D.tm = D.t; } }
          if (av && alea() < p.lit) { const d = av.t - D.t; if (d < 0.75 && o.S > 0.9 && p.ose > 0.3) { if (mode !== 'monte') { mode = 'monte'; lev = 0.92 + e() * p.levre; } } else if (d < 1.2) mode = 'descend'; }
          but = mode === 'descend' ? 0.2 : mode === 'monte' ? 1.12 : mode === 'nez' ? 0.5 : 0.55 + biais * 0.5;
          if (clap.length && mode !== 'monte' && s.regle === 'clapot') { const c = clap[0]; if (Math.abs(c.v - but) < 0.2 || Math.abs(c.v - o.v) < 0.17) but = c.v > 0.5 ? c.v - 0.24 : c.v + 0.24; }
          if (mode === 'descend' && o.q > 0.2) { const c = D.objets.find(x => !x.pris && x.k !== 'clapot' && x.t > D.t && x.t < D.t + 0.6); if (c) { const m = c.g || c; if (m.lu === undefined) m.lu = alea() < p.lit * 0.8; if (m.lu) but = c.v; } }
        }
        if (but !== null) { const dv = borne(but - D.vise, -p.main * DT, p.main * DT); if (Math.abs(but - D.vise) > 0.012) J.bouger(s, dv, 0); }
        if (mode === 'monte' && (D.v >= lev || D.haut > borne((lev - 0.97) * 2, 0, 0.5)) && D.v > 0.72) { J.relache(s); mode = 'descend'; lache = D.fig ? D.fig.d * 0.5 : 0.2; }
        else if (mode === 'monte' && tm > 1.3) mode = 'descend';
      }
    } else if (s.tenu) J.relache(s); else if (s.tp > 1.2) J.passer(s);
  };
}
// Une section creuse est vue, ou manquée, une fois pour toutes.
function tubeurOk(J, s, o, lit) { const D = s.ride, x = J.section(D, D.t); if (x.lu === undefined) x.lu = alea() < lit; return x.lu && D.cr > 0.45 && J.section(D, D.t + 1.6).cr > 0.6 && o.q < 1.1; }
module.exports = { joueur, PROFILS };
