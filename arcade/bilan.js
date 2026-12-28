/* Mise en scène des parties d'arcade (demandes du pharmacien, 24 décembre) : le bandeau de score vu de tous les jeux, l'habillage de borne
   autour de l'écran, le rideau entre deux niveaux et l'écran de fin de niveau à quatre étoiles. Commun à la salle, aux coupes et à la page d'essai.
   Étoiles : bronze, argent, or et platine valent une, deux, trois et quatre étoiles, à écarts réguliers (demande du pharmacien, 27 décembre) ; la quatrième change la couleur de toutes. */
window.PharmacoBilan = (() => {
  const CALME = () => matchMedia("(prefers-reduced-motion:reduce)").matches, LOGO = "img/logo-pharmacotechnie.webp";
  const NIV = [[1000, "bronze"], [1500, "argent"], [2000, "or"], [2450, "platine"]], NOMS = ["", "Bronze", "Argent", "Or", "Platine"]; // seuils au niveau 1, à multiplier par le coefficient
  const seuil = (k, coef) => Math.ceil(NIV[k][0] * coef / 10) * 10, rang = (pts, coef) => NIV.filter((_, k) => pts >= seuil(k, coef)).length;
  const fr = n => Math.round(Number(n) || 0).toLocaleString("fr-FR"), vib = n => { try { if (window.PharmacoVibre) window.PharmacoVibre(n); } catch (e) {} };
  const ETOILE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4.500l5.900 12.500 13.600 1.700-10 9.400 2.600 13.500L24 35l-12.100 6.600 2.600-13.500-10-9.400L18.100 17z"/></svg>';
  const PETITE = ETOILE.replace(/<path[^>]*>/, m => m + m.replace("<path", '<path class="p"')); // étoile du bandeau : son contour, puis la même, pleine, découverte de gauche à droite
  let audio = () => null; // la salle y branche son contexte sonore, muet si le joueur a coupé le son
  const moteur = (f, ...a) => { const M = window.PharmacoArcadeSon; try { return Boolean(M && M[f](...a)); } catch (e) { return false; } }; // pendant la partie d'une borne à ambiance, son.js prend la main
  function note(f, t, d, v, type) { if (moteur("note", f, t, d, v, type)) return; const x = audio(); if (!x) return; try { const o = x.createOscillator(), g = x.createGain(), a = x.currentTime + (t || 0); o.type = type || "triangle"; o.frequency.value = f; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v || .14, a + .008); g.gain.exponentialRampToValueAtTime(.0008, a + d); o.connect(g); g.connect(x.destination); o.start(a); o.stop(a + d + .02); } catch (e) {} }
  const DO = [587.33, 783.99, 880, 1174.66]; // ré, sol, la, ré : la couleur de la musique des parties et de celle de la salle
  // Écrans de la salle et des coupes : [fréquence, départ, durée, volume], quatre notes au plus, sous la seconde ; ni air ni citation.
  const JINGLES = { fini: [[587, 0, .2, .1], [440, .13, .22, .1], [294, .27, .55, .13]], bien: [[294, 0, .3, .09], [440, .07, .3, .09], [587, .14, .5, .1]], record: [[587, 0, .16, .1], [880, .09, .16, .1], [1175, .18, .45, .1]], brevet: [[392, 0, .4, .09], [587, .08, .4, .09], [784, .16, .4, .09], [1175, .24, .6, .08]], palmares: [[784, 0, .14, .08], [1175, .1, .35, .08]], podium: [[294, 0, .7, .1], [440, 0, .7, .08], [587, .16, .7, .1], [880, .3, .7, .08]], epreuve: [[440, 0, .16, .09], [587, .1, .3, .09]], cran: [[784, 0, .04, .05]], valide: [[587, 0, .1, .08], [880, .07, .22, .08]] };
  const jingle = nom => { if (JINGLES[nom]) JINGLES[nom].forEach(q => note(...q)); };

  // Bandeau : ce que l'on joue à gauche, le score en grand à droite, quatre étoiles qui se remplissent l'une après l'autre et la jauge du dessous.
  // maj(v, e) : v, les points acquis ; e, facultatif, où en est la partie au rythme tenu : ce que valent déjà les primes que le jeu ne verse qu'à l'arrivée
  // (demande du pharmacien, 27 décembre : les étoiles restaient éteintes jusqu'au bilan). e remplit étoiles et jauge en transparence, jamais jusqu'au bout ;
  // seuls les points acquis, v, allument une étoile : une étoile allumée ne se reprend plus (28 décembre : au bobsleigh, elle disparaissait à l'arrivée).
  function hud(el, o) {
    const haut = seuil(3, o.coef) * 1.05, pc = v => Math.min(100, v / haut * 100).toFixed(1) + "%";
    el.classList.add("bl-hud"); el.innerHTML = '<span class="bl-qui"><b>' + o.titre + "</b><span>" + o.objectif + '</span><small id="ja-rival"></small></span><span class="bl-sc"><output aria-label="Score">0</output><i class="bl-mi">' + PETITE.repeat(4) + '</i></span><i class="bl-ja"><i class="bl-av"></i><i></i>' + [0, 1, 2, 3].map(k => '<b style="left:' + pc(seuil(k, o.coef)) + '"></b>').join("") + "</i>";
    const sc = el.querySelector("output"), M = [...el.querySelectorAll(".bl-mi svg")], [A, J] = el.querySelectorAll(".bl-ja>i"), D = el.querySelector("small"), calme = CALME(); let vu = 0, but = 0, pend = 0, der = 0, vise = 0, haute = 0; const jauge = (x, v) => { x.style.transform = "scaleX(" + Math.min(1, v / haut).toFixed(3) + ")"; }; const F = [0, 0, 0, 0], S = [0, 1, 2, 3].map(k => seuil(k, o.coef));
    // Titre trop long pour la barre (téléphone) : « Niveau 3 » devient « Nv 3 », puis les lettres rétrécissent, jamais sous 10,5 px ; au besoin, deux lignes.
    const ti = el.querySelector(".bl-qui b"), deborde = () => ti.clientWidth && ti.scrollWidth > ti.clientWidth, ajuster = () => { if (!deborde()) return; ti.title = ti.title || ti.textContent; ti.textContent = ti.textContent.replace(/^Niveau /, "Nv "); if (deborde()) ti.style.fontSize = Math.max(10.5, Math.floor(parseFloat(getComputedStyle(ti).fontSize) * ti.clientWidth / ti.scrollWidth * 10) / 10 - .1) + "px"; if (deborde()) { ti.style.whiteSpace = "normal"; ti.style.lineHeight = "1.02"; } }; ajuster(); if (document.fonts) document.fonts.ready.then(ajuster); let lon = 1; // refait quand la police arrive, et quand le score gagne un chiffre : il prend alors de la place au titre
    const rejoue = (e, c) => { e.classList.remove(c); void e.offsetWidth; e.classList.add(c); };
    const peindre = () => { pend = 0; if (!el.contains(sc)) return; const d = but - vu; vu = calme || Math.abs(d) < 12 ? but : vu + d * .3; sc.textContent = fr(vu / 10) === "0" && vu < 5 ? "0" : fr(Math.round(vu / 10) * 10); if (sc.textContent.length > lon) { lon = sc.textContent.length; ajuster(); } if (vu !== but) pend = requestAnimationFrame(peindre); };
    return { dire(t) { if (D.innerHTML !== t) D.innerHTML = t; }, maj(v, e) {
      const cap = 3000 * o.coef; v = Math.max(0, Math.min(cap, Number(v) || 0)); e = Math.max(v, Math.min(cap, Number(e) || 0)); if (v === but && e === vise) return;
      vise = e; jauge(A, e); jauge(J, v); const r = rang(v, o.coef);
      M.forEach((m, k) => { const bas = k ? S[k - 1] : 0, f = k < r ? 1 : Math.min(.9, Math.max(0, Math.floor((e - bas) / (S[k] - bas) * 20) / 20)); if (f !== F[k]) { F[k] = f; m.style.setProperty("--f", f); m.classList.toggle("on", f === 1); } });
      if (r > haute) { haute = r; rejoue(M[r - 1], "bl-pop"); if (!moteur("etoile", r)) note(DO[r - 1], 0, .22, .08); }
      if (v === but) return; const g = v - but, t = performance.now(); but = v; el.classList.toggle("bl-ok", rang(v, o.coef) > 0);
      if (g >= 60 * o.coef && t - der > 250 && !calme) { der = t; rejoue(sc, "bl-pop"); el.querySelectorAll("em").forEach(x => x.remove()); const e = document.createElement("em"); e.textContent = "+" + fr(Math.round(g / 10) * 10); sc.parentNode.append(e); setTimeout(() => e.remove(), 800); }
      if (!pend) pend = requestAnimationFrame(peindre); } };
  }

  // Habillage : la borne autour du jeu. La lueur est une copie minuscule et floue de l'image du jeu, étirée derrière l'écran : le cadre prend ses
  // couleurs sans jamais relire de pixels. Le « tube » (lignes et coins sombres, très légers) se coupe d'un bouton de la salle.
  function cadre(zone, o) {
    const e = document.createElement("div"), calme = CALME(); e.className = "bl-cadre"; e.setAttribute("aria-hidden", "true");
    e.innerHTML = '<i class="bl-flanc"></i><i class="bl-flanc bl-dr"></i><canvas class="bl-lueur" width="18" height="32"></canvas><div class="bl-pied"><img alt="" src="' + LOGO + '"><p>' + (o.gestes || []).slice(0, 3).map(t => "<span>" + t + "</span>").join("") + "</p>" + (o.sym ? '<i class="bl-sym">' + o.sym + "</i>" : "") + "</div>";
    const tube = document.createElement("div"); tube.className = "bl-tube" + (o.tube ? " bl-crt" : ""); tube.setAttribute("aria-hidden", "true"); zone.parentNode.prepend(e); zone.after(tube);
    const lu = e.querySelector(".bl-lueur"), x = lu.getContext("2d"), pied = e.querySelector(".bl-pied"); let der = -1e9, vif = true, cle = "";
    const pas = t => { if (!vif) return; requestAnimationFrame(pas); if (t - der < (calme ? 2000 : 130)) return; der = t; const cv = zone.querySelector("canvas"); if (!cv || !cv.width) return;
      const r = cv.getBoundingClientRect(), k = [r.left, r.top, r.width, r.height].map(Math.round).join(); if (k !== cle) { cle = k; for (const z of [e, tube]) { z.style.setProperty("--x", r.left + "px"); z.style.setProperty("--y", r.top + "px"); z.style.setProperty("--w", r.width + "px"); z.style.setProperty("--h", r.height + "px"); } pied.hidden = innerHeight - r.bottom < 54; const P = pied.querySelector("p"); while (!pied.hidden && P.children.length > 1 && P.offsetHeight > pied.clientHeight - 14) P.lastChild.remove(); /* jamais un autocollant coupé */ e.classList.toggle("bl-large", r.left > 120); e.classList.add("vu"); tube.classList.add("vu"); }
      try { x.drawImage(cv, 0, 0, 18, 32); } catch (err) {} };
    requestAnimationFrame(pas); return () => { vif = false; e.remove(); tube.remove(); };
  }

  // Rideau : quatre bandes aux couleurs du logo claquent en travers de l'écran, le numéro du niveau surgit, puis elles filent de l'autre côté.
  // Le jeu ne démarre qu'à l'ouverture. Moins d'une seconde en tout ; en mouvement réduit, pas de rideau.
  let ouvert = null;
  function rideau(o, suite) {
    if (ouvert) return; if (CALME()) return suite(); const e = document.createElement("div"); e.className = "bl-rideau"; e.setAttribute("aria-hidden", "true");
    e.innerHTML = "<i></i><i></i><i></i><i></i><div><img alt=\"\" src=\"" + LOGO + '"><span><small>' + o.sur + "</small><b>" + o.gros + "</b></span><p>" + o.mot + "</p></div>"; document.body.append(e);
    const monte = moteur("montee", 760); if (!monte) { note(196, 0, .16, .12, "sawtooth"); note(392, .12, .2, .1); } let parti = false; const T = [setTimeout(() => { if (!parti) { parti = true; suite(); } e.classList.add("sort"); if (!monte) note(1174.66, 0, .18, .09); }, 760), setTimeout(() => { ouvert = null; e.remove(); }, 1180)];
    ouvert = () => { T.forEach(clearTimeout); parti = true; ouvert = null; e.remove(); };
  }
  const couper = () => { if (ouvert) ouvert(); };

  const etoiles = r => '<div class="bl-et' + (r > 3 ? " bl-pla" : "") + '" role="img" aria-label="' + (r ? r + (r > 1 ? " étoiles" : " étoile") + " sur quatre, " + NOMS[r].toLowerCase() : "Aucune étoile sur quatre") + '">' + [0, 1, 2, 3].map(k => '<span class="' + (k < r ? "gagne" : "") + '" style="--r:' + [-9, -3, 3, 9][k] + 'deg"><i>' + ETOILE + "</i><i>" + ETOILE + "</i></span>").join("") + "</div>";
  // Allume les étoiles gagnées, une à une : dépassement, onde et éclats, arpège montant, petit arrêt sur la dernière. Rend de quoi tout finir d'un coup.
  function allumer(z, r, des, presque) {
    const S = [...z.querySelectorAll(".bl-et>span")], T = [], n = Math.min(4, r), fin = () => { T.forEach(clearTimeout); S.forEach((s, k) => k < n && s.classList.add("on")); if (presque && S[n]) S[n].classList.add("bl-si"); };
    if (CALME()) { fin(); return fin; }
    for (let k = 0; k < n; k++) T.push(setTimeout(() => { S[k].classList.add("on", "vif"); S[k].insertAdjacentHTML("beforeend", '<u></u>' + Array.from({ length: 10 }, (_, i) => '<s style="--a:' + (i * 36 + k * 11) + "deg;--c:" + ["#ECD567", "#EC7739", "#E5B4D9", "#B9A6F0"][i % 4] + '"></s>').join("")); note(DO[k], 0, .35, .16); vib(k === 3 ? "fin" : "tic"); if (k === 3) { const c = z.querySelector(".bl"); if (c) c.classList.add("bl-choc"); } }, des + k * 210));
    T.push(setTimeout(fin, des + n * 210 + 60)); return fin;
  }

  // Écran de fin de niveau. o : { n, coef, ok, pts, record, stats: [[nom, valeur]], detail, objectif (rappelé si le niveau est manqué), lignes: [html], suite: { titre, texte, cartes }, bouton, second, onSuite, onSecond }
  function montrer(z, o) {
    const r = o.ok ? Math.max(1, rang(o.pts, o.coef)) : 0, vise = r > 3 ? null : r, but = r > 3 ? 0 : seuil(vise, o.coef), manque = but - o.pts, presque = r < 4 && manque > 0 && manque <= but * .05, calme = CALME(), d = o.record ? o.pts - o.record : 0;
    const mot = !o.ok ? (presque ? "Si près !" : "Manqué") : r > 3 ? "Parfait !" : d > 0 ? "Record !" : ["", "Réussi !", "Bien joué !", "Superbe !"][r], bas = r ? seuil(r - 1, o.coef) : 0, part = r > 3 ? 1 : Math.max(0, Math.min(1, (o.pts - bas) / (but - bas)));
    z.innerHTML = '<div class="bl ' + (o.ok ? "bl-gagne" : "bl-perdu") + '"><div class="bl-tete"><span class="bl-logo"><img alt="" src="' + LOGO + '"></span><p>Niveau ' + (o.n + 1) + "</p><h2>" + mot + "</h2>" + '<span class="bl-delta">' + (d > 0 ? "+" + fr(d) + " sur votre record" : d < 0 ? "À " + fr(-d) + " de votre record" : o.record ? "Record égalé" : "Première marque ici") + "</span></div>" + etoiles(r) +
      '<p class="gr bl-pts" aria-label="' + (o.ok ? "+" : "") + fr(o.pts) + ' points">' + (o.ok ? "+" : "") + "<span>" + fr(calme ? o.pts : 0) + "</span></p>" +
      '<div class="bl-vers"><i><i style="--p:' + part.toFixed(3) + '"></i></i><p class="jf-md">' + (r ? "<b>" + NOMS[r] + "</b>" : "") + "<span>" + (r > 3 ? "Niveau parfait" : (presque ? "Si près : encore " : "Encore ") + fr(manque) + (r === 0 ? (o.objectif ? " pour la première étoile" : " pour réussir") : " pour " + ["", "l'argent", "l'or", "le platine"][r])) + "</span></p></div>" +
      (o.stats && o.stats.length ? '<dl class="bl-st">' + o.stats.slice(0, 3).map((s, k) => '<div style="--q:' + k + '"><dd>' + fr(s[1]) + "</dd><dt>" + s[0] + "</dt></div>").join("") + "</dl>" : "") + (o.detail && !(o.stats && o.stats.length > 1) ? '<p class="rg">' + o.detail + "</p>" : "") + (!o.ok && o.objectif ? '<p class="suite bl-obj"><b>Objectif manqué</b> ' + o.objectif + "</p>" : "") + (o.lignes || []).filter(Boolean).map(t => '<p class="suite">' + t + "</p>").join("") +
      (o.suite ? '<div class="bl-apres"><p><small>Ensuite</small><b>' + o.suite.titre + "</b>" + (o.suite.texte ? "<span>" + o.suite.texte + "</span>" : "") + "</p>" + (o.suite.cartes ? PharmacoRegles.html(o.suite.cartes) : "") + "</div>" : "") + '<div class="jgo bl-go"><button type="button" id="ja-cont">' + o.bouton + "</button>" + (o.second ? '<button type="button" class="ha" id="ja-arret">' + o.second + "</button>" : "") + "</div></div>";
    if (o.suite && o.suite.cartes) PharmacoRegles.animer(z, o.suite.cartes, calme); z.scrollTop = 0;
    const p = z.querySelector(".bl-pts span"), b = z.querySelector("#ja-cont"), c = z.querySelector(".bl"), t0 = performance.now(); let fini = calme, palier = 0;
    const allume = allumer(z, r, 620, presque), finir = () => { if (fini) return; fini = true; allume(); p.textContent = fr(o.pts); c.classList.add("bl-fini"); }; if (calme) c.classList.add("bl-fini");
    const compter = t => { if (fini || !p.isConnected) return; const k = Math.max(0, Math.min(1, (t - t0 - 230) / 620)), v = o.pts * (1 - Math.pow(1 - k, 3)); p.textContent = fr(Math.round(v / 10) * 10); const q = Math.floor(k * 6); if (q > palier && o.pts) { palier = q; note(293.66 * Math.pow(2, [0, 2, 5, 7, 9, 12, 14][q] / 12), 0, .05, .05, "square"); } if (k < 1) requestAnimationFrame(compter); };
    requestAnimationFrame(compter); if (!calme) { note(o.ok ? 392 : 220, 0, .14, .12, "sawtooth"); if (!o.ok) note(165, .16, .4, .12, "sawtooth"); setTimeout(() => { if (c.isConnected) finir(); }, 700 + r * 210 + 120); }
    // Un appui n'importe où finit le comptage ; le premier tiers de seconde est ignoré, un joueur qui tape encore ne doit rien sauter.
    c.addEventListener("click", e => { if (!fini && performance.now() - t0 > 330) { finir(); if (e.target.closest(".jgo") && performance.now() - t0 < 900) { e.stopPropagation(); e.preventDefault(); } } }, true);
    const garde = f => () => { if (performance.now() - t0 > 450) f(); }; b.onclick = garde(o.onSuite); if (o.second) z.querySelector("#ja-arret").onclick = garde(o.onSecond); b.focus({ preventScroll: true });
  }
  // Sons pour les jeux : note d'une série (0, 1, 2… monte d'une gamme et plafonne), battement des dernières secondes. Muets si le joueur a coupé le son.
  const GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], serie = k => moteur("serie", k) || note(392 * Math.pow(2, GAMME[Math.max(0, Math.min(10, k | 0))] / 12), 0, .16, .1), coeur = () => { if (moteur("coeur")) return; note(62, 0, .14, .3, "sine"); note(55, .17, .16, .24, "sine"); };
  return { NOMS, seuil, note, jingle, serie, coeur, rang, hud, cadre, rideau, couper, etoiles, allumer, montrer, son: f => { audio = f; } };
})();
