/* Salle d'arcade des Pharmacogames (demandes du pharmacien, 23 décembre) : l'après-fêtes, à partir du 6 janvier 2027. Chargé par
   jeux-carrousel.js, qui décide de l'ouverture à l'heure du serveur et fournit les scores (lire, deposer). Un anneau de quarante-sept
   bornes et de la borne souvenir du concours (souvenir.js, hors de tous les comptes), le vortex et la musique de la centrifugeuse (vote-carrousel.js), des parties par niveaux de plus en plus durs
   (niveaux.js, réglages posés dans jeux.js le temps d'un niveau puis rendus), un Pharmadoku tiré au sort (generateur.js, themes.js,
   ouvrier.js) et un palmarès de vingt scores par borne, dont cinq à l'écran. Rien ici n'écrit dans le concours. */
window.PharmacoSalle = function (hote, scores) {
const racine = document.createElement("section"), ecrans = document.createElement("div"); racine.className = "ja ja-salle"; racine.id = "ja-salle"; racine.setAttribute("aria-label", "Salle d'arcade des Pharmacogames"); ecrans.className = "ja";
racine.innerHTML = '<div class="salle"><div id="ja-scene"></div><div class="enc"><button class="fl" type="button" id="ja-prec" aria-label="Jeu précédent">‹</button><div aria-live="polite"><p class="nom" id="ja-nom"></p><p class="ph" id="ja-ph"></p><div class="hx"><p class="sco" id="ja-sco"></p><button type="button" id="ja-son"></button></div></div><button class="fl" type="button" id="ja-suiv" aria-label="Jeu suivant">›</button><div class="jgo"><button type="button" id="ja-jouer">Jouer</button><button type="button" class="ha" id="ja-hasard">Au hasard</button></div></div><div class="gcs"><button type="button" class="gc" id="ja-gc"></button><button type="button" class="gc" id="ja-cp">Coupes et championnat</button><button type="button" class="gc" id="ja-st">Mes statistiques</button><button type="button" class="gc" id="ja-rg">Règles</button><button type="button" class="gc" id="ja-tube"></button></div><p class="regle" id="ja-regle"></p></div>';
ecrans.innerHTML = '<div id="ja-hs" role="dialog" aria-modal="true" aria-label="Score et tableau"></div><div id="ja-pd" role="dialog" aria-modal="true" aria-label="Pharmadoku d\'arcade"></div><style>.ja .pdb .ja-mix{margin:0;order:2}.ja .pdb time{order:3}.ja .ja-mix[hidden]{display:none}#ja-jeu .ja-mix,.ja .pdb .ja-mix{flex:none;width:44px;height:44px;margin:0 -8px 0 -10px;padding:0;border:2px solid #E5B4D9;border-radius:50%;background:#3A1590;color:#FFFBF2}#ja-jeu .eg-jbar .ja-mix::before{content:none!important}.ja-mix svg{display:block;width:24px;height:24px;margin:auto}</style><div id="ja-jeu"><div class="eg-jbar"><button type="button" id="ja-quit">Quitter</button><button type="button" id="ja-mix" class="ja-mix"></button><span id="ja-info"></span></div><div class="eg-ill" id="ja-zone"></div></div>';
hote.insertAdjacentElement("afterend", racine); document.body.append(ecrans);
// La zone de jeu ne porte la classe « jeu » que pendant une partie : le générique de l'enquête et d'autres fichiers la guettent.
const $ = s => racine.querySelector(s) || ecrans.querySelector(s), calme = matchMedia("(prefers-reduced-motion:reduce)").matches, JEUX = window.PharmacoArcadeJeux, page = hote.parentElement;
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), fr = n => Number(n).toLocaleString("fr-FR"), h = x => String(x).replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";");
const absent = () => page.hidden || page.classList.contains("arc-pal") || !racine.isConnected; // arc-pal : l'onglet Palmarès (module.js) masque la salle
const TEINTES = ["#EC7739", "#ECD567", "#E5B4D9", "#7FC8E8", "#B9A6F0"];
// Spirale et traînées : dessins repris tels quels de vote-carrousel.js.
const SPIRALE = '<svg viewBox="-100 -100 200 200" aria-hidden="true">' + Array.from({ length: 6 }, (_, b) => { const pt = (t, k) => { const r = 9 + 88 * t, a = b * Math.PI / 3 + 3.5 * Math.pow(t, .7) + k * (1 - t * .5); return (r * Math.cos(a)).toFixed(1) + " " + (r * Math.sin(a)).toFixed(1); }, T = Array.from({ length: 17 }, (_, i) => i / 16); return '<path d="M' + T.map(t => pt(t, 0)).join("L") + "L" + T.reverse().map(t => pt(t, .3 * Math.sin(Math.PI * t) + .03)).join("L") + 'Z" fill="' + ["#FFE27A", "#A488FF", "#F2A9DF"][b % 3] + '" fill-opacity=".9"/>'; }).join("") + "</svg>";
const COMETE = '<svg viewBox="-100 -100 200 200" aria-hidden="true" fill="none">' + [["#FFE27A", 0], ["#F2A9DF", Math.PI]].map(([k, a0]) => Array.from({ length: 12 }, (_, i) => { const a = a0 + i * .19, b = a + .192, pt = z => (92 * Math.cos(z)).toFixed(1) + " " + (92 * Math.sin(z)).toFixed(1); return '<path d="M' + pt(a) + "A92 92 0 0 1 " + pt(b) + '" stroke="' + k + '" stroke-width="' + (8 - i * .55).toFixed(1) + '" stroke-opacity="' + (.95 * Math.pow(1 - i / 12, 1.3)).toFixed(2) + '"/>'; }).join("")).join("") + "</svg>";
// La borne souvenir ferme l'anneau ; elle n'est pas dans JEUX, donc ni au grand chelem, ni aux coupes, ni aux statistiques.
const SOUVENIR = { n: "noel2026", t: "Pharmacogames de Noël 2026", p: "Les jeux du concours, et dix niveaux chacun.", d: '<path d="M12 1.5l5 6.500h-2.600l4 5h-2.900l4.500 5.500H4l4.500-5.500H5.600l4-5H7z" fill="#3FA37A"/><path d="M10.300 18.500h3.400V22h-3.400z" fill="#EC7739"/><circle cx="10.500" cy="11" r="1" fill="#ECD567"/><circle cx="13.600" cy="15.200" r="1" fill="#ECD567"/>' };
// Interrupteur : false retire la borne de l'anneau (ni affiche, ni souvenir.js). Allumée pour l'ouverture du 6 janvier (accord du pharmacien, 29 et
// 30 décembre) ; le banc l'éteint par window.PharmacoBorneNoel = false. Ses fichiers sont encore écartés du déploiement par .vercelignore.
const BORNE_NOEL = true;
// Libération par lots : l'anneau montre les bornes libérées, puis celles du prochain lot, sous scellés (ni titre ni image : la surprise reste entière).
const JOUR = window.PharmacoArcadeJour, PROCHAIN = JOUR ? window.PharmacoArcadeLots.find(x => x[0] > JOUR) : null, enClair = d => Number(d.slice(8)) + " " + ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"][d.slice(5, 7) - 1];
const SCELLES = PROCHAIN ? PROCHAIN[1].map((_, i) => ({ n: "scelle" + i, t: "Sous scellés", p: "Libération du lot le " + enClair(PROCHAIN[0]) + ", à 0 h.", clos: PROCHAIN[0] })) : [];
const L = JEUX.concat(SCELLES, BORNE_NOEL && window.PharmacoBorneNoel !== false ? SOUVENIR : []), bornes = JEUX.length;
const N = L.length, PAS = 360 / N, mod = (a, n) => ((a % n) + n) % n;

// Palmarès : vingt lignes par borne au plus, les cinq premières sur l'écran de la borne, [initiales, score, niveau], en points d'arcade (même échelle pour tous, niveaux.js).
const NB = 5, PAL = 20, ARC = PharmacoArcade, table = n => (scores.table(n) || []).slice(0, PAL);

const sym = g => '<svg class="sy" viewBox="0 0 24 24" aria-hidden="true">' + (g.d || '<path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="4.500" y="11" width="15" height="10" rx="2.500" fill="#FFFBF2"/>') + "</svg>";
const lignes = g => g.clos ? "<b>En quarantaine</b><em>Libération le " + enClair(g.clos) + "</em>" : g === SOUVENIR ? "<b>Noël 2026</b><em>Les jeux d'origine, hors classement</em>" : "<b>Meilleurs scores</b>" + Array.from({ length: NB }, (_, k) => { const x = table(g.n)[k]; return "<span><i>" + (k + 1) + "</i><i>" + (x ? h(x[0]) : "···") + "</i><i>" + (x ? fr(x[1]) : "") + "</i></span>"; }).join("");
// Brevets d'une borne et grand chelem (idées retenues par le pharmacien, 23 décembre) : d'après le meilleur niveau atteint par le joueur.
const BREVETS = [[8, "d'or", "or"], [5, "d'argent", "ar"], [3, "de bronze", "br"]], brevet = n => BREVETS.find(b => n >= b[0]) || null, SUR = 10;
const atteint = n => scores.niveau(n), chelem = () => JEUX.reduce((t, g) => t + Math.min(SUR, atteint(g.n)), 0), nbBrevets = () => JEUX.filter(g => brevet(atteint(g.n))).length;
const medaille = b => '<svg class="md ' + (b ? b[2] : "sans") + '" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 1h4l1 7H9zM17 1h-4l-1 7h3z" fill="#EC7739"/><circle cx="12" cy="15" r="7.500"/><path d="M12 10.700l1.300 2.700 3 .4-2.200 2 .6 2.900-2.700-1.500-2.700 1.500.6-2.900-2.200-2 3-.4z" fill="#FFFBF2" stroke="none"/></svg>';
// Médaille de chaque niveau réussi (conseils du pharmacien, 24 décembre) : part d'un score parfait de 2 500 points x le coefficient du niveau.
const MD = [[.98, "Platine", "pl", "mpl"], [.8, "Or", "or", "mor"], [.6, "Argent", "ar", "mar"], [0, "Bronze", "br", "mbr"]], seuil = (m, n) => Math.ceil(m[0] * 250 * ARC.coef(n)) * 10, gagnee = (pts, n) => MD.find(m => pts >= seuil(m, n));
const disque = m => '<svg class="md ' + m[2] + '" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.500"/><circle cx="12" cy="12" r="7.500" fill="none" stroke-width="1.200" opacity=".6"/><path d="M12 6.800l1.600 3.300 3.600.5-2.600 2.500.6 3.600-3.200-1.700-3.200 1.700.6-3.600-2.600-2.500 3.600-.5z" fill="#FFFBF2" stroke="none"/></svg>';
const ecran = g => (g.clos ? "" : '<img alt="" draggable="false" loading="lazy" src="arcade/ecrans/' + g.n + '.webp">') + '<div class="hs">' + lignes(g) + "</div>";
const piece = g => '<div class="co cg"><i>' + sym(g) + '</i></div><div class="co cd"><i>' + sym(g) + '</i></div><div class="do"></div><div class="to"></div><div class="ec"><div>' + ecran(g) + '</div></div><div class="fr"><b>' + g.t + '</b></div><div class="pu"><i class="ma"></i><i class="p1"></i><i class="p2"></i><i class="p3"></i></div><div class="ba"><div class="mo">' + sym(g) + '</div><div class="fe"></div><i class="bv"></i></div><div class="om"></div>';

$("#ja-scene").innerHTML = '<div class="sc sA" tabindex="0" role="group" aria-roledescription="carrousel" aria-label="Jeux : flèches pour tourner, Entrée pour jouer"><div class="fd"><i class="mu"></i><i class="pf"></i><i class="cl"></i></div><div class="sol"><i class="re"></i></div><div class="neon">La salle d\'arcade</div><div class="m"><i class="sp">' + SPIRALE + '</i><i class="cm">' + COMETE + '</i></div><div class="lu"><i></i></div></div>';
const s = $(".sc"), m = $(".m"), sp = $(".sp"), cm = $(".cm");
m.style.transformStyle = "flat";
const pieces = L.map((g, i) => { const e = document.createElement("div"); e.className = "it bo" + (g.clos ? " clos" : ""); e.style.setProperty("--k", TEINTES[i % 5]); e.innerHTML = piece(g); e.dataset.i = i; m.append(e); const c = e.children; e._ = { cg: c[0], cd: c[1], do: c[2], to: c[3], av: [c[4], c[5], c[6], c[7]], om: c[8], hs: e.querySelector(".hs"), vus: {} }; return e; });

// Décor en profondeur (arcade/decor, dessiné par outils/propositions/jeux-carrousel/decor.js) : mur flou au loin et son reflet, colonnes à
// mi-distance, lueurs tout près. Chaque plan défile à sa vitesse [élément, tours d'image par tour d'anneau, hauteur, largeur/hauteur de l'image].
const FOND = [[$(".mu"), 2, .72, 1024 / 416], [$(".re"), 2, .72, 1024 / 416], [$(".cl"), 3, .8, 2.4], [$(".lu i"), 7, 1, 2.4]], fd = $(".fd"), sol = $(".sol");
let fond = 0, vuFond = null;
function derouler(e0, a0) {
  const x = pos - a0 / PAS; if (vuFond !== null) fond += borne(mod(x - vuFond + N / 2, N) - N / 2, -.1, .1); vuFond = x; // plafonné : le décor ne clignote pas dans le vortex
  FOND.forEach(f => { f[0].style.transform = "translate3d(" + (-mod(fond * f[1] / N, 1) * f[4]).toFixed(1) + "px,0,0)" + (f[0].className === "re" ? " scaleY(-1)" : ""); });
  fd.style.transform = "translate3d(0," + (-e0 * 14).toFixed(2) + "%,0)"; sol.style.transform = "scaleY(" + (1 + e0 * .42).toFixed(3) + ")";
}
let vient = false; const libre = g => Boolean(g.clos && scores.jour && scores.jour() >= g.clos), motJouer = g => (libre(g) ? "Lever les scellés" : g.clos ? "Le " + enClair(g.clos) : "Jouer"); // libre : minuit est passé page ouverte
let suivi = null; // module.js : prévenu de la borne de face
let w = 1, r = 1, P = 1, Y = 0, recul = 0, pos = lire("pm-arcade-pos", Math.min(4, JEUX.length - 1)), but = pos, raf = 0, vu = -1, dernier = 0, prise = null, tb = null;
function taille() {
  const l = s.clientWidth, h = s.clientHeight; if (!l) return; w = Math.min(l * .47, (h - 92) / 2.02, 210); r = w * (l < 600 ? 1.2 : 1.36) / 2 / Math.tan(Math.PI / N); P = w * 7;
  FOND.forEach(f => { f[4] = Math.round(h * f[2] * f[3]); f[0].style.width = l + f[4] + "px"; f[0].style.backgroundSize = f[4] + "px 100%"; });
  m.style.fontSize = w / 10 + "px"; const o = h * .42; m.style.top = o + "px"; Y = h - w * 1.9 - 26 - o;
  recul = Math.max(w * 2, 2 * r * P / (l * 1.02) - P - r, (1.23 * r + 1.5 * w) * P / (h * .76) - P - r); // en plein vortex, on recule jusqu'à voir tout l'anneau
}
const montre = (e, k, el, oui) => { if (e._.vus[k] !== oui) { e._.vus[k] = oui; el.style.display = oui ? "" : "none"; } };
function dessiner() {
  const e0 = tb ? tb.e : 0, a0 = tb ? tb.a : 0, H = w * 1.9, incl = e0 * 38; derouler(e0, a0);
  const base = "perspective(" + P.toFixed(0) + "px) translate3d(0," + (Y + H / 2 - e0 * w * .55).toFixed(1) + "px," + (-r - e0 * recul).toFixed(1) + "px) rotateX(" + (-incl).toFixed(2) + "deg)";
  pieces.forEach((e, i) => {
    let d = mod(i - pos + N / 2, N) - N / 2, a = d * PAS + a0; a = mod(a + 180, 360) - 180;
    const q = Math.abs(a) / PAS, vis = tb ? true : q < 4.6; montre(e, "e", e, vis); if (!vis) return;
    const z = Math.cos(a * Math.PI / 180), p = tb ? 0 : Math.max(0, 1 - q), face = z > -.05;
    e.style.zIndex = Math.round(60 + z * 50);
    e.style.transform = base + " rotateY(" + a.toFixed(2) + "deg) translate3d(0," + (-H / 2).toFixed(1) + "px," + (r + p * w * .22).toFixed(1) + "px)";
    // Seuls les plans tournés vers le joueur sont dessinés : moins de calques pour le téléphone.
    montre(e, "cg", e._.cg, a > .4 && a < 172); montre(e, "cd", e._.cd, a < -.4 && a > -172); montre(e, "do", e._.do, z < .3); montre(e, "to", e._.to, e0 > .02); e._.av.forEach((x, k) => montre(e, "a" + k, x, face));
    const o = tb && e0 > .1 ? 0 : Math.min(.72, q * .3); montre(e, "om", e._.om, o > .01 && face); if (face) e._.om.style.opacity = o.toFixed(2);
  });
  const disque = (el, k, op, ang, sens) => { if (op < .01 && !el._v) return; el._v = op >= .01; el.style.opacity = op.toFixed(2); el.style.transform = base + " translateY(" + (H * k).toFixed(1) + "px) rotateX(90deg) rotateZ(" + ang.toFixed(1) + "deg) scale(" + (sens * r * 1.12 / 100).toFixed(3) + "," + (r * 1.12 / 100).toFixed(3) + ")"; };
  const sens = tb && tb.a0 > 0 ? -1 : 1; disque(sp, .5, Math.min(1, e0 * 1.9), -a0 * .8, sens); disque(cm, .42, Math.min(1, e0 * 1.6), -a0 * 1.35, sens);
}
function encadre() {
  const i = mod(Math.round(but), N), g = L[i], cache = Boolean(tb && tb.secret); $("#ja-nom").classList.toggle("att", cache); $("#ja-ph").style.visibility = $("#ja-sco").style.visibility = cache ? "hidden" : ""; if (cache) { vu = -1; return; }
  if (i === vu) return; vu = i; if (suivi) suivi(g.n, g === SOUVENIR);
  const j = $("#ja-jouer"); if (!vient) { j.disabled = Boolean(g.clos) && !libre(g); j.textContent = motJouer(g); } $("#ja-rg").hidden = Boolean(g.clos); $("#ja-nom").textContent = g.t; $("#ja-ph").textContent = g.p; if (g.clos) { $("#ja-sco").textContent = "Borne en quarantaine : patience"; return; } if (g === SOUVENIR) { $("#ja-sco").textContent = "Hors classement, pour le plaisir"; return; } const [x] = table(g.n); $("#ja-sco").textContent = x ? "Record à battre : " + fr(x[1]) + ", par " + x[0] : "Aucun record : la place est libre";
}
const poser = () => { pos = but = mod(but, N); garder("pm-arcade-pos", pos); };
function image(t) {
  raf = 0;
  if (tb) {
    // Mêmes courbes que vote-carrousel.js, calculées sur l'horloge : une image perdue ne ralentit rien.
    if (tb.pret) { tb.pret = false; tb.t = t; }
    const p = borne((t - tb.t) / tb.d, 0, 1); tb.a = tb.a0 * Math.pow(1 - p, 2.35); tb.e = tb.e0 * Math.pow(1 - borne(p / .8, 0, 1), 1.35) * (tb.m ? Math.sin(Math.PI / 2 * borne(p / .14, 0, 1)) : 1);
    if (p > .8 && tb.secret) { tb.secret = false; encadre(); }
    if (p === 1) { tb = null; poser(); encadre(); }
    dessiner(); if (tb) raf = requestAnimationFrame(image); return;
  }
  const dt = Math.min(.05, (t - dernier) / 1000 || .016); dernier = t;
  if (!prise) { pos += (but - pos) * (1 - Math.exp(-dt * 6.5)); if (Math.abs(but - pos) < .002) pos = but; }
  dessiner(); if (!prise) { if (pos !== but) raf = requestAnimationFrame(image); else poser(); }
}
const animer = () => { if (!raf) { dernier = performance.now(); raf = requestAnimationFrame(image); } };
function aller(p) { if (tb) return hater(); but = p; if (calme) { poser(); dessiner(); } else animer(); encadre(); }
function vortex(tours, duree, creux, secret) {
  if (calme) { poser(); dessiner(); encadre(); return; }
  pos = but; tb = { d: duree, a0: -360 * tours, e0: creux, a: -360 * tours, e: creux, secret, pret: true }; dessiner(); encadre(); animer();
}
const FORT = 11; // jeux par seconde, même seuil que la centrifugeuse
function emballer(sens) {
  const de = pos; but = Math.round(pos) + sens * (N * 3 + 1 + Math.floor(Math.random() * (N - 1)));
  const a = (but - de) * PAS; vortex(4, 2700, .8, true); if (tb) { tb.a0 = tb.a = a; tb.e = 0; tb.m = true; dessiner(); }
}
function hater() { if (!tb || tb.court) return; Object.assign(tb, { t: performance.now(), pret: false, d: 600, a0: tb.a % 360, e0: tb.e, m: false, court: true }); }

s.addEventListener("pointerdown", e => { if (e.button) return; if (tb) return hater(); prise = { id: e.pointerId, x: e.clientX, pos, h: [[e.timeStamp, e.clientX]], bouge: false, i: e.target.closest(".it")?.dataset.i }; });
s.addEventListener("keydown", e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); aller(Math.round(but) + k); } else if (e.key === "Enter") { e.preventDefault(); jouer(); } });
addEventListener("pointermove", e => {
  if (!prise || e.pointerId !== prise.id) return; const d = e.clientX - prise.x;
  if (!prise.bouge) { if (Math.abs(d) < 7) return; prise.bouge = true; try { s.setPointerCapture(e.pointerId); } catch (x) {} s.classList.add("prise"); }
  pos = but = prise.pos - d / (w * .85); prise.h.push([e.timeStamp, e.clientX]); while (prise.h.length > 2 && e.timeStamp - prise.h[0][0] > 120) prise.h.shift(); encadre(); animer();
});
function lacher(e) {
  if (!prise || e.pointerId !== prise.id) return; const p = prise; prise = null; s.classList.remove("prise");
  if (!p.bouge) { if (e.type === "pointerup" && p.i !== undefined) { const d = mod(+p.i - Math.round(pos) + N / 2, N) - N / 2; if (!Math.round(d)) jouer(); else aller(Math.round(pos) + Math.round(d)); } return; }
  const a = p.h[0], z = p.h[p.h.length - 1], v = (a[1] - z[1]) / (w * .85) / Math.max(40, z[0] - a[0]) * 1000;
  if (!calme && e.type === "pointerup" && Math.abs(v) > FORT) return emballer(Math.sign(v));
  aller(Math.round(pos + borne(v * .32, -9, 9)));
}
addEventListener("pointerup", lacher); addEventListener("pointercancel", lacher);
$("#ja-prec").onclick = () => aller(Math.round(but) - 1); $("#ja-suiv").onclick = () => aller(Math.round(but) + 1);
$("#ja-hasard").onclick = () => { if (tb) return hater(); const i = mod(Math.round(but), N); let j; do j = Math.floor(Math.random() * N); while (j === i || L[j].clos); but = j; vortex(2, 2300, .8, true); };
$("#ja-jouer").onclick = () => jouer();
const plein = () => /eg-plein/.test(document.documentElement.className);
const ro = new ResizeObserver(() => { if (!plein() && s.clientWidth) { taille(); dessiner(); } }); ro.observe(s);
// Vortex d'ouverture : à chaque arrivée sur la page, quand la salle est vraiment devant le joueur.
const io = new IntersectionObserver(x => { if (x.some(y => y.isIntersecting) && !absent()) { io.disconnect(); if (!prise && !partie && pos === but) vortex(5, 2900, 1, false); } }, { threshold: .6 });
const relire = () => scores.lire().then(rafraichir, () => {}), rafraichir = () => { pieces.forEach((e, i) => { e._.hs.innerHTML = lignes(L[i]); const b = brevet(atteint(L[i].n)); e.querySelector(".bv").innerHTML = b ? medaille(b) : ""; }); $("#ja-gc").innerHTML = medaille(BREVETS[0]) + "<span><b>Grand chelem</b> " + chelem() + " sur " + SUR * bornes + ", " + nbBrevets() + (nbBrevets() > 1 ? " brevets" : " brevet") + "</span>"; vu = -1; encadre(); regle(); };
const regle = () => { $("#ja-regle").textContent = "Le concours est clos, les bornes restent allumées. Les niveaux durcissent tant que vous tenez. " + (!scores.commun() ? "Le tableau commun n'est pas joignable : scores gardés sur cet appareil." : scores.joueur() ? "Un bon score, trois initiales, et vous entrez au tableau de toute l'équipe." : "Tout le monde peut jouer ; connectez-vous avec votre fiche pour entrer au tableau de l'équipe."); };
let etait = true; new MutationObserver(() => { const a = absent(); if (a === etait) return; etait = a; if (a) { quitter(); musique(); sonner("relacher"); } else { relire(); io.disconnect(); io.observe(s); musique(); } }).observe(page, { attributes: true, attributeFilter: ["hidden", "class"] });
// Mode démonstration : l'écran de la borne de face alterne entre le jeu et son tableau.
let tour = 0, reste0 = 0, face0 = -1; const oterDemo = () => racine.querySelectorAll(".dm").forEach(e => e.remove());
// Au troisième temps, une fausse partie : les scènes animées des règles jouent dans l'écran, « Appuyez sur Jouer » clignote. Le jeu n'est chargé qu'après dix secondes devant la même borne.
async function demo(i) {
  const g = L[i], C = navigator.connection; if (calme || !g.a || (C && C.saveData)) return; try { await Promise.all([script("PharmacoSocle", "arcade/socle.js"), script("PharmacoRegles", "arcade/regles.js")]); if (!PharmacoArcadeNiveaux[g.n]) await new Promise((ok, ko) => { const e = document.createElement("script"); e.src = "arcade/jeux/" + g.n + ".js"; e.onload = ok; e.onerror = ko; document.head.append(e); }); } catch (e) { return; }
  const A = PharmacoArcadeNiveaux[g.n]; if (!A || !A.regles || partie || tb || prise || absent() || mod(Math.round(pos), N) !== i || pos !== but) return; const T = A.regles(0), c = T[Math.floor(Math.random() * T.length)], e = document.createElement("div"); e.className = "dm"; e.innerHTML = '<div class="jr"><canvas></canvas></div><b>Appuyez sur Jouer</b>'; oterDemo(); pieces[i].querySelector(".ec>div").append(e); PharmacoRegles.animer(e, [c], false);
}
setInterval(() => { if (document.hidden || absent() || tb || prise || partie) return oterDemo(); const f = mod(Math.round(pos), N); reste0 = f === face0 ? reste0 + 1 : 0; face0 = f; tour = reste0 % 3; oterDemo(); pieces.forEach((e, i) => e._.hs && e._.hs.classList.toggle("vu", i === f && tour === 1)); if (tour === 2) demo(f); }, 3500);

// Musique : même fichier, même volume, même façon d'éveiller le son que la centrifugeuse. Elle se tait pendant une partie.
const mus = { pos: 0 }; let veut = lire("pm-arcade-son", 1) === 1;
const eveille = () => Boolean(mus.ctx && mus.ctx.state === "running");
const HP = on => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/>' + (on ? '<path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>') + "</svg>";
const bouton = () => { const on = veut && eveille(), b = $("#ja-son"); b.innerHTML = HP(on); b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-label", on ? "Couper la musique" : "Jouer la musique"); };
function eveiller() {
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const neuf = !mus.ctx;
    if (neuf) { mus.ctx = new A(); mus.gain = mus.ctx.createGain(); mus.gain.gain.value = .3; mus.gain.connect(mus.ctx.destination); mus.ctx.onstatechange = () => { bouton(); musique(); }; }
    if (window.PharmacoArcadeSon) PharmacoArcadeSon.brancher(() => (veut ? mus.ctx : null));
    if (neuf || !eveille()) { mus.ctx.resume()?.catch?.(() => {}); const x = mus.ctx.createBufferSource(); x.buffer = mus.ctx.createBuffer(1, 1, 22050); x.connect(mus.ctx.destination); x.start(0); }
  } catch (e) {}
}
function musique() {
  const oui = veut && mus.ctx && !document.hidden && !absent() && !plein() && !window.PharmacoNoelSon && !["bt-plein-on", "pl-cer-on"].some(c => document.documentElement.classList.contains(c)) && !document.querySelector("#egTime,.eg-ill.jeu") && ![...document.querySelectorAll("audio,video")].some(x => !x.paused && !x.muted);
  if (oui && !mus.charge) mus.charge = fetch("audio/vote-centrifugeuse.mp3").then(x => { if (!x.ok) throw 0; return x.arrayBuffer(); }).then(a => new Promise((ok, ko) => mus.ctx.decodeAudioData(a, ok, ko))).then(b => { mus.buf = b; musique(); }).catch(() => { mus.charge = null; });
  if (oui && mus.buf && !mus.src && eveille()) { const x = mus.ctx.createBufferSource(); x.buffer = mus.buf; x.loop = true; x.connect(mus.gain); x.start(0, mus.pos); mus.t0 = mus.ctx.currentTime - mus.pos; mus.src = x; }
  if (!oui && mus.src) { mus.pos = (mus.ctx.currentTime - mus.t0) % mus.buf.duration; mus.src.stop(); mus.src.disconnect(); mus.src = null; }
}
$("#ja-son").onclick = () => { veut = !(veut && eveille()); garder("pm-arcade-son", veut ? 1 : 2); if (veut) eveiller(); bouton(); musique(); };
["pointerup", "touchend", "click", "keydown"].forEach(y => document.addEventListener(y, e => { if (!veut || absent() && !e.target.closest?.('a[href$="#arcade"]') || e.target.closest?.("#ja-son")) return; eveiller(); musique(); }, { capture: true, passive: true }));
document.addEventListener("visibilitychange", musique); setInterval(() => { if (mus.ctx) musique(); }, 700); bouton();

// Moteur sonore des parties (son.js, facultatif : sans lui, ou sans ambiance pour la borne, rien ne change). Le bouton de la barre du jeu passe par quatre états ;
// « muet » est le même réglage que le bouton de la salle.
const MIX = [{ musique: true, bruits: true }, { musique: false, bruits: true }, { musique: true, bruits: false }], DIT_MIX = ["musique et bruitages", "bruitages seuls", "musique seule", "muet"]; let mix = borne(lire("pm-arcade-mix", 0) | 0, 0, 2);
const sonner = (f, ...a) => { try { return window.PharmacoArcadeSon && PharmacoArcadeSon[f](...a); } catch (e) {} };
const dessinSon = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>", CORNET = '<path d="M2 9.500v5h3L9 18V6L5 9.500z" fill="currentColor"/>', NOTE = '<path d="M15 17V6l6-1.500v11"/><circle cx="13" cy="17" r="2" fill="currentColor"/><circle cx="19" cy="15.500" r="2" fill="currentColor"/>';
const jingle = nom => { try { if (nom && window.PharmacoBilan) PharmacoBilan.jingle(nom); } catch (e) {} }; // écrans de fin, d'initiales et de palmarès (bilan.js)
function direMix() { ecrans.querySelectorAll(".ja-mix").forEach(b => { const k = veut ? mix : 3; b.hidden = !(partie && partie.g && sonner("actif", partie.g.n)); b.innerHTML = dessinSon([CORNET + NOTE, CORNET + '<path d="M13 9a4.500 4.500 0 0 1 0 6M16 6.500a8 8 0 0 1 0 11"/>', '<g transform="translate(-5)">' + NOTE + "</g>", CORNET + '<path d="M14 9.500l5 5M19 9.500l-5 5"/>'][k]); b.setAttribute("aria-label", "Son : " + DIT_MIX[k] + ". Changer"); b.title = "Son : " + DIT_MIX[k]; }); }
ecrans.addEventListener("click", e => { if (!e.target.closest(".ja-mix")) return; const k = ((veut ? mix : 3) + 1) % 4; if (k === 3) veut = false; else { veut = true; mix = k; garder("pm-arcade-mix", mix); eveiller(); } garder("pm-arcade-son", veut ? 1 : 2); if (k < 3) sonner("reglages", MIX[mix]); direMix(); bouton(); musique(); const c = $("#ja-zone canvas"); if (c) c.focus({ preventScroll: true }); });
// Effets de l'écran de fin de niveau (bilan.js), coupés avec la musique ; « tube » : les lignes d'un vieil écran, au choix du joueur.
let tube = lire("pm-arcade-tube", 1) === 1; const direTube = () => { $("#ja-tube").textContent = "Effet vieil écran : " + (tube ? "oui" : "non"); $("#ja-tube").setAttribute("aria-pressed", String(tube)); };
$("#ja-tube").onclick = () => { tube = !tube; garder("pm-arcade-tube", tube ? 1 : 2); direTube(); }; direTube();
const mise = () => Promise.all([script("PharmacoBilan", "arcade/bilan.js"), script("PharmacoArcadeSons", "arcade/sons.js").then(() => script("PharmacoArcadeSon", "arcade/son.js")).then(() => { PharmacoArcadeSon.brancher(() => (veut ? mus.ctx : null)); PharmacoArcadeSon.reglages(MIX[mix]); }).catch(() => {})]).then(() => { PharmacoBilan.son(() => (veut && eveille() && MIX[mix].bruits ? mus.ctx : null)); return document.getElementById("bl-css") || new Promise(f => { const l = document.createElement("link"); l.id = "bl-css"; l.rel = "stylesheet"; l.href = "arcade/bilan.css"; l.onload = l.onerror = f; document.head.append(l); }); });

// Partie d'arcade : des niveaux de plus en plus durs tant que l'objectif est atteint. Le vrai jeu (jeux.js), hors concours : aucun appel à /api/enigme.
let stop = null, partie = null, rendreReglages = null, attente = 0, bandeau = null, oterCadre = null;
const UNITE = { tennis: " points gagnés", volley: " points gagnés", labyrinthe: " au compteur" }, viser = (n, v) => (n === "haies" ? fr(v / 10) + " m d'avance" : fr(v) + (UNITE[n] || (v > 1 ? " points" : " point")).replace(v > 1 ? "" : "s gagnés", v > 1 ? "" : " gagné"));
const nettoyer = () => { sonner("fin"); if (rendreReglages) rendreReglages(); rendreReglages = null; if (oterCadre) oterCadre(); oterCadre = null; document.documentElement.classList.remove("eg-plein"); $("#ja-zone").innerHTML = ""; $("#ja-zone").removeAttribute("style"); $("#ja-zone").classList.remove("jeu"); $("#ja-pd").classList.remove("vu"); stop = null; };
const fermer = () => { if (window.PharmacoBilan) PharmacoBilan.couper(); nettoyer(); clearTimeout(attente); partie = null; $("#ja-hs").classList.remove("vu"); $("#ja-hs").innerHTML = ""; document.documentElement.style.overflow = ""; dispatchEvent(new Event("resize")); taille(); dessiner(); rafraichir(); musique(); if (!absent()) s.focus({ preventScroll: true }); };
const script = (nom, src) => (window[nom] ? Promise.resolve() : new Promise((ok, ko) => { const e = document.createElement("script"); e.src = src; e.onload = () => (window[nom] ? ok() : ko()); e.onerror = ko; document.head.append(e); }));
const charger = g => (g.n === "pharmadoku" ? script("PharmacoCasseTete", "casse-tete.js").then(() => script("PharmadokuThemes", "arcade/themes.js")).then(() => script("PharmadokuGenerateur", "arcade/generateur.js")).then(() => (window.PharmacoArcadeNiveaux && PharmacoArcadeNiveaux.pharmadoku) || new Promise((ok, ko) => { const e = document.createElement("script"); e.src = "arcade/jeux/pharmadoku.js"; e.onload = ok; e.onerror = ko; document.head.append(e); })) : script("PharmacoJeux", "jeux.js").then(() => g.a && script("PharmacoSocle", "arcade/socle.js").then(() => PharmacoArcadeNiveaux[g.n] || new Promise((ok, ko) => { const e = document.createElement("script"); e.src = "arcade/jeux/" + g.n + ".js"; e.onload = () => (PharmacoArcadeNiveaux[g.n] ? ok() : ko()); e.onerror = ko; document.head.append(e); }))));
async function jouer() {
  if (tb && tb.secret) return hater(); const g = L[mod(Math.round(but), N)]; if (partie || vient) return; if (tb) { tb = null; poser(); dessiner(); } if (g.clos) { if (libre(g)) location.reload(); return; } if (g === SOUVENIR) return souvenir();
  const b = $("#ja-jouer"); vient = true; b.disabled = true; b.textContent = "Mise sous tension…"; let ok = true;
  try { await Promise.all([charger(g), script("PharmacoRegles", "arcade/regles.js"), mise()]); } catch (e) { ok = false; }
  vient = false; b.disabled = false; b.textContent = "Jouer"; if (!ok) { $("#ja-sco").textContent = "Le jeu n'a pas pu se charger : réessayez."; return; } if (absent()) return;
  sonner("preparer", g.n, 0); partie = { g, n: 0, total: 0, memoire: {}, stats: {}, t: 0 }; const lancer = () => (g.n === "pharmadoku" ? enquete() : niveau()); reglesDe(g) ? avantPartie(lancer) : lancer();
}
// Borne souvenir : le menu des jeux du concours (souvenir.js), chacun lancé dans sa version d'origine, sans rien compter.
let quitterNoel = null;
async function souvenir() {
  const b = $("#ja-jouer"); vient = true; b.disabled = true; b.textContent = "Mise sous tension…"; let ok = true;
  try { await Promise.all([script("PharmacoJeux", "jeux.js"), script("PharmacoRegles", "arcade/regles.js"), script("PharmacoSouvenir", "arcade/souvenir.js"), script("PharmacoMondes", "arcade/souvenir-mondes.js"), script("PharmacoSouvenirTerrains", "arcade/souvenir-terrains.js").then(() => script("PharmacoSouvenirVariantes", "arcade/souvenir-variantes.js")).then(() => script("PharmacoSouvenirAdversaires", "arcade/souvenir-adversaires.js")).then(() => script("PharmacoSouvenirEpreuves", "arcade/souvenir-epreuves.js")).then(() => script("PharmacoSouvenirJeux", "arcade/souvenir-jeux.js")), script("PharmacoSocle", "arcade/socle.js"), script("PharmacoSouvenirBowling", "arcade/souvenir-bowling.js"), ...["flipper", "velo", "biathlon", "tir", "basket", "haies", "tour", "twirling", "seringue", "volley", "penalty", "badminton", "handball", "natation", "halterophilie"].map(k => script("PharmacoSouvenir_" + k, "arcade/souvenir-" + k + ".js")), mise()]); } catch (e) { ok = false; }
  vient = false; b.disabled = false; b.textContent = "Jouer"; if (!ok) { $("#ja-sco").textContent = "Le jeu n'a pas pu se charger : réessayez."; return; } if (absent() || partie) return;
  const ici = partie = { noel: 1 }, z = $("#ja-hs"), zone = $("#ja-zone"); musique();
  PharmacoSouvenir.ouvrir({ z, jeux: JEUX, h, prudent, fermer, viser, clavier: f => { clavier = f; }, lancer: (n, titre, fin, niv) => PharmacoBilan.rideau({ sur: "Niveau", gros: niv.n + 1, mot: h(niv.lieu) }, () => {
    if (partie !== ici) return; z.classList.remove("vu"); z.innerHTML = ""; document.documentElement.style.overflow = ""; document.documentElement.classList.add("eg-plein"); zone.classList.add("jeu", "noel"); $("#ja-info").innerHTML = "<b>Niveau " + (niv.n + 1) + " : " + h(niv.lieu) + "</b>Objectif : " + h(niv.objectif);
    // Un niveau pose ses réglages dans jeux.js, comme niveau() ; nettoyer() les rend. Son tableau final est passé d'un geste : le bilan de la salle suit.
    zone.classList.add("niv"); { const C = PharmacoJeux._coeur[niv.cle], avant = {}; Object.keys(niv.regles).forEach(k => (avant[k] = C[k])); Object.assign(C, niv.regles); rendreReglages = () => Object.assign(C, avant); } if (oterCadre) oterCadre(); oterCadre = PharmacoBilan.cadre(zone, { gestes: [], sym: sym(SOUVENIR), tube });
    let fini = false; const clore = (...x) => { if (fini) return; fini = true; quitterNoel = null; zone.classList.remove("noel", "niv"); nettoyer(); if (partie === ici) { fin(...x); musique(); } };
    musique(); direMix(); sonner("preparer", n, 0); sonner("debut", n, 0); const arret = niv.partir(zone, plus => (plus && plus.jeu || PharmacoJeux[n])(zone, Object.assign({ fiche: niv.fiche, titre, duree: niv.duree, onFin: (note, bilan, brut) => clore(note, bilan, brut) }, plus)));
    stop = () => { fini = true; quitterNoel = null; zone.classList.remove("noel", "niv"); arret(); }; quitterNoel = () => { arret(); clore(); };
  }) });
}
const quitter = () => { if (!partie && !$("#ja-hs").innerHTML) return; if (stop) stop(); if (finPd) finPd(); fermer(); };
// Règles illustrées (regles.js) : cartes du jeu pour ce niveau, avant la partie, entre deux niveaux et à la demande.
const reglesDe = g => { const A = (g.a || g.n === "pharmadoku") && window.PharmacoArcadeNiveaux && PharmacoArcadeNiveaux[g.n]; return A && A.regles ? A : null; };
const ecranRegles = (g, n, boutons) => { const A = reglesDe(g), V = A.niveau(n), C = A.regles(n), z = $("#ja-hs"); z.classList.add("vu"); document.documentElement.style.overflow = "hidden"; z.innerHTML = '<div class="jr-e"><h2>' + g.t + '</h2><p class="rg">Niveau ' + (n + 1) + " : " + h(V.titre) + '</p><p class="suite">' + h(V.objectif) + "</p>" + PharmacoRegles.html(C, n === 0) + boutons + "</div>"; PharmacoRegles.animer(z, C, calme); z.scrollTop = 0; };
const leverRideau = (n, mot, f, ep) => PharmacoBilan.rideau({ sur: ep ? "Épreuve" : "Niveau", gros: ep || n + 1, mot }, f);
function avantPartie(lancer) {
  const g = partie.g, z = $("#ja-hs"), go = () => { clavier = null; z.classList.remove("vu"); z.innerHTML = ""; document.documentElement.style.overflow = ""; lancer(); }, moi = partie, passe = () => leverRideau(0, "C'est parti !", () => partie === moi && go());
  ecranRegles(g, 0, '<div class="jgo"><button type="button" id="ja-go">Jouer</button><button type="button" class="ha" id="ja-rgq">Retour à la salle</button></div>');
  prudent($("#ja-go"), passe); $("#ja-rgq").onclick = quitter; clavier = e => { if (e.key === "Escape") quitter(); }; $("#ja-go").focus({ preventScroll: true });
}
// Bouton « Règles » : les niveaux déjà atteints et le suivant ; au-delà, la surprise reste entière.
async function voirRegles() {
  const b = $("#ja-rg"), g = L[mod(Math.round(but), N)]; if (g.clos || partie || vient || b.disabled || (tb && tb.secret)) return; b.disabled = true; let ok = true;
  try { await Promise.all([charger(g), script("PharmacoRegles", "arcade/regles.js")]); } catch (e) { ok = false; } b.disabled = false; if (partie || absent()) return;
  if (!ok || !reglesDe(g)) { b.textContent = ok ? "Règles : au début de la partie" : "Règles indisponibles : réessayez"; setTimeout(() => (b.textContent = "Règles"), 2600); return; }
  partie = { rg: 1 }; const fin = () => { clavier = null; fermer(); }, haut = Math.max(1, atteint(g.n)); let n = 0;
  const montrer = d => { n = borne(n + d, 0, haut); ecranRegles(g, n, '<div class="jr-n"><button type="button" id="ja-rgp" aria-label="Niveau précédent"' + (n ? "" : " disabled") + '>‹</button><span>' + (n < haut ? "Niveau " + (n + 1) + " sur " + (haut + 1) : "La suite se découvre en jouant") + '</span><button type="button" id="ja-rgs" aria-label="Niveau suivant"' + (n < haut ? "" : " disabled") + '>›</button></div><div class="jgo"><button type="button" id="ja-rgf">Retour à la salle</button></div>'); $("#ja-rgp").onclick = () => montrer(-1); $("#ja-rgs").onclick = () => montrer(1); $("#ja-rgf").onclick = fin; const f = $(d < 0 ? "#ja-rgp" : "#ja-rgs"); (d && !f.disabled ? f : $("#ja-rgf")).focus({ preventScroll: true }); };
  clavier = e => { if (e.key === "Escape") fin(); else if (e.key === "ArrowLeft") montrer(-1); else if (e.key === "ArrowRight") montrer(1); }; montrer(0);
}
$("#ja-rg").onclick = voirRegles;
let finPd = null; // arrêt propre d'un Pharmadoku en cours
// Rival du moment : le score du tableau juste au-dessus du total du joueur.
const rival = v => table(partie.g.n).filter(x => x[1] > v).pop() || null;
const direRival = v => { if (partie.coupe) return partie.dire(v); const x = rival(v), T = table(partie.g.n).length; return x ? "Encore " + fr(x[1] - v + 10) + " pour dépasser " + h(x[0]) : T && v > 0 ? "En tête du tableau" : ""; };
// Bandeau et habillage de borne (bilan.js) : le score du niveau reste sous les yeux dans tous les jeux, avec le rival du moment dessous.
const barre = (titre, objectif, v) => { const g = partie.g, n = partie.n, A = reglesDe(g), C = A ? A.regles(n, { court: Boolean(partie.coupe) }) : []; bandeau = PharmacoBilan.hud($("#ja-info"), { titre, objectif, coef: ARC.coef(n) }); bandeau.dire(direRival(v)); if (oterCadre) oterCadre(); oterCadre = PharmacoBilan.cadre($("#ja-zone"), { gestes: C.map(c => h(c.titre)), sym: sym(g), tube }); };
// Meilleure marque de chaque niveau, sur cet appareil : l'écran de fin de niveau s'y compare.
const marques = () => lire("pm-arcade-marques", {}), marquer = (g, n, pts) => { const M = marques(), x = M[g] || (M[g] = {}), avant = x[n] || 0; if (pts > avant) { x[n] = pts; garder("pm-arcade-marques", M); } return avant; };
// Jeu refait pour la salle (champ « a » de donnees.js, arcade/jeux/<nom>.js, contrat outils/arcade/CONTRAT.md) : il décide lui-même de ses
// niveaux et de la réussite ; la salle borne le score et tient l'enchaînement.
function niveauPropre(A) {
  const { g, n } = partie, moi = partie, court = Boolean(partie.coupe), V = A.niveau(n, { court }), t0 = performance.now(), rendre = PharmacoSocle.garder($("#ja-zone")); let fini = false;
  document.documentElement.classList.add("eg-plein"); $("#ja-zone").classList.add("jeu"); musique(); direMix(); sonner("debut", g.n, n);
  barre((partie.titre ? partie.titre + " : " : "Niveau " + (n + 1) + " : ") + h(V.titre), h(V.objectif), partie.total);
  const arret = A.jouer($("#ja-zone"), { niveau: n, fiche: !partie.suite && !A.regles, memoire: partie.memoire, elan: Boolean(partie.elan), court, onScore: (v, e) => { if (!fini && partie === moi && bandeau) { bandeau.maj(v, e); bandeau.dire(direRival(moi.total + borne(Math.round(Number(v) || 0), 0, 3000 * ARC.coef(n)))); } }, onFin: R => {
    if (fini || partie !== moi) return; fini = true; rendre(); const max = 3000 * ARC.coef(n), pts = Math.round(borne(Number(R.score) || 0, 0, max)), S = moi.stats; moi.t += (performance.now() - t0) / 1000;
    (A.stats || []).forEach(d => { const v = Math.max(0, Math.round(Number(R.stats && R.stats[d.cle]) || 0)); S[d.cle] = d.max ? Math.max(S[d.cle] || 0, v) : (S[d.cle] || 0) + v; });
    const s = A.niveau(n + 1); nettoyer(); bilanNiveau(Boolean(R.reussi), pts, h(R.detail || ""), { titre: h(s.titre), texte: h(s.nouveau || s.objectif) }, (A.stats || []).map(d => [d.nom, Math.max(0, Math.round(Number(R.stats && R.stats[d.cle]) || 0))]).filter(x => x[1]));
  } });
  stop = () => { fini = true; rendre(); arret(); };
}
function niveau() {
  const propre = partie.g.a && window.PharmacoArcadeNiveaux && PharmacoArcadeNiveaux[partie.g.n]; if (propre) return niveauPropre(propre);
  const { g, n } = partie, A = ARC.N[g.n], C = PharmacoJeux._coeur[A.cle], neuf = A.r(n), avant = {};
  if (partie.suite) if ("ficheMax" in C) Object.assign(neuf, { ficheMin: 0, ficheMax: .5 }); // la fiche du jeu ne revient pas à chaque niveau
  Object.keys(neuf).forEach(k => (avant[k] = C[k])); Object.assign(C, neuf); rendreReglages = () => Object.assign(C, avant);
  document.documentElement.classList.add("eg-plein"); $("#ja-zone").classList.add("jeu"); musique(); direMix(); sonner("debut", g.n, n);
  barre("Niveau " + (n + 1), "Objectif : " + viser(g.n, ARC.cible(g.n, n)), partie.total);
  const moi = partie, t0 = performance.now(); stop = PharmacoJeux[g.n]($("#ja-zone"), { duree: A.d(n), fiche: !partie.suite, titre: g.t, onFin: (note, bilan, brut) => { if (partie !== moi || !stop) return; moi.t += (performance.now() - t0) / 1000;
    const b = Math.max(0, ARC.brutDe(g.n, Math.round(brut) || 0)), ok = b >= ARC.cible(g.n, n), pts = ARC.points(g.n, n, b); nettoyer(); bilanNiveau(ok, pts, "Vous : " + viser(g.n, b) + ". Objectif : " + viser(g.n, ARC.cible(g.n, n)) + ".", A.dur);
  } });
}
// Le tableau final commun (note sur 10) est passé d'un geste : l'écran d'arcade le remplace.
const obs = new MutationObserver(() => { const f = $("#ja-zone:not(.noel) .pj-fin,#ja-zone.niv .pj-fin"); if (f && !f._vu) { f._vu = 1; setTimeout(() => f.click(), 560); } }); obs.observe($("#ja-zone"), { childList: true });
function bilanNiveau(ok, pts, detail, dur, stats) {
  if (partie.coupe) { const f = partie.coupe; partie = { cp: 1 }; musique(); return f({ reussi: ok, pts, detail }); }
  const moi = partie, n = moi.n, record = marquer(moi.g.n, n, pts); moi.total += pts; if (!ok) return finPartie(false, detail, pts); const z = $("#ja-hs"), M = gagnee(pts, n); moi.stats[M[3]] = (moi.stats[M[3]] || 0) + 1; moi.elan = M[0] >= .8; z.classList.add("vu"); document.documentElement.style.overflow = "hidden"; musique();
  const A = reglesDe(moi.g), R = A && window.PharmacoRegles ? A.regles(n + 1) : null, S = typeof dur === "string" ? { titre: "Niveau " + (n + 2), texte: dur } : dur, dit = direRival(moi.total);
  PharmacoBilan.montrer(z, { n, coef: ARC.coef(n), ok, pts, record, stats, detail, lignes: [(n ? "Total : " + fr(moi.total) + ". " : "") + (dit ? dit + "." : "")], suite: { titre: S.titre, texte: S.texte.replace(/\.$/, "") + ". Points x\u00a0" + fr(ARC.coef(n + 1)), cartes: R }, bouton: "Niveau " + (n + 2), second: "M'arrêter là",
    onSuite: () => { sonner("preparer", moi.g.n, n + 1); leverRideau(n + 1, S.titre, () => { if (partie !== moi) return; z.classList.remove("vu"); z.innerHTML = ""; document.documentElement.style.overflow = ""; moi.n++; moi.suite = true; moi.g.n === "pharmadoku" ? enquete() : niveau(); }); }, onSecond: () => { PharmacoBilan.couper(); finPartie(true, detail, pts); } });
}
$("#ja-quit").onclick = () => (quitterNoel ? quitterNoel() : quitter());

// Pharmadoku d'arcade : une affaire tirée au sort par niveau (ouvrier.js), contre la montre ; un dossier faux coûte trente secondes.
let ouvrier = null; const tires = {}, attendus = {};
const tirer = k => { k = Math.min(k, PharmadokuGenerateur.ECHELLE.length - 1); if (tires[k]) { const v = tires[k]; delete tires[k]; return Promise.resolve(v); } if (!ouvrier) { ouvrier = new Worker("arcade/ouvrier.js"); ouvrier.onmessage = e => { const f = attendus[e.data.k]; delete attendus[e.data.k]; if (f) f(e.data); else tires[e.data.k] = e.data; }; } return new Promise(ok => { const deja = attendus[k] !== undefined; attendus[k] = ok; if (!deja) ouvrier.postMessage({ k }); }); };
const prevoir = k => { k = Math.min(k, PharmadokuGenerateur.ECHELLE.length - 1); if (!tires[k] && attendus[k] === undefined) { attendus[k] = null; ouvrier.postMessage({ k }); } };
const PICTO = { silence: '<circle cx="12" cy="12" r="9" fill="#C9B8F0"/><path d="M8 9l8 6M16 9l-8 6"/>', binome: '<circle cx="8" cy="12" r="5" fill="#8FC7E8"/><circle cx="16" cy="12" r="5" fill="#8FC7E8"/>', nord: '<path d="M12 21V4M5 11l7-7 7 7" fill="none" stroke-width="3.4"/>' };
const picto = k => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#26076D" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + PICTO[k] + "</svg>";
const TH = () => PharmadokuThemes, img = x => 'url("data:image/svg+xml,' + encodeURIComponent(x).replace(/'/g, "%27") + '")';
// Le plan d'un décor, dessiné en entier : sols, meubles, murs qui suivent le contour, noms des pièces. Il remplace celui de casse-tete.js.
function dessinPlan(g) {
  const D = TH().T[g.decor], n = g.n, h = g.h, G = g.plan, K = Object.keys(g.pieces).filter(k => k !== "_"), q = (r, c) => (r < 0 || c < 0 || r >= h || c >= n ? "_" : G[r][c]); let s = "", murs = "", noms = "", h2 = 7;
  const alea = () => (h2 = (h2 * 16807) % 2147483647) / 2147483647, L = n * 10 + 1.6, H = h * 10 + 1.6;
  s += '<rect x="-.8" y="-.8" width="' + L + '" height="' + H + '" fill="' + D.fond + '"/>'; if (D.etoiles) for (let i = 0; i < 90; i++) s += '<circle cx="' + (alea() * L).toFixed(1) + '" cy="' + (alea() * H).toFixed(1) + '" r="' + (.1 + alea() * .22).toFixed(2) + '" fill="#fff"/>'; else for (let i = 0; i < 40; i++) s += '<circle cx="' + (alea() * L).toFixed(1) + '" cy="' + (alea() * H).toFixed(1) + '" r="' + (.3 + alea() * .7).toFixed(2) + '" fill="#fff" fill-opacity=".09"/>';
  for (let r = 0; r < h; r++) for (let c = 0; c < n; c++) { const k = G[r][c], x = c * 10, y = r * 10; if (k === "_") continue; s += '<rect x="' + x + '" y="' + y + '" width="10" height="10" fill="' + D.sol[K.indexOf(k) % 8] + '" stroke="#26076D" stroke-opacity=".17" stroke-width=".3"/>' + ((r + c) % 2 ? '<rect x="' + x + '" y="' + y + '" width="10" height="10" fill="#26076D" fill-opacity=".035"/>' : ""); }
  for (let r = 0; r < h; r++) for (let c = 0; c < n; c++) { const m = g.meubles[r][c], x = c * 10, y = r * 10, i = TH().LETTRES.indexOf(m), j = "ct".indexOf(m);
    if (i >= 0) s += '<rect x="' + (x + .7) + '" y="' + (y + 1.2) + '" width="8.900" height="8.300" rx="1.200" fill="#26076D" fill-opacity=".25"/><rect x="' + (x + .5) + '" y="' + (y + .6) + '" width="8.900" height="8.300" rx="1.200" fill="#fff" fill-opacity=".5"/><g transform="translate(' + (x + .9) + " " + (y + .7) + ') scale(.81)">' + D.meubles[i][2] + "</g>";
    else if (j >= 0) s += '<g transform="translate(' + (x + .6) + " " + (y + .6) + ') scale(.88)">' + D.sieges[j][2] + "</g>";
    else if (m === "É") s += '<rect x="' + x + '" y="' + y + '" width="10" height="10" fill="url(#zc)"/>'; }
  for (let r = 0; r <= h; r++) for (let c = 0; c <= n; c++) { if (c < n && q(r, c) !== q(r - 1, c)) murs += "M" + c * 10 + " " + r * 10 + "h10"; if (r < h && q(r, c) !== q(r, c - 1)) murs += "M" + c * 10 + " " + r * 10 + "v10"; }
  s += '<path d="' + murs + '" fill="none" stroke="#1B0550" stroke-width="1.700" stroke-linecap="square"/><path d="' + murs + '" fill="none" stroke="' + D.mur + '" stroke-width=".7" stroke-linecap="square"/>';
  for (const k of K) { const r = G.findIndex(l => l.includes(k)), c = G[r].indexOf(k); let l = 1; while (G[r][c + l] === k) l++; const N = g.pieces[k].toUpperCase(), t = Math.min(2.05, (l * 10 - 1.6) / (N.length * .66)); if (t >= 1.25) noms += '<text x="' + (c * 10 + 1) + '" y="' + (r * 10 + 2.7) + '" font-size="' + t.toFixed(2) + '">' + N + "</text>"; else { const M = N.split(" "), a = Math.ceil(M.length / 2), P = [M.slice(0, a).join(" "), M.slice(a).join(" ")].filter(Boolean), u = Math.min(1.9, (l * 10 - 1.6) / (Math.max(...P.map(x => x.length)) * .66)); P.forEach((x, i) => (noms += '<text x="' + (c * 10 + 1) + '" y="' + (r * 10 + 2.5 + i * 1.9) + '" font-size="' + u.toFixed(2) + '">' + x + "</text>")); } }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-.8 -.8 ' + L + " " + H + '"><defs><pattern id="zc" width="2.400" height="2.400" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.400" height="2.400" fill="#C4BFD3"/><path d="M0 0v2.400" stroke="#8F88A8" stroke-width="1.900"/></pattern></defs>' + s + '<g font-family="monospace" font-weight="700" fill="#26076D" stroke="#FFFBF2" stroke-width=".55" paint-order="stroke">' + noms + "</g></svg>";
}
function styles(g) {
  const c = (k, x) => { const [a, b] = k.split(","); return '#ja-pdz .ct-c[data-r="' + a + '"][data-c="' + b + '"]{' + x + "}"; }; let s = Object.entries(g.cons).map(([k, v]) => c(k, "background:" + img(picto(v)) + " 92% 92%/46% no-repeat")).join("");
  if (!g.decor) return s + g.meubles.map((l, a) => [...l].map((m, b) => (m === "É" ? c(a + "," + b, "background:repeating-linear-gradient(45deg,#A9A3BD 0 4px,#C4BFD3 4px 9px)") : "")).join("")).join("");
  const n = g.n * 10 + 1.6, h = g.h * 10 + 1.6; s += "#ja-pdz .ct-plan{opacity:0}#ja-pdz .ct-zone{background:" + img(dessinPlan(g)) + " 0 0/100% 100% no-repeat;border-radius:6px;overflow:hidden}#ja-pdz .ct-c[data-r]:focus-visible{z-index:3}";
  g.plan.forEach((l, a) => [...l].forEach((k, b) => { if (k === "_") s += c(a + "," + b, "visibility:hidden"); }));
  if (g.h < g.n) s += "#ja-pdz .ct-zone{aspect-ratio:" + n + "/" + h + "}#ja-pdz .ct-grille{inset:auto;left:" + 80 / n + "%;top:" + 80 / h + "%;width:" + g.n * 1000 / n + "%;height:" + g.n * 1000 / h + "%}#ja-pdz .ct-zone.ct-fin::after{bottom:auto;height:" + 100 * n / h + "%}";
  return s;
}
const legendeDecor = g => { const D = TH().T[g.decor], M = g.meubles.join(""), v = (d, nom) => '<span><svg viewBox="-.5 -.5 11 11" aria-hidden="true"><rect width="10" height="10" rx="1.500" fill="#FFFBF2"/>' + d + "</svg>" + nom + "</span>", A = TH().LETTRES.map((l, i) => (M.includes(l) ? v(D.meubles[i][2], D.meubles[i][0]) : "")).join(""), S = ["c", "t"].map((l, i) => (M.includes(l) ? v(D.sieges[i][2], D.sieges[i][0]) : "")).join(""); return '<p class="ct-leg-l" data-decor="1"><b>Cases interdites :</b>' + A + (M.includes("É") ? v('<rect width="10" height="10" rx="1.500" fill="#A9A3BD"/>', "zone condamnée") : "") + "</p>" + (S ? '<p class="ct-leg-l"><b>On peut s\'y tenir :</b>' + S + "</p>" : ""); };
async function enquete() {
  const moi = partie, n = moi.n, z = $("#ja-pd"), E = PharmadokuGenerateur; z.classList.add("vu"); document.documentElement.style.overflow = "hidden"; document.documentElement.classList.add("eg-plein-pd"); stop = () => {}; musique();
  z.innerHTML = '<div class="pdb"><button type="button" id="ja-pdq">Quitter</button><span><b>Niveau ' + (n + 1) + '</b></span><button type="button" class="ja-mix"></button><time id="ja-pdt">Tirage…</time></div><div id="ja-pdr"></div><div id="ja-pdz"></div>';
  let compte = 0, arreter = null; const clore = () => { finPd = null; clearInterval(compte); if (arreter) arreter(); document.documentElement.classList.remove("eg-plein-pd"); z.innerHTML = ""; nettoyer(); };
  finPd = clore; $("#ja-pdq").onclick = quitter; direMix();
  const A = await tirer(n); if (partie !== moi || !$("#ja-pdz")) return; prevoir(n + 1);
  const cons = [...new Set(A.plans.flatMap(p => Object.values(p.grille.cons)))];
  $("#ja-pdr").innerHTML = "<p><b class=\"lieu\">" + (A.opt.decor ? TH().T[A.opt.decor].nom : "La pharmacie") + "</b> Un personnage par ligne et par colonne. Le coupable est seul avec la victime dans sa pièce.</p>" + (A.regles.length ? "<ul>" + A.regles.map(x => { const k = cons.find(c => x.includes("« " + E.CONSIGNES[c].nom + " »")); return "<li>" + (k ? picto(k) : "") + "<span>" + x + "</span></li>"; }).join("") + "</ul>" : "")
    + "<style>" + styles(A.plans[0].grille) + "</style>";
  const total = A.opt.s, tPd = performance.now(), compter = () => { moi.t += (performance.now() - tPd) / 1000; }; let reste = total, dernier = performance.now(); const resolus = new Set(), aff = () => { const x = Math.max(0, Math.ceil(reste)), e = $("#ja-pdt"); e.textContent = Math.floor(x / 60) + ":" + String(x % 60).padStart(2, "0"); e.classList.toggle("presse", x < 30); }; aff();
  try { localStorage.removeItem("pm-arcade-pharmadoku"); } catch (e) {}
  const g0 = A.plans[0].grille, el = $("#ja-pdz"), legende = () => { if (g0.decor) { const l = el.querySelector(".ct-leg"); if (l && !l.querySelector("[data-decor]")) l.innerHTML = legendeDecor(g0); el.querySelectorAll(".ct-c").forEach(b => { const m = g0.meubles[b.dataset.r][b.dataset.c], i = TH().LETTRES.indexOf(m), j = "ct".indexOf(m), nom = i >= 0 ? TH().T[g0.decor].meubles[i][0] : j >= 0 ? TH().T[g0.decor].sieges[j][0] : ""; const a = b.getAttribute("aria-label"); if (nom && !a.includes(nom)) b.setAttribute("aria-label", a.replace(/, (meuble|chaise|tapis)(?=,| :|$)/, ", " + nom)); }); return; } const w = document.createTreeWalker(el, 4); let x; while ((x = w.nextNode())) if (x.nodeValue === "É") { x.nodeValue = "zone condamnée"; const q = x.parentNode.querySelector("rect"); if (q) q.setAttribute("fill", "#C4BFD3"); } };
  const distribution = g0.decor ? Object.fromEntries(g0.persos.map(p => [p.id, { nom: p.nom, dessin: TH().T[g0.decor].dessins[p.id] }])) : undefined;
  arreter = PharmacoCasseTete.monter(el, { distribution, grilles: A.plans.map(p => Object.assign({}, p.grille, { pieces: Object.assign({ _: "hors du plan" }, p.grille.pieces) })), cle: "pm-arcade-pharmadoku", regles: false,
    verifier: (g, pose) => { const p = A.plans.find(x => x.grille.id === g.id), ok = Object.keys(p.pose).every(k => pose[k] && pose[k].join() === p.pose[k].join()); sonner("evt", ok ? "juste" : "faux"); if (!ok) { reste -= 30; aff(); $("#ja-pdt").classList.remove("perdu"); void $("#ja-pdt").offsetWidth; $("#ja-pdt").classList.add("perdu"); } return { ok, coupable: ok ? p.coupable : null, faux: [], complet: true }; },
    onFin: g => { resolus.add(g.id); if (resolus.size < A.plans.length) { setTimeout(() => { const o = el.querySelector('[role="tab"][aria-selected="false"]'); if (o) o.click(); }, 1600); return; } clearInterval(compte); sonner("evt", "resolu"); sonner("etat", { chrono: 99 }); const part = Math.max(0, reste / total), pts = Math.round((1 + 2 * part) * 1000 * ARC.coef(n)); setTimeout(() => { if (partie !== moi) return; clore(); compter(); moi.stats.affaires = (moi.stats.affaires || 0) + A.plans.length; const o = E.ECHELLE[Math.min(n + 1, E.ECHELLE.length - 1)]; bilanNiveau(true, pts, "Affaire résolue, " + Math.floor(Math.max(0, reste)) + " secondes d'avance.", nouveau(o)); }, 1900); } });
  // Temps écoulé : chaque personnage à sa place paie sa part, un plan résolu en entier ; une affaire presque bouclée vaut presque une affaire résolue.
  const places = () => { let m = {}, ok = 0, sur = 0; try { m = JSON.parse(localStorage.getItem("pm-arcade-pharmadoku")) || {}; } catch (e) {} for (const p of A.plans) { const q = m[p.grille.id] && m[p.grille.id].pos || {}, K = Object.keys(p.pose); sur += K.length; ok += resolus.has(p.grille.id) ? K.length : K.filter(k => q[k] && q[k].join() === p.pose[k].join()).length; } return [ok, Math.max(1, sur)]; };
  sonner("debut", "pharmadoku"); el.addEventListener("click", e => { const b = e.target.closest && e.target.closest(".ct-c[data-r],.ct-perso"); if (b) sonner("evt", b.classList.contains("ct-perso") ? "choisit" : "pose"); }, true);
  const vueL = new MutationObserver(legende); vueL.observe(el, { childList: true, subtree: true, characterData: true }); legende(); z.scrollTop = 0;
  compte = setInterval(() => { const t = performance.now(); if (!document.hidden) reste -= (t - dernier) / 1000; dernier = t; aff(); sonner("etat", { chrono: reste }); if (reste <= 0) { const [ok, sur] = places(); compter(); clore(); bilanNiveau(false, Math.round(900 * ARC.coef(n) * ok / sur), "Temps écoulé : " + ok + " personnage" + (ok > 1 ? "s" : "") + (ok > 1 ? " à leur place sur " : " à sa place sur ") + sur + ".", ""); } }, 250);
}
const nouveau = o => "plan " + (o.double ? "double, matin et soir" : (o.h || o.n) + " x " + o.n) + (o.forme === "creux" ? ", contour irrégulier" : o.forme === "rect" ? ", en longueur" : "") + [o.assis && ", sièges occupables", o.zones && ", zones condamnées", o.consignes && ", cases à consigne", o.anonymes && ", témoignages non signés"].filter(Boolean).join("");

// Fin de partie, la même pour toutes les bornes (demande du pharmacien, 24 décembre) : l'écran s'éteint et GAME OVER tombe, puis les
// statistiques de la partie, puis les initiales si le score entre au palmarès, enfin le palmarès qui défile jusqu'à la place du joueur.
const RIDEAU = 3000, temps = t => (t < 60 ? Math.round(t) + " s" : Math.floor(t / 60) + " min " + String(Math.round(t) % 60).padStart(2, "0"));
// Un joueur qui tapait encore à l'instant de la fin ne doit pas valider l'écran suivant sans l'avoir vu.
const prudent = (b, f) => { const t = performance.now(); b.onclick = () => { if (performance.now() - t > 450) f(); }; };
function finPartie(choisie, detail, pts) {
  const moi = partie, { g, n, total } = moi, z = $("#ja-hs"), x = scores.stats()[g.n] || { p: 0, b: 0, n: 0, k: {} }, avant = JSON.parse(JSON.stringify(x)), or0 = brevet(avant.n);
  if (!moi.note) { moi.note = true; scores.partie(g.n, { score: total, niveau: n + 1, duree: Math.round(moi.t), stats: moi.stats }); const b = brevet(atteint(g.n)); if (b && b !== or0) moi.brevet = b; }
  musique(); z.classList.add("vu"); z.scrollTop = 0; document.documentElement.style.overflow = "hidden";
  const mot = choisie ? ["BIEN", "JOUÉ !"] : ["GAME", "OVER"]; let q = 0; jingle(choisie ? "bien" : "fini");
  z.innerHTML = '<div class="jf-go" style="--k:' + TEINTES[L.indexOf(g) % 5] + '"><i class="jf-gs">' + SPIRALE + '</i><div class="jf-ge"><img alt="" src="arcade/ecrans/' + g.n + '.webp"></div><h2 aria-label="' + mot.join(" ") + '">' + mot.map(m => '<span aria-hidden="true">' + [...m].map(c => (c === " " ? " " : '<b style="--q:' + q++ + '">' + c + "</b>")).join("") + "</span>").join("") + '</h2><p class="jf-gt">' + g.t + "<br>Niveau " + (n + 1) + "</p></div>";
  const t0 = performance.now(), suite = () => { if (partie !== moi || !z.querySelector(".jf-go")) return; clavier = null; clearTimeout(attente); releve(moi, avant, detail, pts, choisie); };
  z.querySelector(".jf-go").onclick = () => { if (performance.now() - t0 > 900) suite(); }; clavier = e => { if (/^(Enter|Escape| )$/.test(e.key)) { e.preventDefault(); if (performance.now() - t0 > 900) suite(); } };
  clearTimeout(attente); attente = setTimeout(suite, calme ? 1800 : RIDEAU);
}
const medailles = moi => { const M = MD.filter(m => moi.stats[m[3]]); return M.length ? '<p class="jf-mds" aria-label="Médailles de la partie">' + M.map(m => "<span>" + disque(m) + m[1] + (moi.stats[m[3]] > 1 ? " x " + moi.stats[m[3]] : "") + "</span>").join("") + "</p>" : ""; };
// Meilleure médaille de la partie, de 0 (aucune) à 4 (platine) : envoyée avec le score, elle suit la ligne au palmarès.
const meilleure = moi => { const k = MD.findIndex(m => moi.stats[m[3]]); return k < 0 ? 0 : 4 - k; };
function releve(moi, avant, detail, pts, choisie) {
  const { g, n, total } = moi, N = (window.PharmacoArcadeNiveaux || {})[g.n], but = !choisie && N && N.niveau ? N.niveau(n).objectif : "", z = $("#ja-hs"), deja = avant.p > 0, mieux = (v, r) => (deja && v > (r || 0) ? "<em>Record !</em>" : ""), st = (g.st || []).map(d => { const v = moi.stats[d.cle] || 0; return [d.nom, fr(v), mieux(v, (avant.k[d.cle] || [])[1])]; });
  z.innerHTML = '<div class="jf-fs"><span class="bl-logo jf-lo"><img alt="" src="img/logo-pharmacotechnie.webp"></span><h2>' + g.t + '</h2><p class="rg">' + (choisie ? "Partie arrêtée" : "Partie terminée") + "</p>" + (!choisie && pts < 1000 * ARC.coef(n) && pts >= 900 * ARC.coef(n) ? '<p class="jf-rec">Si près ! Il manquait ' + fr(1000 * ARC.coef(n) - pts) + " points</p>" : "") + '<p class="gr" id="ja-tot">' + fr(total) + "</p>" + (total && mieux(total, avant.b) ? '<p class="jf-rec">Record personnel !</p>' : "") + (moi.brevet ? '<p class="bvn">' + medaille(moi.brevet) + "Brevet " + moi.brevet[1] + " obtenu !</p>" : "") + medailles(moi) +
    "<dl>" + [["Niveau atteint", n + 1, mieux(n + 1, avant.n)], ["Temps de jeu", temps(moi.t), ""]].concat(st).map((l, k) => '<div style="--q:' + k + '"><dt>' + l[0] + "</dt><dd>" + l[2] + l[1] + "</dd></div>").join("") + "</dl>" + (but ? '<p class="suite">Objectif manqué : ' + h(but) + "</p>" : "") + '<p class="suite">Dernier niveau : ' + fr(pts) + " points" + (detail ? ". " + detail : "") + '</p><div class="jgo"><button type="button" id="ja-cont">Voir le palmarès</button></div></div>';
  jingle(moi.brevet ? "brevet" : total > 0 && deja && total > avant.b ? "record" : "");
  const voir = () => { clavier = null; resultat(g, total, n + 1, meilleure(moi)); }; prudent($("#ja-cont"), voir); $("#ja-cont").focus({ preventScroll: true }); z.scrollTop = 0; clavier = e => { if (e.key === "Escape") voir(); };
  if (calme || !total) return; const e = $("#ja-tot"), t0 = performance.now(), pas = t => { if (!e.isConnected) return; const p = borne((t - t0) / 900, 0, 1); e.textContent = fr(Math.round(total * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(pas); }; requestAnimationFrame(pas);
}
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"; let clavier = null;
let retenu = null; // score d'un visiteur parti se connecter : ses initiales lui sont demandées à son retour
async function resultat(g, score, niv, med) {
  const z = $("#ja-hs"), tete = "<h2>" + g.t + (g.c ? ", " + g.c : ", niveau " + niv) + '</h2><p class="gr">' + fr(score) + "</p>"; z.classList.add("vu"); document.documentElement.style.overflow = "hidden"; z.innerHTML = "<div>" + tete + '<p class="rg">Lecture du palmarès…</p></div>'; const moi = partie = partie || { g };
  await Promise.race([scores.lire().catch(() => {}), new Promise(r => setTimeout(r, 2500))]); if (partie !== moi) return; rafraichir();
  const T = table(g.n), rang = T.filter(x => x[1] >= score).length + 1, entre = score > 0 && rang <= PAL, place = rang === 1 ? "Nouveau record de la " + (g.c ? "coupe" : "borne") + " !" : rang + "e au palmarès !", hors = { score, niv, rang, med };
  if (!entre) return tableau(g, tete + '<p class="rg">' + (score ? "Il fallait dépasser " + fr(T[PAL - 1][1]) + " pour entrer au palmarès" : "Aucun point cette fois") + "</p>", null, hors);
  if (scores.commun() && !scores.joueur()) { tableau(g, tete + '<p class="rg">' + place + ' Connectez-vous avec votre fiche pour l\'inscrire.</p><div class="jgo"><button type="button" id="ja-co">Me connecter</button></div>', null, hors); $("#ja-co").onclick = () => { retenu = { g, score, niv, med }; fermer(); location.hash = "#pharmacomeeple"; }; return; }
  jingle("palmares"); const I = [...(scores.initiales() || "AAA")].map(c => Math.max(0, ABC.indexOf(c))); let ici = 0, part = false;
  z.innerHTML = "<div>" + tete + '<p class="rg">' + place + ' Entrez vos initiales</p><div class="ini">' + I.map((_, k) => '<div data-k="' + k + '"><button type="button" data-d="1" aria-label="Lettre suivante">▲</button><output></output><button type="button" data-d="-1" aria-label="Lettre précédente">▼</button></div>').join("") + '</div><p class="err" id="ja-err" role="status"></p><div class="jgo"><button type="button" id="ja-ok">Valider</button><button type="button" class="ha" id="ja-non">Sans l\'inscrire</button></div></div>';
  const maj = () => z.querySelectorAll(".ini>div").forEach((e, k) => { e.classList.toggle("ac", k === ici); e.querySelector("output").textContent = ABC[I[k]]; });
  z.querySelectorAll(".ini button").forEach(b => b.onclick = () => { ici = +b.parentNode.dataset.k; I[ici] = mod(I[ici] + +b.dataset.d, ABC.length); jingle("cran"); maj(); });
  const valider = async () => {
    if (part) return; part = true; const i = I.map(x => ABC[x]).join(""), b = $("#ja-ok"); garder("pm-arcade-ini", i); b.disabled = true; b.textContent = "Envoi…"; let r; try { r = await scores.deposer(g.n, score, niv, i, med || 0); } catch (e) { r = "serveur"; }
    if (partie !== moi) return; if (r !== true) { part = false; b.disabled = false; b.textContent = "Réessayer"; $("#ja-err").textContent = r === "initiales" ? "Ces initiales ne sont pas acceptées : choisissez-en d'autres." : r === "prises" ? "Un autre joueur porte déjà ces initiales : changez une lettre." : r === "joueur" ? "Fiche non reconnue : reconnectez-vous, puis rejouez." : "Le serveur ne répond pas : votre score n'est pas encore inscrit."; return; }
    jingle("valide"); clavier = null; rafraichir(); const T2 = table(g.n), k = T2.findIndex(x => x[0] === i && x[1] === score); tableau(g, tete + (k < 0 ? '<p class="rg">Votre meilleur score reste devant</p>' : '<p class="rg">' + (k ? k + 1 + "e au palmarès !" : "Nouveau record de la " + (g.c ? "coupe" : "borne") + " !") + "</p>"), k, hors);
  };
  $("#ja-ok").onclick = valider; $("#ja-non").onclick = () => { clavier = null; tableau(g, tete, null, hors); };
  clavier = e => { const c = e.key.toUpperCase(), d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (c.length === 1 && ABC.includes(c)) { I[ici] = ABC.indexOf(c); ici = Math.min(2, ici + 1); } else if (d) I[ici] = mod(I[ici] + d, ABC.length); else if (e.key === "ArrowLeft" || e.key === "Backspace") ici = Math.max(0, ici - 1); else if (e.key === "ArrowRight") ici = Math.min(2, ici + 1); else if (e.key === "Enter" && !e.target.closest("#ja-hs button")) { e.preventDefault(); return valider(); } else return; e.preventDefault(); maj(); };
  maj(); $("#ja-ok").focus({ preventScroll: true });
}
// Palmarès : part du bas et remonte jusqu'à la ligne du joueur ; non inscrit, il s'y voit à sa place, sans rang. Un geste arrête le défilement.
function tableau(g, tete, moi, hors) {
  const z = $("#ja-hs"), T = table(g.n), sortir = () => { clavier = null; fermer(); }, R = T.map((x, k) => ({ r: k + 1, i: h(x[0]), n: Number(x[2]), s: x[1], m: MD[4 - x[3]], moi: k === moi }));
  if (!(moi >= 0 && moi !== null) && hors && hors.score > 0) R.splice(Math.min(hors.rang - 1, R.length), 0, { r: "▸", i: "VOUS", n: hors.niv, s: hors.score, m: MD[4 - hors.med], moi: true });
  z.innerHTML = '<div class="jf-pm">' + tete + (R.length ? '<div class="jf-pal" tabindex="0" role="region" aria-label="Palmarès de la borne"><ol>' + R.map(x => '<li class="' + (x.moi ? "moi" : x.r < 4 ? "jf-p" + x.r : "") + (x.m === MD[0] ? " jf-pl" : "") + '"><span>' + x.r + "</span><span>" + x.i + " <small>" + (g.c ? ["", "Espoirs", "Pro", "Élite"][x.n] || "" : "niv. " + x.n) + "</small>" + (x.m ? disque(x.m) + '<span class="sr">' + x.m[1] + "</span>" : "") + "</span><span>" + fr(x.s) + "</span></li>").join("") + "</ol></div>" : "") + '<div class="jgo"><button type="button" id="ja-re">Rejouer</button><button type="button" class="ha" id="ja-sortir">Retour à la salle</button></div></div>';
  prudent($("#ja-re"), () => { sortir(); if (!absent()) (g.rejouer || jouer)(); }); $("#ja-sortir").onclick = sortir; clavier = e => { if (e.key === "Escape") sortir(); }; $("#ja-re").focus({ preventScroll: true }); z.scrollTop = 0;
  const p = z.querySelector(".jf-pal"); if (!p) return; const li = p.querySelector(".moi"), bas = p.scrollHeight - p.clientHeight, vise = li ? borne(li.offsetTop - (p.clientHeight - li.offsetHeight) / 2, 0, bas) : 0;
  p.classList.toggle("long", bas > 4); if (calme || bas <= 4) { p.scrollTop = vise; if (!calme) p.classList.add("monte"); return; }
  let vif = true; for (const t of ["pointerdown", "wheel", "keydown"]) p.addEventListener(t, () => { vif = false; }, { passive: true });
  const t0 = performance.now(), d = 900 + Math.min(2200, (bas - vise) * 5), pas = t => { if (!vif || !p.isConnected) return; const q = borne((t - t0 - 350) / d, 0, 1); p.scrollTop = bas + (vise - bas) * (q < .5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)); if (q < 1) requestAnimationFrame(pas); }; p.scrollTop = bas; requestAnimationFrame(pas);
}
// Grand chelem : le meilleur niveau de chaque borne, dix au plus, additionné.
function grandChelem() {
  if (partie) return; partie = { gc: 1 }; const z = $("#ja-hs"), G = scores.grand().slice(0, 10), fin = () => { clavier = null; fermer(); }; z.classList.add("vu"); document.documentElement.style.overflow = "hidden";
  z.innerHTML = '<div class="large"><h2>Grand chelem</h2><p class="gr">' + chelem() + '</p><p class="rg">points sur ' + SUR * bornes + '</p><p class="suite">Un point par niveau atteint, dix au plus par borne. Brevet de bronze au niveau 3, d\'argent au 5, d\'or au 8.</p>' + (G.length ? "<ol>" + G.map((x, k) => "<li><span>" + (k + 1) + "</span><span>" + h(x[0]) + " <small>" + Number(x[2]) + (x[2] > 1 ? " bornes" : " borne") + "</small></span><span>" + fr(x[1]) + "</span></li>").join("") + "</ol>" : '<p class="suite">' + (scores.commun() ? "Personne au classement pour l'instant." : "Classement commun pas encore disponible.") + "</p>") + '<div class="jgo"><button type="button" id="ja-gcs">Mes statistiques</button><button type="button" class="ha" id="ja-gcf">Retour à la salle</button></div></div>';
  $("#ja-gcf").onclick = fin; $("#ja-gcs").onclick = () => { fin(); statistiques(); }; clavier = e => { if (e.key === "Escape") fin(); }; z.scrollTop = 0; $("#ja-gcf").focus({ preventScroll: true });
}
$("#ja-gc").onclick = grandChelem;
// Le mur de bornes (stats.js) : brevets, records et relevés du joueur ; lancer une borne depuis le mur l'amène d'abord de face.
async function statistiques() {
  const b = $("#ja-st"); if (partie || b.disabled) return; b.disabled = true;
  try { await script("PharmacoArcadeStats", "arcade/stats.js"); } catch (e) { b.textContent = "Statistiques indisponibles : réessayez"; b.disabled = false; return; }
  b.textContent = "Mes statistiques"; b.disabled = false; if (absent() || partie) return;
  PharmacoArcadeStats.ouvrir({ scores, jeux: JEUX, fermer: () => b.focus({ preventScroll: true }), jouer: n => { tb = null; pos = but = L.findIndex(g => g.n === n); dessiner(); encadre(); jouer(); } });
}
$("#ja-st").onclick = statistiques;
// Coupes et championnat (coupe.js) : la salle prête son écran, ses jeux et son palmarès ; une épreuve ne compte ni au palmarès de la borne ni à ses brevets.
async function coupes(circuit) {
  const b = $("#ja-cp"); if (partie || vient || b.disabled) return; b.disabled = true; let ok = true;
  try { await Promise.all([script("PharmacoCoupes", "arcade/coupe.js"), script("PharmacoRegles", "arcade/regles.js"), mise(), document.getElementById("cp-css") || new Promise(f => { const l = document.createElement("link"); l.id = "cp-css"; l.rel = "stylesheet"; l.href = "arcade/coupe.css"; l.onload = l.onerror = f; document.head.append(l); })]); } catch (e) { ok = false; }
  b.disabled = false; if (partie || absent()) return; if (!ok) { b.textContent = "Indisponible : réessayez"; setTimeout(() => (b.textContent = "Coupes et championnat"), 2600); return; }
  partie = { cp: 1 }; musique();
  PharmacoCoupes.ouvrir(Object.assign(preter(), { lire: scores.coupes, garder: scores.garderCoupes, equipe: scores.commun() ? scores.championnat : null, circuit: typeof circuit === "number" ? circuit : null,
    inscrire: (g, total, c, med) => { partie = null; resultat(Object.assign(g, { rejouer: () => coupes(c - 1) }), total, c, med); } }));
}
// Ce que la salle prête aux coupes et aux tournois (tournois.js) : son écran, ses jeux, et le lanceur d'une épreuve isolée.
const preter = () => ({ z: $("#ja-hs"), jeux: window.PharmacoArcadeTous || JEUX, ouvre: n => { const d = JOUR ? window.PharmacoArcadeDate(n) : ""; return d > JOUR ? d : ""; }, h, sym, calme, prudent, charger, moteur: g => PharmacoArcadeNiveaux[g.n], atteint, fermer, disque: k => disque(MD[4 - k]), clavier: f => { clavier = f; },
    lancer: (g, n, o, fin) => { partie = { g, n, total: 0, memoire: {}, stats: {}, t: 0, elan: o.elan, titre: o.titre, dire: o.dire, coupe: fin, suite: true }; const moi = partie, x = o.titre.match(/\d+/); sonner("preparer", g.n, n); leverRideau(0, h(g.t), () => { if (partie !== moi) return; g.n === "pharmadoku" ? enquete() : niveau(); }, x && x[0]); } });
async function epreuves(f) {
  if (partie || vient) return; partie = { cp: 1 }; try { await Promise.all([script("PharmacoRegles", "arcade/regles.js"), mise()]); } catch (e) { partie = null; return; }
  if (absent()) { partie = null; return; } musique(); f(preter());
}
$("#ja-cp").onclick = () => coupes();
addEventListener("pharmaco-joueur", () => { regle(); if (!partie) rafraichir(); if (retenu && scores.joueur() && !partie) { const r = retenu; retenu = null; location.hash = "#arcade"; setTimeout(() => resultat(r.g, r.score, r.niv, r.med), 80); } });
document.addEventListener("keydown", e => { if (clavier && !e.ctrlKey && !e.metaKey && !e.altKey) clavier(e); });

taille(); dessiner(); rafraichir(); etait = absent(); if (!etait) io.observe(s);
// module.js : amener une borne de face (d'un tour de vortex si « tour »), suivre la borne de face, ouvrir les statistiques.
return {
  aller: (n, tour) => { const i = L.findIndex(g => g.n === n); if (i < 0 || partie || mod(Math.round(but), N) === i) return; if (tour && !calme) { tb = null; but = i; vortex(2, 1900, .8, true); } else { tb = null; aller(i); } }, // un tour en cours s'efface devant la borne demandée
  suivre: f => { suivi = f; const g = L[mod(Math.round(but), N)]; f(g.n, g === SOUVENIR); }, statistiques, epreuves, retro: L.includes(SOUVENIR), rafraichir,
};
};
