// Pilote automatique de la tournée des étagères : cherche un chemin dans le plan (marche, échelles, sauts, chutes, plates-formes), puis le suit
// en n'agissant que par les commandes du joueur. Sert à l'étalon (Node), à la preuve qu'aucun plan n'est sans issue, et au banc (dans la page).
(root => {
  const D = 6, borne = (v, a, b) => Math.max(a, Math.min(b, v));
  // Le graphe d'un plan : un nœud tous les six points sur chaque tablette.
  function graphe(J, p) {
    const N = [], par = p.sols.map(() => []), A = [], nd = (i, x) => { const L = par[i]; let b = null, d = 1e9; for (const n of L) if (Math.abs(N[n].x - x) < d) { d = Math.abs(N[n].x - x); b = n; } return b; };
    p.sols.forEach((q, i) => { const a = Math.max(14, q[0] + 2), b = Math.min(346, q[1] - 2), k = Math.max(1, Math.round((b - a) / D)); for (let j = 0; j <= k; j++) { par[i].push(N.length); N.push({ i, x: a + (b - a) * j / k, y: q[2] }); A.push([]); } });
    const lie = (a, b, c, t, o) => { if (a !== null && b !== null && a !== b) A[a].push(Object.assign({ b, c, t }, o)); }, v = J.REG.marche;
    p.sols.forEach((q, i) => { const L = par[i], vt = q[3] === "tapis" && !p.inverse ? q[4] : 0; for (let j = 1; j < L.length; j++) { const d = N[L[j]].x - N[L[j - 1]].x; lie(L[j - 1], L[j], d / (v + vt), "m"); lie(L[j], L[j - 1], d / (v - vt), "m"); }
      p.sols.forEach((r, k) => { if (k !== i && r[2] === q[2] && Math.abs(r[0] - q[1]) < 1) { lie(L[L.length - 1], par[k][0], 0.05, "m"); lie(par[k][0], L[L.length - 1], 0.05, "m"); } }); });
    const sol = (x, y, m) => p.sols.findIndex(q => q[2] === y && x > q[0] - m && x < q[1] + m);
    p.ech.forEach((e, k) => { const b = sol(e[0], e[1], 4), h = sol(e[0], e[2], 4); if (b < 0 || h < 0) throw Error(p.titre + " : échelle sans appui " + e); const c = (e[1] - e[2]) / J.REG.grimpe + 0.15 + (e[3] ? 0.5 : 0); lie(nd(b, e[0]), nd(h, e[0]), c, "e", { k, s: -1 }); lie(nd(h, e[0]), nd(b, e[0]), c, "e", { k, s: 1 }); });
    (p.plates || []).forEach((q, k) => { const bord = q.arrets.map(a => p.sols.map((r, i) => Math.abs(r[2] - a[1]) > 1 ? null : Math.abs(r[1] - a[0]) < 9 ? { n: par[i][par[i].length - 1], c: -1 } : Math.abs(r[0] - a[0] - q.l) < 9 ? { n: par[i][0], c: 1 } : r[0] < a[0] + 9 && r[1] > a[0] + q.l - 9 ? { n: nd(i, a[0] + q.l / 2), c: 0 } : null).filter(Boolean));
      q.arrets.forEach((a, i) => q.arrets.forEach((b, j) => { if (i !== j) bord[i].forEach(u => bord[j].forEach(w => lie(u.n, w.n, 3.5 + Math.hypot(a[0] - b[0], a[1] - b[1]) / q.v + 1.2 * (Math.abs(i - j) - 1), "p", { k, i, j, cu: u.c, cw: w.c }))); })); });
    // Sauts et chutes, d'après la vraie trajectoire.
    N.forEach((n, a) => { if (a % 2 && n.x > p.sols[n.i][0] + 12 && n.x < p.sols[n.i][1] - 12) return;
      for (const s of [-1, 1]) for (const saut of [1, 0]) { const q = p.sols[n.i]; if (!saut && (s < 0 ? n.x > q[0] + 4 : n.x < q[1] - 4)) continue; if (p.sols.some((r, k) => k !== n.i && r[2] === q[2] && Math.abs(s < 0 ? r[1] - q[0] : r[0] - q[1]) < 1) && !saut) continue;
        const gl = q[3] === "glace"; let x = n.x + (saut ? 0 : s * 7), y = n.y, vy = saut ? -J.REG.saut : 0, t = 0; if (x < 13 || x > 347) continue;
        for (; t < 2; t += J.PAS) { const y0 = y; x = Math.max(13, Math.min(347, x + s * v * 0.93 * J.PAS)); vy = Math.min(420, vy + J.REG.g * J.PAS); y += vy * J.PAS; if (vy <= 0) continue; if (p.sols.some(r => y0 <= r[2] && y >= r[2] && (x > r[0] - 13 && x <= r[0] || x < r[1] + 13 && x >= r[1]))) break; const k = p.sols.findIndex(r => y0 <= r[2] + 0.01 && y >= r[2] && x > r[0] && x < r[1]); if (k < 0) continue; if (k !== n.i && p.sols[k][3] !== "cede") lie(a, nd(k, x), t + (saut ? 0.35 : 0.1) + (gl ? 0.3 : 0), saut ? "s" : "c", { s, xa: x, h: y - n.y }); break; }
      } });
    return { N, A, nd, par };
  }
  function chemin(g, de, vers, opt) {
    const nb = g.N.length, d = new Float64Array(nb).fill(1e9), pr = new Array(nb).fill(null), vu = new Uint8Array(nb), T = [[0, de]]; d[de] = 0;
    while (T.length) { const [c, u] = T[0], z = T.pop(); if (T.length) { let i = 0; T[0] = z; for (;;) { let m = 2 * i + 1; if (m >= T.length) break; if (m + 1 < T.length && T[m + 1][0] < T[m][0]) m++; if (T[m][0] >= T[i][0]) break; [T[m], T[i]] = [T[i], T[m]]; i = m; } } if (vu[u]) continue; vu[u] = 1; if (u === vers) break;
      for (const e of g.A[u]) { if (opt && opt.refus && opt.refus(e, g.N[u], g.N[e.b])) continue; const n = c + e.c; if (n < d[e.b]) { d[e.b] = n; pr[e.b] = [u, e]; T.push([n, e.b]); for (let i = T.length - 1; i > 0;) { const q = i - 1 >> 1; if (T[q][0] <= T[i][0]) break; [T[q], T[i]] = [T[i], T[q]]; i = q; } } } }
    if (vers === undefined || vers === null) return { d }; if (d[vers] > 1e8) return null; const L = []; for (let u = vers; u !== de; u = pr[u][0]) L.unshift(Object.assign({ a: pr[u][0] }, pr[u][1])); return { c: d[vers], L };
  }
  const copie = s => { const c = Object.assign({}, s); c.j = Object.assign({}, s.j); c.cmd = Object.assign({}, s.cmd); c.h = c.hb = c.hg = c.hp = () => 0.5; c.gains = []; c.evts = []; for (const k of ["lots", "ech", "sols", "bobines", "glaces"]) c[k] = s[k].map(o => Object.assign({}, o)); c.mains = s.mains.map(l => l === s.or ? l : c.lots[l.i]); c.or = s.or ? Object.assign({}, s.or) : null; c.mains = c.mains.map(l => l === s.or ? c.or : l); c.patron = s.patron ? Object.assign({}, s.patron) : null; c.prochB = c.prochG = 99; return c; };
  // P : voit (part des dangers vus), delai entre deux décisions, hesite (pause à chaque étape), porte (lots pris d'un coup), or (va chercher le lot d'or), devant (secondes d'anticipation)
  function pilote(J, s, P, alea) {
    const p = s.p, g = p._g || (p._g = graphe(J, p)), M = { L: null, but: null, pause: 0, dern: -9, cmd: { gx: 0, gy: 0 }, evite: null, cale: 0, xy: [0, 0, 0], aveugle: 0, calme: 0 };
    const TOL = Math.max(5, J.REG.marche * P.delai * 0.65);                       // un joueur lent à décider s'arrête moins juste
    const ici = () => { const j = s.j; if (j.pf !== null) { let b = null, d = 1e9; g.N.forEach((n, i) => { const e = Math.abs(n.y - j.y) * 3 + Math.abs(n.x - j.x); if (e < d) { d = e; b = i; } }); return b; } return j.sol === null ? null : g.nd(j.sol, j.x); };
    const noeud = (x, y) => { let b = null, d = 1e9; g.N.forEach((n, i) => { if (Math.abs(n.y - y) > 2) return; const e = Math.abs(n.x - x); if (e < d) { d = e; b = i; } }); return b; };
    const sec = n => !p.maree || n.y < p.maree.haut - 2 || J.maree(s, s.t + 1) > n.y + 2 && (s.t % p.maree.T) / p.maree.T < 0.34 || (s.t % p.maree.T) / p.maree.T > 0.9;
    const refus = (e, a, b) => e.t === "e" && s.ech[e.k].hs > 0.6 || p.fragile && s.mains.length && e.t !== "e" && e.t !== "p" && e.h > J.REG.chuteF - 45 || p.maree && !sec(b) && sec(a);
    function viser() {
      const u = ici(); if (u === null) return null; const tout = chemin(g, u, null, { refus }).d, but = (x, y, q) => { const n = noeud(x, y); return { n, c: tout[n], q }; };
      if (s.patron) { const l = s.lots[s.actif], o = s.or; if (o && o.etat === 0 && P.or > 0.5) { const b = but(o.x, o.y, o); if (b.c < Math.min(o.t - 2, 6)) return b; } if (s.mains.length) return but(p.trappes[0][0], p.trappes[0][1], "trappe"); return but(l.x, l.y, l); }
      const T = p.trappes.map(t => Object.assign(but(t[0], t[1], "trappe"), { coul: t[2] })).filter(t => s.mains.some(l => l === s.or || !t.coul || l.c === t.coul)).sort((a, b) => a.c - b.c), L = s.lots.filter(l => l.etat === 0).map(l => but(l.x, l.y, l)).filter(b => b.c < 1e8); if (P.tri && s.mains.length) { const k = (s.mains.find(l => l.c && l !== s.or) || {}).c; if (k) L.forEach(b => { if (b.q.c !== k) b.c += 6; }); }   // au tri, il cherche trois lots de la même couleur
      if (s.or && s.or.etat === 0 && P.or > 0 && s.mains.length < 3) { const b = but(s.or.x, s.or.y, s.or); if (b.c < s.or.t - 1.5 && b.c < 9 * P.or) return b; }
      let porte = p.froid ? Math.min(2, P.porte) : P.porte; L.sort((a, b) => a.c - b.c);
      if (s.mains.length && (s.mains.length >= porte || !L.length)) return T[0]; if (!L.length) return T[0] || null;
      if (s.mains.length && T[0]) { const chaud = p.froid ? Math.max(...s.mains.map(l => l.chaud || 0)) * J.REG.froid : 0; if (L[0].c > (P.porte > 2 ? 9 : 5) + T[0].c * 0.6 || p.froid && chaud + L[0].c * 2 + T[0].c > J.REG.froid - 4) return T[0]; }
      return L[0];
    }
    const hors = () => { M.L = null; };
    function suivre() {
      const j = s.j; if (j.etat === "ech") { const e = p.ech[j.ech], E = M.L && M.L.find(x => x.t === "e" && x.k === j.ech); return { gx: 0, gy: E ? E.s : -1 }; }
      if (j.etat === "air") { const E = M.enl; if (E) return { gx: Math.abs(E.x - j.x) < 5 ? 0 : Math.sign(E.x - j.x), gy: 0 }; return { gx: 0, gy: 0 }; }
      if (!M.L || !M.L.length) { const b = viser(); M.but = b; if (!b) return { gx: 0, gy: 0 }; const c = chemin(g, ici(), b.n, { refus }); M.L = c ? c.L : null; M.enl = null; if (!c) return { gx: 0, gy: 0 }; if (!M.L.length) { M.L = null; const x = g.N[b.n].x, q = b.q === "trappe" ? p.trappes.find(t => Math.abs(t[0] - x) < 8) : b.q; const d = (q ? q.x || q[0] : x) - j.x; return { gx: Math.abs(d) < 2 ? 0 : Math.sign(d), gy: 0 }; } if (P.hesite && M.vieux !== b.n) M.pause = s.t + P.hesite * alea(); M.vieux = b.n; }
      // La marche se fait d'une traite jusqu'à la prochaine action.
      let i = 0; while (i < M.L.length && M.L[i].t === "m") i++; const E = M.L[i], fin = E ? g.N[E.a] : g.N[M.L[M.L.length - 1].b];
      if (j.pf === null && Math.abs(fin.y - j.y) > 2) { hors(); return { gx: 0, gy: 0 }; }
      const d = fin.x - j.x, vers = m => ({ gx: Math.abs(d) < m ? 0 : Math.sign(d), gy: 0 });
      if (!E) { if (Math.abs(d) < TOL) hors(); return vers(3); }
      if (E.t === "e") { if (s.ech[E.k].hs > 0) { hors(); return { gx: 0, gy: 0 }; } const x = p.ech[E.k][0] - j.x; return { gx: Math.abs(x) < 10 ? 0 : Math.sign(x), gy: Math.abs(x) < 13 ? E.s : 0 }; }
      if (E.t === "s") { if (Math.abs(d) < TOL) { M.enl = g.N[E.b]; M.L = M.L.slice(i + 1); return { gx: E.s, gy: 0, saut: 1 }; } return vers(3); }
      if (E.t === "c") { if (Math.abs(d) < TOL + 1 && !s.plates.some((q, k) => (fin.x + E.s * 12 > q.x && fin.x + E.s * 12 < q.x + p.plates[k].l) && q.y > fin.y - 30 && q.y < fin.y + E.h - 2)) { const n = g.N[E.b]; M.enl = n; return { gx: E.s, gy: 0, chute: i }; } return vers(3); }
      if (E.t === "p") {
        const q = p.plates[E.k], e = s.plates[E.k];
        if (j.pf === E.k) { if (e.a === E.j) { const n = g.N[E.b]; if (Math.abs(n.x - j.x) < 7) hors(); return { gx: Math.sign(n.x - j.x), gy: 0 }; } const x = e.x + q.l / 2 - j.x; return { gx: Math.abs(x) < 6 ? 0 : Math.sign(x), gy: 0 }; }
        if (e.a === E.i && e.reste > 0.3 && Math.abs(d) < 14) { const x = e.x + q.l / 2 - j.x; return { gx: Math.sign(x), gy: 0 }; } return vers(3);
      }
      return { gx: 0, gy: 0 };
    }
    // Rien d'approchant à moins de 130 points : inutile d'essayer le coup de tête.
    const pres = () => { const j = s.j, q = (x, y) => Math.abs(x - j.x) < 130 && Math.abs(y - j.y) < 110, m = s.t + 0.4; return !!(s.patron || p.maree && J.maree(s, m) < j.y + 40) || s.bobines.some(b => q(b.x, b.y)) || s.glaces.some(g => q(g.x, g.y)) || (J.dg(s).chariots || []).some(c => Math.abs(c[2] - j.y) < 90) || (J.dg(s).drones || []).some(d => { const v = J.drone(d, s.t, p.k); return q(v.x, v.y); }) || (J.dg(s).vapeurs || []).some(z => q(z[0], z[1])); };
    const essai = (c, saut) => { const z = copie(s); z.cmd.gx = c.gx; z.cmd.gy = c.gy; if (saut) z.saute = 0.1; const n = Math.round(P.devant / J.PAS), k0 = z.chocs; for (let i = 0; i < n && !z.fini; i++) { J.unPas(z); if (z.chocs > k0) return i / n; } return 2; };
    const f0 = () => {                                                                // à appeler avant chaque pas ; règle s.cmd et s.saute
      const j = s.j; if (s.t < M.dern + (M.att || 0)) return; M.dern = s.t; M.att = P.delai * (0.5 + 1.2 * alea());
      if (s.t - M.xy[2] > 2.5) { if (Math.hypot(j.x - M.xy[0], j.y - M.xy[1]) < 3) M.cale++, hors(), M.calme = s.t + 0.7, M.aveugle = 1; M.xy = [j.x, j.y, s.t]; }
      if (s.etourdi > 0) { hors(); s.cmd.gx = s.cmd.gy = 0; return; }
      if (M.L && s.t > (M.revu || 0)) { M.revu = s.t + 1.5; if (j.etat === "sol" && j.pf === null) hors(); }
      let c = suivre(); if (M.pause > s.t && j.etat === "sol") c = { gx: 0, gy: 0 };
      if (c.chute !== undefined && j.etat === "air") M.L = M.L && M.L.slice(c.chute + 1);
      let saut = !!c.saut; if (j.etat === "sol") M.enlSol = 1;
      if (s.t > M.calme) { M.calme = s.t + 0.6; const v = s.faits * 10 + s.mains.length; if (v !== M.vu) { M.vu = v; M.prog = s.t; } M.aveugle = alea() > P.voit || s.t - M.prog > 9 && alea() < 0.5; }   // trop prudent trop longtemps : il force le passage
      if (!M.aveugle && s.abri <= 0 && pres()) { const r = essai(c, saut); if (r < 2) { const Z = [[{ gx: 0, gy: 0 }, 0], [{ gx: c.gx, gy: 0 }, 1], [{ gx: 0, gy: 0 }, 1], [{ gx: 1, gy: 0 }, 0], [{ gx: -1, gy: 0 }, 0], [{ gx: 1, gy: 0 }, 1], [{ gx: -1, gy: 0 }, 1], [{ gx: 0, gy: -1 }, 0], [{ gx: 0, gy: 1 }, 0]]; let m = r, k = null; for (const z of Z) { if (z[1] && j.etat === "air") continue; const v = essai(z[0], z[1]); if (v > m) { m = v; k = z; if (v === 2) break; } } if (k) { c = k[0]; if (saut || k[1]) M.L = null; saut = !!k[1]; if (saut) M.enl = c.gx ? { x: borne(j.x + c.gx * 70, 14, 346) } : { x: j.x }; } } }
      s.cmd.gx = c.gx; s.cmd.gy = c.gy; if (saut && j.etat === "sol") s.saute = 0.1;
    };
    f0.memo = M; return f0;
  }
  // Le chemin du pilote est calculé : hesite (secondes au plus, à chaque nouveau but) lui rend le temps qu'un joueur met à lire le plan.
  const PROFILS = {
    maladroit: { voit: 0.62, delai: 0.13, hesite: 1.3, porte: 2, or: 0, devant: 0.5 },
    moyen: { voit: 0.85, delai: 0.07, hesite: 0.55, porte: 2, or: 0.6, devant: 0.6 },
    adroit: { voit: 0.97, delai: 0.035, hesite: 1, porte: 3, or: 1, devant: 0.75 },
    expert: { voit: 0.985, delai: 0.03, hesite: 0.45, porte: 3, or: 1, devant: 0.85 },
    virtuose: { voit: 1, delai: 0.03, hesite: 0.03, porte: 3, or: 1, devant: 0.8, tri: 1 },            // sans faute : sert à la commande « montee »
  };
  const X = { graphe, chemin, pilote, PROFILS }; if (typeof module !== "undefined" && module.exports) module.exports = X; else root.EtageresPilote = X;
})(typeof window !== "undefined" ? window : globalThis);
