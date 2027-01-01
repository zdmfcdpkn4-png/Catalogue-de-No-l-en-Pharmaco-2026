/* Tournoi dessiné (demande du pharmacien, 1er janvier) : frise des étapes, arbre de l'élimination autour de la coupe, poules en grilles de rencontres,
   podium. Joueurs en meeple et pseudo. Partagé par la page Arcade (tournois.js, defis.js, salle de nuit) et le tableau de bord (tournois-admin.js,
   fond clair). Les pseudos et meeples viennent du serveur (gens : { initiales: [pseudo, avatar] }), pour un joueur connecté ou l'administration ;
   sans eux, les initiales. Le dessin des meeples est celui du site (PharmacoAcces.dessin). Aucun appel serveur ici.
   PharmacoArbre : nom(ini), meeple(ini), html(t, { clair }), plan(f, tailles), poser(el) à appeler après chaque écriture dans la page. */
window.PharmacoArbre = (() => {
  "use strict";
  let G = {}, actif = false; const D = new Map(), VUS = new WeakMap();
  const h = x => String(x).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";"), fr = n => Number(n).toLocaleString("fr-FR"), plus = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10), dem = n => (n % 1 ? (n > 1 ? Math.floor(n) : "") + "½" : String(n));
  const jeu = n => (window.PharmacoArcadeTous || window.PharmacoArcadeJeux || []).find(g => g.n === n) || { n, t: n };
  const dt = (d, m) => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", ...(m ? { month: "short" } : {}), timeZone: "UTC" }).replace(/^1(?= |$)/, "1er"), periode = (a, b) => dt(a, a.slice(0, 7) !== b.slice(0, 7)) + " au " + dt(b, 1);
  const ETAPES = ["Finale", "Demi-finales", "Quarts", "Huitièmes"], COUL = ["#F2BC38", "#F2A0C8", "#8FD3F0", "#F58A4B", "#A9DDB0", "#C9B3FF", "#F7E08A", "#F4C2A5"];
  const nom = i => (i === "???" ? "Anonyme" : G[i] ? G[i][0] : i);
  const meeple = i => !actif ? "" : '<span class="tb-av" data-av="' + h(i || "") + '">' + (i && D.get(i) || jeton(i)) + "</span>";
  // Place vide : un jeton en pointillés ; joueur sans meeple connu : une silhouette.
  const jeton = i => '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="55" fill="' + (i ? "#FFFBF2" : "#CDBDF2") + '" stroke="#26076D" stroke-width="5"' + (i ? "" : ' stroke-dasharray="13 9"') + '/>' + (i ? '<path d="M60 26a14 14 0 0 1 9 25c12 3 26 10 26 17 0 6-9 6-22 3 2 9 11 19 11 25H66l-6-12-6 12H36c0-6 9-16 11-25-13 3-22 3-22-3 0-7 14-14 26-17a14 14 0 0 1 9-25z" fill="#B9A6F0" stroke="#26076D" stroke-width="5" stroke-linejoin="round"/>' : '<text x="60" y="79" text-anchor="middle" font-family="Lilita One,sans-serif" font-size="54" fill="#26076D">?</text>') + "</svg>";
  const COUPE = '<svg viewBox="0 0 120 128" aria-hidden="true"><defs><linearGradient id="tbOr"><stop offset="0" stop-color="#B8750F"/><stop offset=".3" stop-color="#FFE58A"/><stop offset=".5" stop-color="#FFF6CF"/><stop offset=".72" stop-color="#F2BC38"/><stop offset="1" stop-color="#9A5A08"/></linearGradient></defs><g stroke="#26076D" stroke-width="5" stroke-linejoin="round"><path d="M30 22H10c0 26 10 38 28 41M90 22h20c0 26-10 38-28 41" fill="none" stroke-width="13"/><path d="M30 22H10c0 26 10 38 28 41M90 22h20c0 26-10 38-28 41" fill="none" stroke="#F2BC38"/><path d="M26 10h68v28c0 26-14 41-34 41S26 64 26 38z" fill="url(#tbOr)"/><path d="M53 78h14l3 20H50z" fill="url(#tbOr)"/><path d="M34 98h52v24H34z" fill="#5A33C4"/></g><path d="M60 24c-3 7-10 12-10 20a10 10 0 0 0 20 0c0-8-7-13-10-20z" fill="#EC7739" stroke="#26076D" stroke-width="4"/></svg>';

  /* ---------- Les tours, ceux à venir compris ---------- */
  const places = m => { let L = [1]; while (L.length < m) L = L.flatMap((x, i) => (i % 2 ? [L.length * 2 + 1 - x, x] : [x, L.length * 2 + 1 - x])); return L; }; // même tableau que le serveur
  function etapes(t) {
    const Q = (t.poules || []).map(p => Math.min(p.q, p.l.length)), N = Q.reduce((a, b) => a + b, 0) || t.mode && t.mode.N || 0, R = t.tours ? t.tours.map((r, i) => ({ ...r, court: i === t.t && t.phase === "tour" })) : []; if (!R.length && (N < 2 || !Q.length)) return [];
    const nt = Math.ceil(Math.log2(R.length ? R[0].m.length * 2 : N));
    for (let i = R.length; i < nt; i++) {
      const rang = nt - 1 - i, du = plus(t.finP, 1 + i * t.dt), r = { borne: t.finales[rang], du, au: plus(du, t.dt - 1), m: Array.from({ length: 2 ** rang }, () => ({ a: null, b: null })) };
      if (!i) { const T = [], L = places(2 ** nt); for (let k = 0; T.length < N; k++) Q.forEach(q => { if (k < q) T.push(k ? k + 1 + "e de poule" : "1er de poule"); }); r.m = r.m.map((_, k) => { const a = T[L[2 * k] - 1], b = T[L[2 * k + 1] - 1]; return b && a ? { a: null, b: null, la: a, lb: b } : { a: null, un: 1, la: a || b }; }); }
      if (t.pf && !rang && N > 3) r.pf = { a: null, b: null }; R.push(r);
    }
    R.forEach((r, i) => { r.rang = nt - 1 - i; }); return R;
  }

  /* ---------- Cartes ---------- */
  const seul = d => d.un || d.a && !d.b && d.g;
  function camp(d, c, clos) {
    const i = d[c], v = d[c === "a" ? "x" : "y"], j = d[c === "a" ? "ja" : "jb"], lab = d["l" + c], n = i ? nom(i) : lab || "à venir";
    return '<span class="tb-j ' + (d.g === c ? "g" : d.g ? "p" : "") + (d.moi === c ? " moi" : "") + '">' + meeple(i) + "<b" + (n.length > 7 ? ' class="lo' + (n.length > 11 ? " tl" : "") + '"' : "") + ">" + h(n) + (d.moi === c ? '<span class="tb-sr"> (vous)</span>' : "") + "</b><small>" + (seul(d) ? "exempt" : !i ? "" : v !== null && v !== undefined ? fr(v) : clos ? "absent" : j ? "a joué" : "à jouer") + "</small></span>";
  }
  const carte = (d, r, k, st, cl) => '<button type="button" class="tb-ma ' + (cl || "") + (seul(d) ? " un" : "") + (d.moi && r.court ? " en" : "") + '" style="' + st + '" data-tb="' + r.rang + "," + k + '">' + camp(d, "a", r.clos) + (seul(d) ? "" : camp(d, "b", r.clos)) + "</button>";

  // L'arbre : deux moitiés vers la coupe, de haut en bas et de bas en haut au téléphone, de gauche et de droite sur un grand écran.
  function arbre(el, R) {
    const W = el.clientWidth; if (!W) return; const por = W < 760, N = R.length, u = 2 * N - .55, pos = [], moitie = r => Math.max(1, R[r].m.length / 2);
    const wc = r => (por ? Math.min(W / moitie(r) - 9, 186) : Math.min(W / u - 20, 200)), serre = w => w < 118, hc = w => (serre(w) ? 104 : 122), wf = por ? Math.min(W - 20, 236) : Math.min(230, Math.max(wc(0), 200)), hf = 150, hco = 112; let H;
    if (por) {
      let y = 0; const Y = [], Z = []; for (let r = 0; r < N - 1; r++) { const k = hc(wc(r)); Y.push(y + k / 2); y += k + 38; }
      const yf = y + hco + hf / 2 + 4; let yb = yf + hf / 2 + 38; for (let r = N - 2; r >= 0; r--) { const k = hc(wc(r)); Z[r] = yb + k / 2; yb += k + 38; } H = yb - 30;
      R.forEach((t, r) => pos.push(t.m.map((_, i) => { const m = moitie(r); return r === N - 1 ? [W / 2, yf] : [W / m * ((i % m) + .5), i < m ? Y[r] : Z[r]]; })));
    } else {
      H = Math.max(moitie(0) * 142, N > 1 ? 400 : 290); const cw = W / u; R.forEach((t, r) => pos.push(t.m.map((_, i) => { const m = moitie(r); return r === N - 1 ? [W / 2, H / 2 + 50] : [i < m ? cw * (r + .5) : W - cw * (r + .5), H / m * ((i % m) + .5)]; })));
    }
    const L = []; for (let r = 0; r < N - 1; r++) R[r].m.forEach((d, i) => {
      const [x, y] = pos[r][i], [X, Y] = pos[r + 1][i >> 1], k = hc(wc(r)); let p; if (por) p = "M" + x + " " + y + "V" + (y + (Y > y ? 1 : -1) * (k / 2 + 19)) + "H" + X + "V" + Y; else p = "M" + x + " " + y + "H" + (x + (X > x ? 1 : -1) * W / u / 2) + "V" + Y + "H" + X;
      L.push([d.g ? 1 : 0, '<path d="' + p + '" class="o"/><path d="' + p + '" class="' + (d.g ? "g" : "") + '"/>']);
    });
    const [fx, fy] = pos[N - 1][0]; el.style.height = H + "px";
    el.innerHTML = '<svg class="tb-li" aria-hidden="true">' + L.sort((a, b) => a[0] - b[0]).map(x => x[1]).join("") + "</svg>" + R.map((t, r) => t.m.map((d, i) => { const F = r === N - 1, w = F ? wf : wc(r), s = serre(w); return carte(d, t, i, "left:" + pos[r][i][0] + "px;top:" + pos[r][i][1] + "px;width:" + w + "px;--a:" + (F ? 76 : s ? Math.min(w / 2 - 4, 44) : 58) + "px", (s ? "co " : "") + (F ? "fin" : "")); }).join("")).join("") + '<div class="tb-cu" style="left:' + fx + "px;top:" + (fy - hf / 2 + 4) + "px;width:" + (por ? 100 : 116) + 'px">' + COUPE + "</div>";
    remplir(el);
  }

  function poule(t, p, k) {
    const vide = !p.l[0], n = p.l.length, commence = t.phase !== "inscriptions" && t.phase !== "brouillon" && !vide, grille = commence && n <= 8;
    const tete = '<section class="tb-po n' + n + '" style="--k:' + COUL[k % 8] + '"><header><h4>Poule ' + (k + 1) + "</h4><span>" + p.q + (p.q > 1 ? " qualifiés" : " qualifié") + "</span></header>";
    if (!commence) return tete + '<ul class="tb-vo">' + p.l.map(x => "<li>" + meeple(x && x[0]) + "<b>" + (x ? h(nom(x[0])) : "à venir") + "</b></li>").join("") + "</ul></section>";
    return tete + '<table><thead><tr><th class="no" scope="col">Joueur</th>' + (grille ? p.l.map(x => '<th class="cx" scope="col"><span class="tb-sr">Contre ' + h(nom(x[0])) + "</span>" + meeple(x[0]) + "</th>").join("") : "") + '<th class="vi" scope="col">Vict.</th></tr></thead><tbody>' + p.l.map((x, i) => '<tr class="' + (i < p.q ? "q" : "") + (i === p.q ? " li" : "") + (x[4] ? " moi" : "") + '"><td class="no"><div><i>' + (i + 1) + "</i>" + meeple(x[0]) + "<div><b" + (nom(x[0]).length > 7 ? ' class="lo"' : "") + ">" + h(nom(x[0])) + (x[4] ? '<span class="tb-sr"> (vous)</span>' : "") + "</b><small>" + (x[3] ? fr(x[2]) + " pts" : "pas joué") + "</small></div></div></td>"
      + (grille ? (x[5] || []).map((c, j) => '<td class="cx"><span class="' + (i === j ? "x" : !c ? "" : c[0] > c[1] ? "v" : c[0] < c[1] ? "d" : "") + '">' + (i === j || !c ? "" : dem(c[0]) + "-" + dem(c[1])) + "</span></td>").join("") : "") + '<td class="vi">' + dem(x[1]) + "</td></tr>").join("") + "</tbody></table></section>";
  }
  const frise = (t, R) => {
    const sans = t.mode && t.mode.md === "direct" ? 1 : 0, ici = t.phase === "poules" ? 0 : t.phase === "tour" ? 1 - sans + t.t : t.phase === "fini" ? 99 : -1, F = (sans ? [] : [{ n: "Poules", b: t.bornes[0], d: t.d, a: t.finP }]).concat(R.map(r => ({ n: ETAPES[r.rang], b: r.borne, d: r.du, a: r.au })));
    return '<ol class="tb-fr">' + F.map((f, i) => '<li class="' + (i < ici ? "f" : i === ici ? "ic" : "") + '"><img src="arcade/ecrans/' + jeu(f.b).n + '.webp" alt="" width="56" height="56" loading="lazy"><b>' + f.n + (i === ici ? '<span class="tb-sr"> (en cours)</span>' : "") + "</b><span>" + periode(f.d, f.a) + "</span></li>").join("") + "</ol>";
  };
  function podium(t) {
    const P = t.podium, L = [[P[1][0], "m2", "Finaliste", "ar"], [P[0][0], "m1", "Vainqueur", "or"]].concat(P[2].map(i => [i, "m3", P[3] ? "Troisième" : "Demi-finaliste", "br"])).filter(x => x[0]);
    return '<ol class="tb-pd">' + L.map(x => '<li class="' + x[1] + '"><img src="arcade/decor/m-' + x[3] + '-r.webp" alt="" width="34" height="45">' + meeple(x[0]) + "<p><b" + (nom(x[0]).length > 8 ? ' class="lo"' : "") + ">" + h(nom(x[0])) + "</b>" + x[2] + "</p></li>").join("") + "</ol>";
  }
  const LEG = { nuit: "", clair: "" };
  // html(t) : tout le tournoi ; poser(el) y dessine l'arbre, à la largeur du moment, et les meeples.
  function html(t, o) {
    const R = etapes(t), P = t.poules || [], k = "t" + Math.random().toString(36).slice(2, 9), jouees = t.phase !== "inscriptions" && t.phase !== "brouillon";
    LEG[k] = { t, R }; const pf = R.length && R[R.length - 1].pf, A = R.length ? '<div class="tb-ar" role="group" aria-label="Tableau de l\'élimination directe"></div>' + (pf ? '<div class="tb-pf"><h4>Petite finale, pour la troisième place</h4>' + carte(pf, R[R.length - 1], "pf", "--a:58px") + "</div>" : "") : "";
    const Q = P.length ? '<h4 class="tb-h">Les poules</h4><div class="tb-ps">' + P.map((p, i) => poule(t, p, i)).join("") + "</div>" + (jouees ? '<p class="tb-n"><span class="cx">Chaque case : les bornes gagnées, puis perdues, contre le joueur de la colonne. </span>Au-dessus des pointillés dorés : ' + (t.phase === "poules" ? "en place qualificative" : "qualifié") + ".</p>" : "") : "";
    return '<div class="tb' + (o && o.clair ? " clair" : "") + '" data-arbre="' + k + '">' + frise(t, R) + (t.podium ? podium(t) : "") + (t.phase === "tour" || t.phase === "fini" ? A + Q : Q + (A ? '<h4 class="tb-h">Le tableau à remplir</h4>' + A : "")) + "</div>";
  }
  // Aperçu du constructeur : f ses réglages, T les tailles de poule prévues, q les qualifiés par poule.
  const plan = (f, T, q, n) => (T.length ? avecPoules(f, T, q) : html({ phase: "brouillon", mode: { md: "direct", N: n }, bornes: f.b, finales: f.f, d: f.d, finP: plus(f.d, -1), dt: f.dt, pf: f.pf, poules: [], tours: sansPoules(f, n) }, { clair: true })), avecPoules = (f, T, q) => html({ phase: "brouillon", bornes: f.b, finales: f.f, d: f.d, finP: plus(f.d, f.dp - 1), dt: f.dt, pf: f.pf, poules: T.map(n => ({ q: Math.min(q, n), l: Array(n).fill(null) })) }, { clair: true });

  // Sans poules : le premier tour pour n joueurs, exempts compris.
  const sansPoules = (f, n) => { const nt = Math.ceil(Math.log2(n)), L = places(2 ** nt); return [{ borne: f.f[nt - 1], du: f.d, au: plus(f.d, f.dt - 1), m: Array.from({ length: 2 ** (nt - 1) }, (_, k) => (Math.max(L[2 * k], L[2 * k + 1]) > n ? { a: null, un: 1 } : { a: null, b: null })) }]; };
  const ro = window.ResizeObserver ? new ResizeObserver(E => E.forEach(e => { const el = e.target, w = el.clientWidth, v = VUS.get(el); if (v && v.w !== w) { v.w = w; arbre(el, v.R); } })) : null;
  function remplir(el) {
    for (const x of el.querySelectorAll(".tb-av[data-av]")) { const i = x.dataset.av; if (!i || x.dataset.ok) continue; x.dataset.ok = 1; if (D.has(i)) continue; const g = G[i], A = window.PharmacoAcces; if (g && g[1] && A && A.dessin) A.dessin(g[1]).then(s => { D.set(i, s); x.innerHTML = s; }, () => {}); }
  }
  function poser(el) {
    if (!document.getElementById("tb-css")) document.head.append(Object.assign(document.createElement("link"), { id: "tb-css", rel: "stylesheet", href: "arcade/arbre.css" }));
    for (const x of el.querySelectorAll("[data-arbre]")) { const c = LEG[x.dataset.arbre], a = x.querySelector(".tb-ar"); if (!c || x.onclick) continue; delete LEG[x.dataset.arbre]; if (a) { VUS.set(a, { R: c.R, w: a.clientWidth }); arbre(a, c.R); if (ro) ro.observe(a); } x.onclick = e => { const b = e.target.closest("[data-tb]"); if (b) fiche(c.t, c.R, b.dataset.tb.split(",")); }; }
    remplir(el);
  }
  // Un match en grand.
  function fiche(t, R, [rang, k]) {
    const r = R.find(x => x.rang === +rang), d = k === "pf" ? r.pf : r.m[+k], g = jeu(r.borne), F = document.createElement("dialog"); F.className = "tb-fi"; F.setAttribute("aria-label", k === "pf" ? "Petite finale" : ETAPES[r.rang]);
    F.innerHTML = "<h3>" + (k === "pf" ? "Petite finale" : ETAPES[r.rang]) + '</h3><div class="tb-du">' + camp(d, "a", r.clos) + (seul(d) ? '<p>Sans adversaire à ce tour : la place au suivant est acquise.</p>' : camp(d, "b", r.clos)) + '</div><div class="tb-bn"><img src="arcade/ecrans/' + g.n + '.webp" alt="" width="58" height="63"><p><b>' + h(g.t) + "</b><br>" + (t.nf ? "Niveau " + t.nf + ", trois essais<br>" : "") + periode(r.du, r.au) + "</p></div>" + (d.ja !== undefined && !r.clos && d.b ? "<p>Les scores se découvrent à la fin du tour.</p>" : "") + '<button type="button">Fermer</button>';
    document.body.append(F); F.onclick = e => { e.stopPropagation(); if (e.target === F || e.target.closest("button")) F.close(); }; F.onclose = () => F.remove(); remplir(F); F.showModal();
  }
  const recevoir = g => { if (!g) return; actif = true; // le serveur n'envoie gens qu'à partir du 25 janvier : avant, ni meeple ni dessin
    for (const i in g) if (!G[i] || JSON.stringify(G[i][1]) !== JSON.stringify(g[i][1])) D.delete(i); G = { ...g }; };
  recevoir(window.PharmacoGens); return { nom, meeple, html, plan, poser, recevoir, actif: () => actif };
})();
