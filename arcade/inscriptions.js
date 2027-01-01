/* Inscriptions et tirage au sort d'un tournoi, dans une fenêtre animée (demande du pharmacien, 1er janvier) : un préparatoire en perspective isométrique où
   chaque volontaire entre en meeple et prend place sur les gradins ; à la clôture, l'automate répartit tout le monde vers les poules, ou les duels.
   L'animation montre le tirage calculé par le serveur (api/_tournois.js, champ tirage), dans son ordre : rien n'est tiré ici.
   Chargé à la demande par l'accueil (tournois-avis.js) et la page Arcade (tournois.js) : PharmacoInscriptions.ouvrir({ t, gens, agir }).
   t : le tournoi servi au joueur ; gens : { initiales: [pseudo, avatar] } ; agir(action, plus) : « inscrire », « decliner » ou « tournois » (relecture),
   rend { t, gens } ou { e: motif }. Décor en SVG, meeples en images déplacées par transform : aucune boucle d'images, aucune bibliothèque.
   Tirage joué une fois par joueur, par tournoi et par appareil (clé pm-arcade-tirage), puis à la demande. Mouvement réduit : tout est posé, rien ne bouge. */
window.PharmacoInscriptions = (() => {
  "use strict";
  const h = x => String(x).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";"), s = (n, mot) => n + " " + mot + (n > 1 ? "s" : ""), borner = (v, a, b) => Math.max(a, Math.min(b, v));
  const jour = d => new Date(d + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).replace(/ 1 /, " 1er "), suite = L => (L.length > 1 ? L.slice(0, -1).join(", ") + " et " : "") + L[L.length - 1];
  const calme = () => matchMedia("(prefers-reduced-motion:reduce)").matches, COUL = ["#F2BC38", "#F2A0C8", "#8FD3F0", "#F58A4B", "#A9DDB0", "#C9B3FF", "#F7E08A", "#F4C2A5"]; // mêmes couleurs de poule qu'arbre.js
  const TOUR = ["la finale", "des demi-finales", "des quarts de finale", "des huitièmes de finale"], DIT = { cloture: "Les inscriptions viennent de fermer.", close: "Les inscriptions viennent de fermer.", complet: "Le tournoi est complet.", initiales: "Ces initiales ne conviennent pas.", prises: "Ces initiales sont déjà prises.", tournoi: "Ce tournoi n'est plus à l'affiche.", joueur: "Connectez-vous avec votre fiche pour participer." };

  /* ---------- Le préparatoire, en unités de sol ---------- */
  const C3 = .8660254, S = 10.2, D = 2.8, G = .7, LG = S - D - G, HAUT = 4.9, BAS = .7, LARG = 2 * S * C3 + .5, HAUTEUR = S + HAUT + BAS, HG = 2.1; // D : profondeur des gradins, LG : leur longueur, HG : leur hauteur
  const P = (x, y, z) => [(x - y) * C3, (x + y) / 2 - (z || 0)], p = (x, y, z) => P(x, y, z).map(v => (v * 10).toFixed(1)).join(",");
  const poly = (L, f, plus) => '<path d="M' + L.join("L") + 'Z" fill="' + f + '"' + (plus || "") + "/>";
  const boite = (x, y, z, a, b, c, h1, g, d, plus) => poly([p(x, y + b, z), p(x + a, y + b, z), p(x + a, y + b, z + c), p(x, y + b, z + c)], g, plus) + poly([p(x + a, y, z), p(x + a, y + b, z), p(x + a, y + b, z + c), p(x + a, y, z + c)], d, plus) + poly([p(x, y, z + c), p(x + a, y, z + c), p(x + a, y + b, z + c), p(x, y + b, z + c)], h1, plus);
  // Plan vertical : le long du mur du fond droit (sens 1) ou gauche (sens -1). i : contenu en unités du mur, abscisse vers la droite de l'écran, ordonnée vers le bas.
  const mur = (sens, t, z, i) => { const [X, Y] = sens > 0 ? P(t, 0, z) : P(0, t, z); return '<g transform="matrix(' + [C3, .5 * sens, 0, 1, (X * 10).toFixed(1), (Y * 10).toFixed(1)].join(" ") + ')">' + i + "</g>"; };
  const flacon = (x, y, c, k) => '<g transform="translate(' + x + " " + y + ") scale(" + (k || 1) + ')"><path d="M-3 0v-7q0-2 1.800-2.600V-12h2.400v2.400Q3-9 3-7v7z" fill="#F4FAFF" fill-opacity=".85" stroke="#26076D" stroke-width=".7"/><path d="M-2.400-.4v-4.600h4.800v4.600z" fill="' + c + '"/><path d="M-1.900-14h3.800v2.400h-3.800z" fill="#5A33C4" stroke="#26076D" stroke-width=".6"/><path d="M-1.900-6.500v5" stroke="#fff" stroke-width=".8" stroke-opacity=".8"/></g>';
  function decor(R, C) {
    const d = D / R, hr = HG / R, E = []; let i;
    E.push('<defs><linearGradient id="isMd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CDB9F7"/><stop offset="1" stop-color="#A78BE8"/></linearGradient><linearGradient id="isMg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E6DAFF"/><stop offset="1" stop-color="#C3ABF3"/></linearGradient><linearGradient id="isSol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D9C9FA"/><stop offset=".55" stop-color="#F3ECFF"/><stop offset="1" stop-color="#FFFBF2"/></linearGradient><linearGradient id="isIn"><stop offset="0" stop-color="#7F6BB8"/><stop offset=".22" stop-color="#F7F3FF"/><stop offset=".45" stop-color="#CFC3EA"/><stop offset=".8" stop-color="#8E7CC4"/><stop offset="1" stop-color="#5B4796"/></linearGradient><linearGradient id="isVe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#D8F3FF"/><stop offset=".5" stop-color="#7FC4EC"/><stop offset="1" stop-color="#3F7FC0"/></linearGradient><radialGradient id="isGl" cx=".36" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".3" stop-color="#CFEBFF" stop-opacity=".25"/><stop offset=".8" stop-color="#5A33C4" stop-opacity=".22"/><stop offset="1" stop-color="#26076D" stop-opacity=".55"/></radialGradient><radialGradient id="isOm"><stop offset="0" stop-color="#26076D" stop-opacity=".35"/><stop offset="1" stop-color="#26076D" stop-opacity="0"/></radialGradient></defs>');
    // socle du diorama, sol en dalles, plinthe à gorge
    E.push('<ellipse cx="0" cy="' + (S * 5 + 14) + '" rx="' + S * 8.6 + '" ry="' + S * 4.7 + '" fill="#0A0122" opacity=".45"/>', boite(0, 0, -.55, S, S, .55, "url(#isSol)", "#8E72E0", "#5A3BB5"));
    for (i = 1; i < S; i += 1.02) E.push('<path d="M' + p(i, 0) + "L" + p(i, S) + "M" + p(0, i) + "L" + p(S, i) + '" stroke="#B9A6F0" stroke-opacity=".5" stroke-width=".5" fill="none"/>');
    E.push(poly([p(0, 0), p(S, 0), p(S, 0, HAUT - .6), p(0, 0, HAUT - .6)], "url(#isMd)"), poly([p(0, 0), p(0, S), p(0, S, HAUT - .6), p(0, 0, HAUT - .6)], "url(#isMg)"));
    E.push('<path d="M' + [p(0, S, HAUT - .6), p(0, 0, HAUT - .6), p(S, 0, HAUT - .6)].join("L") + '" fill="none" stroke="#FFFBF2" stroke-width="2.400" stroke-linejoin="round"/><path d="M' + p(0, 0) + "L" + p(0, 0, HAUT - .6) + '" stroke="#8E72E0" stroke-width=".8"/>');
    // mur gauche : le local voisin derrière sa vitre ; mur droit : étagère et écriteau
    E.push(mur(-1, S - .6, 4, '<rect width="50" height="16" rx="2" fill="#F7F3FF" stroke="#26076D" stroke-width=".9"/><rect x="2" y="2" width="46" height="12" rx="1" fill="url(#isVe)"/><path d="M2 11h46v3H2z" fill="#E9E2FA"/><path d="M4 2h42" stroke="#FFF6C9" stroke-width="1.600"/>' + flacon(10, 11, "#EC7739", .62) + flacon(16, 11, "#F2BC38", .62) + flacon(22, 11, "#4FB286", .62) + flacon(36, 11, "#F2A0C8", .62) + '<path d="M28 2L20 14M33 2L25 14" stroke="#fff" stroke-opacity=".45" stroke-width="1.500"/><path d="M25 2v12" stroke="#F7F3FF" stroke-width="1.200"/>'));
    E.push(mur(1, 3.5, 4.1, '<rect width="30" height="11" rx="2.500" fill="#26076D"/><rect x="1.100" y="1.100" width="27.800" height="8.800" rx="1.700" fill="none" stroke="#F2BC38" stroke-width=".6"/><text x="15" y="5.100" text-anchor="middle" font-family="Lilita One,sans-serif" font-size="3.700" fill="#FFE27A">TIRAGE</text><text x="15" y="8.500" text-anchor="middle" font-family="Lilita One,sans-serif" font-size="2.500" fill="#FFFBF2">sous double contrôle</text>'), mur(1, 7, 3, '<path d="M0 0h27v1.600H0z" fill="#FFFBF2" stroke="#26076D" stroke-width=".6"/><path d="M0 1.600h27v1.200H0z" fill="#26076D" opacity=".2"/>' + [["#8FD3F0", 4], ["#EC7739", 10], ["#C9B3FF", 16], ["#F2BC38", 22]].map(x => flacon(x[1], 0, x[0], .8)).join("")));
    // gradins : du rang du fond vers l'avant, places marquées au sol
    for (let r = R - 1; r >= 0; r--) { const y = D - (r + 1) * d; E.push(boite(D + G, y, 0, LG, d, (r + 1) * hr, r % 2 ? "#FFF3DC" : "#FFFBF2", "#EC7739", "#B9521C"), boite(y, D + G, 0, d, LG, (r + 1) * hr, r % 2 ? "#FFF3DC" : "#FFFBF2", "#3E1D96", "#6A45D2"));
      for (let c = 0; c < C; c++) { const t = D + G + (c + .5) * LG / C, v = y + d / 2, z = (r + 1) * hr, rx = Math.min(LG / C, d * 1.3) * 3.4; for (const [X, Y] of [P(t, v, z), P(v, t, z)]) E.push('<ellipse cx="' + (X * 10).toFixed(1) + '" cy="' + (Y * 10).toFixed(1) + '" rx="' + rx.toFixed(1) + '" ry="' + (rx * .577).toFixed(1) + '" fill="#DCCFF6"/>'); } }
    // l'automate : cuve en inox, porte des arrivées, globe à billes
    const q = 1.45, rx = q * 12.25, ry = q * 7.07, [, Y] = P(1.5, 1.5, 0), yb = Y * 10, yh = yb - 27, yg = yh - 11.500;
    E.push('<ellipse cx="0" cy="' + (yb + 3) + '" rx="' + (rx + 7) + '" ry="' + (ry + 4) + '" fill="url(#isOm)"/><path d="M' + -rx + " " + yh + "V" + yb + "A" + rx + " " + ry + " 0 0 0 " + rx + " " + yb + "V" + yh + 'z" fill="url(#isIn)" stroke="#26076D" stroke-width="1"/><path d="M' + -rx + " " + (yb - 3) + "A" + rx + " " + ry + " 0 0 0 " + rx + " " + (yb - 3) + "v3A" + rx + " " + ry + " 0 0 1 " + -rx + " " + yb + 'z" fill="#F2BC38"/><path d="M-7 ' + (yb + ry - 1) + "v-14a7 7 0 0 1 14 0v14q-7 1.600-14 0z\" fill=\"#12032F\" stroke=\"#F2BC38\" stroke-width=\"1.400\"/><path d=\"M-4.500 " + (yb + ry - .6) + "v-13a4.500 4.500 0 0 1 9 0v13z\" fill=\"#FFE58A\" opacity=\".5\"/>");
    E.push('<ellipse cx="0" cy="' + yh + '" rx="' + rx + '" ry="' + ry + '" fill="#F7F3FF" stroke="#26076D" stroke-width="1"/><ellipse cx="0" cy="' + yh + '" rx="' + rx * .8 + '" ry="' + ry * .8 + '" fill="#5A33C4" stroke="#26076D" stroke-width=".7"/><circle cx="0" cy="' + yg + '" r="13.500" fill="#2C1183"/><g class="is-perles"><circle cx="0" cy="' + yg + '" r="12.400" fill="#3F1E9F"/>' + [[-5, -6], [2, -8.500], [8, -3], [-9, 0], [-2, -1], [5, 3.500], [-5.500, 6], [1, 9]].map(([a, b], k) => '<circle cx="' + a + '" cy="' + (yg + b) + '" r="3.100" fill="' + COUL[k % 8] + '" stroke="#26076D" stroke-width=".7"/><circle cx="' + (a - 1) + '" cy="' + (yg + b - 1) + '" r=".9" fill="#fff" opacity=".85"/>').join("") + '</g><circle cx="0" cy="' + yg + '" r="13.500" fill="url(#isGl)" stroke="#FFFBF2" stroke-width="1.200"/><path d="M-8.500 ' + (yg - 5) + "q2-5 7-6.500\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\" opacity=\".9\"/>");
    return '<svg viewBox="' + [-LARG * 5, -HAUT * 10, LARG * 10, HAUTEUR * 10].join(" ") + '" aria-hidden="true">' + E.join("") + "</svg>";
  }
  const GRADINS = [[2, 2], [3, 2], [4, 2], [4, 3], [6, 3], [6, 4], [8, 4]];
  // Places sur les gradins, des premiers rangs vers le fond, en alternant les deux côtés ; m : taille d'un meeple.
  function places(C, R) { const d = D / R, hr = HG / R, L = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const t = D + G + (c + .5) * LG / C, v = D - (r + .5) * d, z = (r + 1) * hr; L.push({ x: t, y: v, z, g: 0, r }, { x: v, y: t, z, g: 1, r }); } return { L, m: Math.min(LG / C * 1.08, 1.75), pas: LG / C, noms: R < 3 }; }
  // Plateaux des poules (ou des duels) sur le sol libre : le quadrillage qui laisse les plus grands meeples.
  function plateaux(T) {
    const x0 = D + G - .1, A = S - .25 - x0, k = T.length, mx = Math.max(...T); let B = null; const loger = (a, b, n) => { let M = [0]; for (let i = 1; i <= n; i++) { const j = Math.ceil(n / i), e = Math.min(a / i, b / j); if (e > M[0] + .001) M = [e, i, j]; } return M; };
    for (let gx = 1; gx <= k; gx++) { const gy = Math.ceil(k / gx), a = A / gx - .3, b = A / gy - .3; if (a < .5 || b < .5) continue; const e = loger(a - .2, b - .2, mx)[0]; if (!B || e > B.e + .001) B = { gx, gy, a, b, e }; }
    return { seul: B.gx === 1, m: Math.min(B.e * .98, 1.9), pas: Math.min(B.e, 2.2), Q: T.map((n, i) => { const X = x0 + (i % B.gx) * (B.a + .3), Y = x0 + Math.floor(i / B.gx) * (B.b + .3), [, nx, ny] = loger(B.a - .2, B.b - .2, n), ex = Math.min((B.a - .2) / nx, B.e * 1.35), ey = Math.min((B.b - .2) / ny, B.e * 1.35); return { x: X, y: Y, a: B.a, b: B.b, L: Array.from({ length: n }, (_, j) => ({ x: X + B.a / 2 + (j % nx - (nx - 1) / 2) * ex, y: Y + B.b / 2 + (Math.floor(j / nx) - (ny - 1) / 2) * ey, z: .32 })) }; }) };
  }

  /* ---------- Un meeple debout : la silhouette de l'avatar, en volume, tournée vers le centre de la salle ---------- */
  const TRACE = "M50 4c-9 0-16 7-16 16 0 6 3 11 8 14-14 3-34 12-36 20-1 5 6 14 10 13 6-1 13-6 19-8-3 11-13 26-13 33 0 3 2 4 5 4h16c2 0 3-1 4-3l3-10 3 10c1 2 2 3 4 3h16c3 0 5-1 5-4 0-7-10-22-13-33 6 2 13 7 19 8 4 1 11-8 10-13-2-8-22-17-36-20 5-3 8-8 8-14 0-9-7-16-16-16z";
  const sombre = c => { const m = /^#([0-9a-f]{6})$/i.exec(c || ""); if (!m) return "#7F63CC"; const v = parseInt(m[1], 16), f = (a, b) => Math.round(a * .68 + b * .32); return "rgb(" + [f(v >> 16, 38), f(v >> 8 & 255, 7), f(v & 255, 109)].join(",") + ")"; };
  function debout(svg, sens) {
    const m = svg && /<g transform="translate\(20 33\) scale\(\.78\)">([\s\S]*)<\/g><\/svg>\s*$/.exec(svg), corps = m ? m[1].replace(/^<path[^>]*stroke="#fff"[^>]*\/>/, "") : '<path d="' + TRACE + '" fill="#B9A6F0" stroke="#26076D" stroke-width="8" stroke-linejoin="round"/>', f = /<path d="M50 4[^>]*fill="(#[0-9a-fA-F]{6})"/.exec(corps);
    const plan = (k, i) => '<g transform="translate(' + (k * .8660254 * sens).toFixed(2) + " " + (-k * .5).toFixed(2) + ") matrix(.8660254 " + .5 * sens + ' 0 1 0 0) translate(-39 -70) scale(.78)">' + i + "</g>"; let E = ""; const t = (c, w) => '<path d="' + TRACE + '" fill="' + c + '" stroke="' + c + '" stroke-width="' + w + '" stroke-linejoin="round"/>';
    for (let k = 12; k > 0; k -= 2) E += plan(k, t("#26076D", 8)); for (let k = 11; k > 0; k -= 1) E += plan(k, t(sombre(f && f[1]), 2));
    return "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="-70 -130 140 170" width="280" height="340">' + E + plan(0, corps) + "</svg>");
  }

  /* ---------- La fenêtre ---------- */
  let F = null; // la seule ouverte
  const cle = () => (window.PharmacoAcces && PharmacoAcces.cle ? PharmacoAcces.cle("pm-arcade-tirage") : "pm-arcade-tirage"), vus = () => { try { return JSON.parse(localStorage.getItem(cle())) || {}; } catch (e) { return {}; } };
  const vu = t => Boolean(t.tirage && vus()[t.id] === t.tirage.no + 1), noter = t => { try { localStorage.setItem(cle(), JSON.stringify(Object.fromEntries(Object.entries(vus()).filter(x => x[0] !== t.id).slice(-20).concat([[t.id, t.tirage.no + 1]])))); } catch (e) {} };
  function ouvrir(o) {
    if (F) F.fermer(); if (!document.getElementById("is-css")) document.head.append(Object.assign(document.createElement("link"), { id: "is-css", rel: "stylesheet", href: (o.base || "") + "arcade/inscriptions.css" }));
    const el = document.createElement("dialog"), foyer = document.activeElement; el.className = "is"; el.setAttribute("aria-label", "Inscriptions et tirage au sort : " + o.t.nom);
    el.innerHTML = '<div class="is-h"><h3>' + h(o.t.nom) + '</h3><button type="button" data-i="fermer" aria-label="Fermer">✕</button></div><div class="is-s" aria-hidden="true"><div class="is-w"></div><p class="is-dit"></p></div><div class="is-c"><div class="is-d"></div><div class="is-a"></div><p class="is-sr" role="status"></p></div>';
    document.body.append(el); const $ = q => el.querySelector(q), scene = $(".is-s"), monde = $(".is-w"), dit = $(".is-dit"), fixe = calme();
    let t = o.t, G = o.gens || {}, u = 0, pl = null, tier = -1, etat = "salle", no = 0, occupe = false, mot = "", saisie = false, cache = false, M = new Map(), Pz = [], minuteur = 0; const IMG = new Map(), SVG = new Map(), ANIM = new Set();
    const nom = i => (i[0] === "?" ? "Anonyme" : G[i] ? G[i][0] : i), moi = () => (o.moi ? o.moi() : t.ini || null), jeton = i => '<span class="tb-av" data-g="' + h(i) + '">' + (SVG.get(i) || '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="55" fill="#CDBDF2" stroke="#26076D" stroke-width="5"/></svg>') + "</span>";

    // ----- animations : toutes dans un même registre, mises en pause onglet masqué ou scène hors de l'écran -----
    const joue = (e, kf, opt) => { const a = e.animate(kf, { fill: "backwards", ...opt }); ANIM.add(a); if (cache) a.pause(); a.finished.then(() => ANIM.delete(a), () => ANIM.delete(a)); return a.finished; };
    const attendre = ms => { const a = new Animation(new KeyframeEffect(scene, null, { duration: ms })); ANIM.add(a); a.play(); if (cache) a.pause(); const f = () => ANIM.delete(a); a.finished.then(f, f); return a.finished; };
    const arreter = () => { no++; for (const a of [...ANIM]) { try { a.cancel(); } catch (e) {} } ANIM.clear(); el.classList.remove("tire"); };
    const veiller = () => { const c = document.hidden || hors; if (c === cache) return; cache = c; el.classList.toggle("dort", c); for (const a of ANIM) c ? a.pause() : a.play(); }; let hors = false;
    const oeil = window.IntersectionObserver ? new IntersectionObserver(L => { hors = !L[L.length - 1].isIntersecting; veiller(); }) : null; if (oeil) oeil.observe(scene); document.addEventListener("visibilitychange", veiller);

    // ----- meeples -----
    const ecran = (x, y, z) => { const [X, Y] = P(x, y, z); return [(X + LARG / 2) * u, (Y + HAUT) * u]; }, poser = (x, y) => "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px)";
    function image(i, g) {
      const k = i + g; if (IMG.has(k)) return IMG.get(k); if (!SVG.has(i)) { const a = G[i] && G[i][1], A = window.PharmacoAcces; SVG.set(i, ""); if (a && A && A.dessin) A.dessin(a).then(v => { SVG.set(i, v); for (const c of [0, 1]) IMG.delete(i + c); const m = M.get(i); if (m) { m.im.src = image(i, m.g); } el.querySelectorAll('.tb-av[data-g="' + CSS.escape(i) + '"]').forEach(x => { x.innerHTML = v; }); }, () => {}); }
      const v = debout(SVG.get(i), g ? -1 : 1); IMG.set(k, v); return v;
    }
    function creer(i) {
      const e = document.createElement("div"), m = { i, e, g: 0 }; e.className = "is-m" + (i === moi() ? " moi" : ""); e.innerHTML = "<i></i><span><img alt=\"\" draggable=\"false\"></span><b>" + h(nom(i)) + "</b>"; m.om = e.firstChild; m.sp = m.om.nextSibling; m.im = m.sp.firstChild; monde.append(e); M.set(i, m); return m;
    }
    // Pose immédiate ; l'appelant anime depuis l'ancienne place (m.de).
    function placer(m, q, taille, pas, noms) {
      const [x, y] = ecran(q.x, q.y, q.z), w = 140 / 78 * taille * u, r = taille * u * .46; m.de = m.px === undefined ? null : [m.px, m.py, m.w]; m.px = x; m.py = y; m.w = w; m.q = q; m.g = q.g || 0; const s0 = image(m.i, m.g); if (m.im.src !== s0) m.im.src = s0;
      m.e.style.transform = poser(x, y); m.e.style.zIndex = Math.round((q.x + q.y) * 40 + q.z * 4); m.om.style.cssText = "left:" + -r + "px;top:" + -r * .577 + "px;width:" + 2 * r + "px;height:" + 2 * r * .577 + "px"; m.im.style.cssText = "width:" + w + "px;left:" + -w / 2 + "px;top:" + -w * 170 / 140 * (130 / 170) + "px";
      const l = 2 * C3 * pas * u * .92, f = borner(pas * u * .3, 12, 16); m.e.style.setProperty("--l", l.toFixed(0) + "px"); m.e.style.setProperty("--t", f.toFixed(1) + "px"); m.e.style.setProperty("--v", (-taille * u * 1.5).toFixed(0) + "px"); m.e.classList.toggle("nom", Boolean(noms) && l >= 84);
    }
    // Un saut, de la dernière place à la nouvelle : trajet sur le meeple, arc et rebond sur l'image.
    function saut(m, de, d, haut, delai) {
      if (fixe || !de) return Promise.resolve(); const k = de[2] / m.w, z = m.e.style.zIndex, o2 = { duration: d, delay: delai || 0 }; m.e.style.zIndex = 2500; setTimeout(() => { if (m.e.style.zIndex === "2500") m.e.style.zIndex = z; }, (delai || 0) + d + 60);
      joue(m.e, [{ transform: poser(de[0], de[1]) }, { transform: poser(m.px, m.py) }], { ...o2, easing: "cubic-bezier(.4,.1,.5,1)" }); if (de[3]) joue(m.e, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: delai || 0 });
      return joue(m.sp, [{ transform: "translateY(0) scale(" + k * 1.06 + "," + k * .9 + ")", easing: "cubic-bezier(.2,.7,.4,1)" }, { transform: "translateY(" + -haut + "px) scale(" + (k + 1) / 2 * .97 + "," + (k + 1) / 2 * 1.06 + ")", offset: .46, easing: "cubic-bezier(.6,0,.85,.5)" }, { transform: "translateY(0) scale(1.1,.86)", offset: .84 }, { transform: "translateY(" + -haut * .05 + "px) scale(.97,1.05)", offset: .93 }, { transform: "none" }], o2);
    }
    const porte = () => { const [x, y] = ecran(2.55, 2.55, 0); return [x, y, 1.05 * 140 / 78 * u, 1]; };

    // ----- la salle -----
    const presents = () => { let k = 0; return (t.inscrits || []).map(i => (i === "???" ? "?" + k++ : i)); };
    function cadrer() {
      const W = scene.clientWidth, H = scene.clientHeight; if (!W) return false; const v = Math.min(W / LARG, (H - 42) / HAUTEUR); if (Math.abs(v - u) < .05) return false; u = v; monde.style.cssText = "width:" + LARG * u + "px;height:" + HAUTEUR * u + "px;margin:" + (21 - HAUTEUR * u / 2) + "px 0 0 " + -LARG * u / 2 + "px"; return true;
    }
    function salle(n) {
      let k = GRADINS.findIndex(([c, r]) => 2 * c * r >= Math.max(n, 4)); if (k < 0) k = GRADINS.length - 1; if (k !== tier) { tier = k; const v = monde.querySelector(":scope>svg"), x = document.createElement("div"); x.innerHTML = decor(GRADINS[k][1], GRADINS[k][0]); v ? v.replaceWith(x.firstChild) : monde.prepend(x.firstChild); } pl = places(...GRADINS[k]);
    }
    // Tout le monde à sa place ; les nouveaux entrent par l'automate, le joueur en dernier et par le milieu de la salle.
    function asseoir(anime) {
      const L = presents(), A = L.slice(0, pl.L.length), neufs = []; for (const [i, m] of M) if (!A.includes(i)) { m.e.remove(); M.delete(i); }
      const ordre = A.filter(i => M.has(i)).concat(A.filter(i => !M.has(i) && i !== moi()), A.filter(i => !M.has(i) && i === moi())); // qui est assis garde son rang
      ordre.forEach((i, k) => { const m = M.get(i) || (neufs.push(i), creer(i)); placer(m, pl.L[k], pl.m, pl.pas, pl.noms && (u >= 30 || !pl.L[k].r)); if (anime && !fixe && !neufs.includes(i) && m.de && Math.hypot(m.de[0] - m.px, m.de[1] - m.py) > 2) saut(m, m.de, 520, u, 0); }); return neufs;
    }
    async function entrer(neufs) {
      if (fixe || !neufs.length) return; const n0 = no, pas = borner(4200 / neufs.length, 65, 480), der = neufs[neufs.length - 1]; let fin = null;
      neufs.forEach((i, k) => { const m = M.get(i); if (i === moi() && i === der) return; fin = saut(m, porte(), 820, 2.2 * u, 250 + k * pas); joue(m.om, [{ opacity: 0 }, { opacity: 0, offset: .9 }, { opacity: 1 }], { duration: 820, delay: 250 + k * pas }); });
      try { if (der === moi()) await vedette(M.get(der), 250 + (neufs.length - 1) * pas); else if (fin) await fin; } catch (e) { return; } if (n0 === no && !M.get(moi())) dire("");
    }
    // L'entrée du joueur : au milieu, en grand, puis sa place.
    async function vedette(m, delai) {
      const q = m.q, [x, y] = ecran(6.6, 6.6, 0), w = 2.6 * 140 / 78 * u, p0 = porte(), fx = [m.px, m.py], k = w / m.w, z = m.e.style.zIndex; m.e.style.zIndex = 2600; m.e.classList.add("vu");
      const d = { duration: 2900, delay: delai }; joue(m.e, [{ transform: poser(p0[0], p0[1]), opacity: 0 }, { opacity: 1, offset: .04 }, { transform: poser(x, y), offset: .27, easing: "linear" }, { transform: poser(x, y), offset: .72, easing: "cubic-bezier(.4,.1,.5,1)" }, { transform: poser(...fx), opacity: 1 }], d);
      joue(m.om, [{ opacity: 0 }, { opacity: 0, offset: .97 }, { opacity: 1 }], d); setTimeout(() => { if (F && F.el === el && etat === "salle") dire("Vous entrez en salle", "#FFE27A", "Reçu"); }, delai + 700);
      await joue(m.sp, [{ transform: "scale(.4)" }, { transform: "translateY(" + -2.4 * u + "px) scale(" + k * .8 + ")", offset: .14 }, { transform: "scale(" + k * 1.12 + "," + k * .86 + ")", offset: .27 }, { transform: "translateY(" + -.35 * u + "px) scale(" + k * .97 + "," + k * 1.05 + ")", offset: .34 }, { transform: "scale(" + k + ")", offset: .41 }, { transform: "scale(" + k + ") rotate(-5deg)", offset: .5 }, { transform: "scale(" + k + ") rotate(5deg)", offset: .6 }, { transform: "scale(" + k * 1.08 + "," + k * .88 + ")", offset: .72 }, { transform: "translateY(" + -2 * u + "px) scale(" + (k + 1) / 2 + ")", offset: .86 }, { transform: "scale(1.1,.86)", offset: .96 }, { transform: "none" }], d);
      m.e.style.zIndex = z; m.q = q; dire("");
    }
    const dire = (x, k, e) => { dit.style.setProperty("--k", k || "#FFE27A"); dit.innerHTML = x ? (e ? "<em>" + h(e) + "</em>" : "") + "<span>" + x + "</span>" : ""; };

    // ----- le tirage -----
    const direct = () => t.mode && t.mode.md === "direct", groupe = k => (direct() ? "Duel " : "Poule ") + (k + 1);
    // Les noms du tirage : « ??? » (initiales effacées) reprennent les anonymes de la salle, null une place libérée ou un exempt.
    const lots = () => { let k = 0; return t.tirage.P.map(L => L.map(i => (i === "???" ? "?" + k++ : i))); };
    function dresser(T) {
      Pz.forEach(x => { x.n.remove(); x.remove(); }); const X = plateaux(T.map(L => L.length)), grand = X.Q.length && (X.Q[0].a + X.Q[0].b) * C3 * u > (X.seul ? 104 : 200); X.E = Pz = X.Q.map((q, k) => {
        const e = document.createElement("div"), c = COUL[k % 8], f = sombre(c); e.className = "is-p" + (T[k].includes(moi()) ? " moi" : ""); e.style.setProperty("--k", c); e.style.zIndex = Math.round((q.x + q.y) * 40) - 1;
        const vides = T[k].map((i, j) => { if (i) return ""; const [a, b] = P(q.L[j].x, q.L[j].y, .32), r = X.m * 4.4; return '<ellipse cx="' + a * 10 + '" cy="' + b * 10 + '" rx="' + r + '" ry="' + r * .577 + '" fill="none" stroke="#26076D" stroke-width="1" stroke-dasharray="2.500 2"/>'; }).join("");
        e.innerHTML = '<svg viewBox="' + [-LARG * 5, -HAUT * 10, LARG * 10, HAUTEUR * 10].join(" ") + '" width="' + LARG * u + '" height="' + HAUTEUR * u + '">' + poly([p(q.x + .15, q.y + .15), p(q.x + q.a + .3, q.y + .15), p(q.x + q.a + .3, q.y + q.b + .3), p(q.x + .15, q.y + q.b + .3)], "#26076D", ' opacity=".2"') + boite(q.x, q.y, 0, q.a, q.b, .32, c, f, f, ' stroke="#26076D" stroke-width=".7" stroke-linejoin="round"') + poly([p(q.x + .1, q.y + .1, .32), p(q.x + q.a - .1, q.y + .1, .32), p(q.x + q.a - .1, q.y + q.b - .1, .32), p(q.x + .1, q.y + q.b - .1, .32)], "#FFFBF2", ' opacity=".45"') + vides + '</svg><b class="is-e' + (T[k].includes(moi()) ? " moi" : "") + '" style="--t:' + (grand ? 15 : 13) + 'px">' + (grand ? groupe(k) : k + 1) + "</b>";
        const [a, b] = X.seul ? ecran(q.x + q.a, q.y, .1) : ecran(q.x + q.a, q.y + q.b, .1); const n = e.lastChild; n.style.left = a + "px"; n.style.top = b + "px"; n.style.setProperty("--k", c); monde.append(e, n); e.n = n; return e;
      }); return X;
    }
    const zoomer = k => { monde.style.transform = k > 1 ? "scale(" + k + ")" : ""; };
    const zoomFin = X => (X ? borner(1.24, 1, scene.clientWidth / ((LG + .3) * 2 * C3 * u)) : 1);
    function ranger(X, T) { T.forEach((L, k) => L.forEach((i, j) => { if (!i) return; const m = M.get(i) || creer(i); m.e.classList.remove("vu"); placer(m, { ...X.Q[k].L[j], g: 0 }, X.m, X.pas, true); })); }
    function resultat() { arreter(); etat = "poules"; const T = lots(); salle(T.flat().length); const garde = new Set(T.flat()); for (const [i, m] of M) if (!garde.has(i)) { m.e.remove(); M.delete(i); } const X = dresser(T); ranger(X, T); zoomer(fixe ? 1 : zoomFin(X)); dire(""); }
    const montrer = i => el.querySelectorAll('.is-q li[data-g="' + CSS.escape(i) + '"]').forEach(x => x.classList.add("la"));
    async function tirer() {
      arreter(); const n0 = ++no, T = lots(), tous = T.flat().filter(Boolean), un = T.length === 1, main = t.tirage.main; etat = "tirage"; Pz.forEach(x => { x.n.remove(); x.remove(); }); Pz = []; zoomer(1); noter(t); salle(T.flat().length); for (const [, m] of M) m.px = undefined;
      t = { ...t, inscrits: t.inscrits || tous }; asseoir(false); panneau(); if (fixe) { resultat(); panneau(); return; }
      try {
        dire(main ? "Poules composées par l'organisation" : un ? "Une poule unique : tout le monde ensemble" : "Inscriptions closes : place au tirage"); await attendre(1100); const X = dresser(T); X.E.forEach((e, k) => joue(e, [{ opacity: 0, transform: "translateY(" + 1.2 * u + "px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: k * 70, easing: "cubic-bezier(.3,1.4,.5,1)" })); X.E.forEach((e, k) => joue(e.n, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: 300 + k * 70 })); await attendre(560 + 70 * T.length);
        const F0 = []; T[0].forEach((_, j) => T.forEach((L, k) => { if (j < L.length) F0.push([L[j], k, j]); })); if (direct()) F0.sort((a, b) => a[2] - b[2]); const nb = F0.length, pas = main || un ? 90 : borner(13000 / nb, 210, 1050), bille = !main && !un && nb <= 24; if (!main && !un) el.classList.add("tire"); let der = null;
        for (const [i, k, j] of F0) {
          if (no !== n0) return; const c = COUL[k % 8], q = { ...X.Q[k].L[j], g: 0 }; if (!i) { if (direct() || main || un) continue; await attendre(pas / 2); continue; }
          const m = M.get(i); if (!m) continue; if (!main && !un) dire(h(nom(i)), c, groupe(k));
          if (bille) { const b = document.createElement("div"), [x, y] = ecran(1.5, 1.5, 3.85); b.className = "is-bille"; b.style.background = c; b.style.zIndex = 2700; monde.append(b); const f = Math.min(420, pas * .5); joue(b, [{ transform: poser(x, y), easing: "ease-out" }, { transform: poser((x + m.px) / 2, Math.min(y, m.py) - 1.3 * u), easing: "ease-in" }, { transform: poser(m.px, m.py - m.w * .55) }], { duration: f }).then(() => b.remove(), () => b.remove()); await attendre(f); if (no !== n0) return; }
          placer(m, q, X.m, X.pas, true); montrer(i); der = saut(m, m.de, borner(pas * 1.3, 480, 800), 2.4 * u, 0); if (i === moi()) m.e.classList.add("vu"); await attendre(bille ? pas * .55 : pas);
        }
        await der; el.classList.remove("tire"); zoomer(zoomFin(X)); etat = "poules"; const k = T.findIndex(L => L.includes(moi())); dire(k < 0 ? (direct() ? "Le tableau est prêt" : "Les poules sont prêtes") : direct() && T[k].filter(Boolean).length < 2 ? "Vous passez le premier tour sans jouer" : (direct() ? "Votre premier duel" : "C'est votre poule"), k < 0 ? "" : COUL[k % 8], k < 0 ? "Lot libéré" : groupe(k)); panneau(true); await attendre(5200); dire("");
      } catch (e) { /* passé ou fermé */ }
    }

    // ----- le panneau -----
    const mode = x => (x.md === "direct" ? "élimination directe dès le premier jour" : x.p === 1 ? "une poule unique, puis la finale" : x.p + " poules de " + [...new Set(x.t)].sort((a, b) => a - b).join(" ou ") + ", puis " + TOUR[x.nt - 1]);
    // La jauge : une seringue graduée aux paliers du serveur.
    function jauge() {
      const L = (t.paliers || []).map(x => x.n); if (!L.length) return ""; const X = k => 34 + (k + 1) * 268 / (L.length + .55), n = t.n; let k = L.filter(x => x <= n).length; const a = k ? L[k - 1] : 0, b = k < L.length ? L[k] : 64, xa = k ? X(k - 1) : 34, xb = k < L.length ? X(k) : 302, x = xa + (xb - xa) * (b > a ? Math.min(1, (n - a) / (b - a)) : 1);
      return '<svg class="is-j" viewBox="0 0 340 66" role="img" aria-label="' + h(s(n, "inscrit") + ". Paliers : " + L.join(", ")) + '"><clipPath id="isTu"><path d="M34 8h284v34H34z"/></clipPath><path d="M31 18H19v4H2v6h17v4h12z" fill="#CFC3EA" stroke="#12032F" stroke-width="1.500"/><rect x="31" y="9" width="274" height="32" rx="7" fill="#F7F3FF" fill-opacity=".2"/><rect class="li" x="34" y="12" width="268" height="26" rx="3" fill="#F2BC38" style="transform:scaleX(' + ((x - 34) / 268).toFixed(3) + ')"/><g clip-path="url(#isTu)"><g class="pi" style="transform:translateX(' + (x - 34).toFixed(1) + 'px)"><path d="M36 25h300" stroke="#CFC3EA" stroke-width="8"/><rect x="30" y="11" width="11" height="28" rx="3" fill="#26076D" stroke="#B9A6F0" stroke-width="1.500"/></g></g><rect x="317" y="8" width="8" height="34" rx="4" fill="#CFC3EA"/><rect x="31" y="9" width="274" height="32" rx="7" fill="none" stroke="#F7F3FF" stroke-width="2.500"/><path d="M38 15h260" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>' + L.map((v, i) => '<path d="M' + X(i).toFixed(1) + ' 25v15" stroke="' + (n >= v ? "#12032F" : "#FFFBF2") + '" stroke-width="2.500"/><text x="' + X(i).toFixed(1) + '" y="60"' + (n >= v ? ' style="fill:#FFE27A"' : "") + ">" + v + "</text>").join("") + "</svg>";
    }
    function paliers() {
      const L = t.paliers || [], k = L.filter(x => x.n <= t.n).length, v = L[k], m = t.mode; if (!m && !v) return "";
      return '<div class="is-f"><p>' + (m ? "<b>Avec " + s(t.n, "inscrit") + " :</b> " + mode(m) + "." : "<b>Il faut quatre volontaires</b> pour que le tournoi ait lieu.") + "</p>" + (v ? "<p><b>Encore " + s(v.n - t.n, "inscrit") + "</b> pour " + (m ? (v.md === "direct" ? "un tableau qui commence par " + TOUR[v.nt - 1] : v.p === 1 ? "une poule unique" : v.p + " poules et " + TOUR[v.nt - 1]) : "ouvrir, avec " + mode(v)) + ".</p>" : "") + "</div>";
    }
    const registre = () => { const L = presents(); return L.length ? "<h4>Volontaires</h4><ul class=\"is-l\">" + L.map(i => '<li class="' + (i === moi() ? "moi" : "") + '">' + jeton(i) + "<b>" + h(nom(i)) + (i === moi() ? '<span class="is-sr"> (vous)</span>' : "") + "</b></li>").join("") + "</ul>" : ""; };
    const repartition = () => '<div class="is-q' + (etat === "tirage" ? " cours" : "") + '">' + lots().map((L, k) => '<section style="--k:' + COUL[k % 8] + '" class="' + (L.includes(moi()) ? "moi" : "") + '"><h5>' + groupe(k) + "</h5><ul>" + L.map(i => (i ? '<li data-g="' + h(i) + '" class="' + (i === moi() ? "moi" : "") + '">' + jeton(i) + "<b>" + h(nom(i)) + "</b></li>" : '<li class="no">' + (direct() ? "Sans adversaire" : "Place libérée") + "</li>")).join("") + "</ul></section>").join("") + "</div>";
    const clos = () => t.ferme || t.phase !== "inscriptions";
    function panneau(annonce) {
      const d = $(".is-d"), a = $(".is-a"), y = d.scrollTop, pret = Boolean(t.tirage); let H = '<p class="is-n"><strong>' + t.n + "</strong><b>volontaire" + (t.n > 1 ? "s" : "") + "</b></p>", A = "";
      H += "<p>" + (clos() ? "Inscriptions closes depuis le " + jour(t.clot) + " au soir." : "Inscriptions jusqu'au <b>" + jour(t.clot) + "</b> au soir.") + "</p>";
      if (!clos()) H += jauge() + paliers() + registre();
      else if (!pret) H += '<div class="is-f" style="margin-top:12px"><p><b>Il fallait quatre volontaires au moins.</b> Le tournoi n\'aura pas lieu.</p></div>' + registre();
      else H += '<div class="is-f" style="margin-top:12px"><p><b>Format :</b> ' + mode(t.mode) + ". Premier essai le " + jour(t.d) + ".</p><p>" + (t.tirage.main ? "Pas de tirage au sort : l'organisation a composé les poules." : t.tirage.P.length === 1 ? "Pas de tirage au sort : il n'y a qu'une poule." : "Tirage calculé et figé par le serveur à la clôture. L'animation le montre, elle ne tire rien.") + "</p></div>" + "<h4>" + (direct() ? "Premier tour" : "Les poules") + "</h4>" + repartition();
      const inv = '<button type="button" class="ou" data-i="inscrire"' + (occupe ? " disabled" : "") + ">Je participe</button>";
      if (!clos()) A = !o.agir ? "" : saisie ? '<form><label for="isIni">Vos trois initiales, pour les tableaux de la salle</label><input id="isIni" maxlength="3" autocapitalize="characters" autocomplete="off" spellcheck="false"><button class="ou">Je participe</button></form>' : t.moi ? '<p class="bon">Vous participez. Premier essai le ' + jour(t.d) + ".</p>" : t.invite === 0 ? "<p>Pas cette fois : c'est noté. Vous pouvez changer d'avis jusqu'à la clôture.</p>" + inv : inv + '<button type="button" class="no" data-i="decliner"' + (occupe ? " disabled" : "") + ">Pas cette fois</button>";
      if (mot) A = "<p>" + h(mot) + "</p>" + A; d.innerHTML = H; d.scrollTop = y; const foc = a.contains(document.activeElement); a.innerHTML = A; if (saisie && $("#isIni")) $("#isIni").focus(); else if (foc && !a.contains(document.activeElement)) (a.querySelector("button") || $(".is-h button")).focus();
      const B = scene.querySelector(".is-bt"); if (B) B.remove(); if (pret && !fixe) { const b = document.createElement("div"); b.className = "is-bt"; b.innerHTML = etat === "tirage" ? '<button type="button" data-i="passer">Passer</button>' : '<button type="button" data-i="revoir">' + (t.tirage.main || t.tirage.P.length === 1 ? "Revoir" : "Revoir<i> le tirage</i>") + "</button>"; scene.append(b); }
      if (annonce && pret) { const T = lots(), k = T.findIndex(L => L.includes(moi())), x = k < 0 ? [] : T[k].filter(i => i && i !== moi()); $(".is-sr").textContent = k < 0 ? "Répartition affichée." : "Vous êtes " + (direct() ? "au duel " : "en poule ") + (k + 1) + (x.length ? " avec " + suite(x.map(nom)) : "") + "."; }
    }

    // ----- réponses et arrivées -----
    function recevoir(r) { if (!r.t) return; const avant = Boolean(t.tirage), w = t.tirage && t.tirage.no; if (r.gens) { G = r.gens; } t = r.t; if (t.tirage && (!avant || w !== t.tirage.no)) { tirer(); return; } if (etat !== "salle") return panneau(); const k = tier; salle(presents().length); const N = asseoir(tier === k || !fixe); panneau(); entrer(N); }
    async function agir(a, plus) {
      if (occupe) return; occupe = true; mot = ""; panneau(); const r = await o.agir(a, plus); occupe = false; if (!F || F.el !== el) return;
      if (r.e === "initiales" && !plus) { saisie = true; panneau(); return; } if (r.e) { mot = DIT[r.e] || "Le serveur ne répond pas : réessayez dans un instant."; if (r.e !== "prises" && r.e !== "initiales") saisie = false; panneau(); return; }
      saisie = false; recevoir(r); $(".is-sr").textContent = a === "inscrire" ? "Vous participez au tournoi." : "C'est noté : pas cette fois.";
    }
    const guetter = () => { minuteur = setInterval(async () => { if (document.hidden || occupe || saisie || etat !== "salle" || !o.agir) return; const r = await o.agir("tournois"); if (F && F.el === el && !r.e && r.t && !occupe && !saisie && JSON.stringify(r.t) !== JSON.stringify(t)) recevoir(r); }, 25000); };
    el.addEventListener("click", e => {
      if (e.target === el) return fermer(); const m = e.target.closest(".is-m"); if (m) { const b = m.classList.contains("vu"); el.querySelectorAll(".is-m.vu").forEach(x => x.classList.remove("vu")); if (!b) m.classList.add("vu"); return; }
      const b = e.target.closest("[data-i]"); if (!b) return; const a = b.dataset.i; if (a === "fermer") fermer(); if (a === "passer") { resultat(); panneau(true); $(".is-bt button").focus(); } if (a === "revoir") { tirer(); const x = $(".is-bt button"); if (x) x.focus(); } if (a === "inscrire" || a === "decliner") agir(a);
    });
    el.addEventListener("submit", e => { e.preventDefault(); const v = $("#isIni").value.trim().toUpperCase(); if (/^[A-Z0-9]{3}$/.test(v)) agir("inscrire", { initiales: v }); else { mot = "Trois lettres ou chiffres."; panneau(); } });
    el.addEventListener("keydown", e => e.stopPropagation()); // les raccourcis de la page dorment derrière la fenêtre
    const ro = window.ResizeObserver ? new ResizeObserver(() => { if (!cadrer()) return; if (etat === "salle") { arreter(); asseoir(false); } else resultat(), panneau(); }) : null;
    function fermer() { if (!F || F.el !== el) return; F = null; arreter(); clearInterval(minuteur); if (oeil) oeil.disconnect(); if (ro) ro.disconnect(); document.removeEventListener("visibilitychange", veiller); removeEventListener("resize", haut); el.close(); el.remove(); if (foyer && foyer.isConnected) foyer.focus({ preventScroll: true }); if (o.fin) o.fin(t); }
    el.addEventListener("close", fermer); F = { el, fermer };
    const partir = () => { if (!F || F.el !== el) return; haut(); cadrer(); salle(presents().length); if (t.tirage) { if (vu(t) && !o.rejouer || fixe) { noter(t); resultat(); panneau(true); } else tirer(); } else { const N = asseoir(false); panneau(); entrer(N); guetter(); } if (ro) ro.observe(scene); };
    // Empilée (téléphone, tablette), la scène prend la hauteur de son dessin.
    const haut = () => { const emp = getComputedStyle(el).gridTemplateColumns.trim().split(" ").length < 2; scene.style.height = emp ? Math.min(scene.clientWidth * HAUTEUR / LARG + 42, innerHeight * .52) + "px" : ""; }; addEventListener("resize", haut);
    el.showModal(); $(".is-h button").focus({ preventScroll: true }); const css = document.getElementById("is-css"); css.sheet ? partir() : (css.addEventListener("load", partir), css.addEventListener("error", partir)); return { fermer, el, recevoir };
  }
  return { ouvrir, vu };
})();
