{
const $ = s => document.querySelector(s), calme = matchMedia("(prefers-reduced-motion:reduce)").matches;
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const borne = (x, a, b) => Math.max(a, Math.min(b, x)), fr = n => Number(n).toLocaleString("fr-FR");
const TEINTES = ["#EC7739", "#ECD567", "#E5B4D9", "#7FC8E8", "#B9A6F0"];
const CADENAS = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 9V6.5a4 4 0 0 1 8 0V9" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="3.5" y="9" width="13" height="9.5" rx="2.5" fill="currentColor"/></svg>';
// Spirale et traînées : dessins repris tels quels de vote-carrousel.js.
const SPIRALE = '<svg viewBox="-100 -100 200 200" aria-hidden="true">' + Array.from({ length: 6 }, (_, b) => { const pt = (t, k) => { const r = 9 + 88 * t, a = b * Math.PI / 3 + 3.5 * Math.pow(t, .7) + k * (1 - t * .5); return (r * Math.cos(a)).toFixed(1) + " " + (r * Math.sin(a)).toFixed(1); }, T = Array.from({ length: 17 }, (_, i) => i / 16); return '<path d="M' + T.map(t => pt(t, 0)).join("L") + "L" + T.reverse().map(t => pt(t, .3 * Math.sin(Math.PI * t) + .03)).join("L") + 'Z" fill="' + ["#FFE27A", "#A488FF", "#F2A9DF"][b % 3] + '" fill-opacity=".9"/>'; }).join("") + "</svg>";
const COMETE = '<svg viewBox="-100 -100 200 200" aria-hidden="true" fill="none">' + [["#FFE27A", 0], ["#F2A9DF", Math.PI]].map(([k, a0]) => Array.from({ length: 12 }, (_, i) => { const a = a0 + i * .19, b = a + .192, pt = z => (92 * Math.cos(z)).toFixed(1) + " " + (92 * Math.sin(z)).toFixed(1); return '<path d="M' + pt(a) + "A92 92 0 0 1 " + pt(b) + '" stroke="' + k + '" stroke-width="' + (8 - i * .55).toFixed(1) + '" stroke-opacity="' + (.95 * Math.pow(1 - i / 12, 1.3)).toFixed(2) + '"/>'; }).join("")).join("") + "</svg>";
// Les deux jeux de la finale du 25 ne sont pas parus : ni nom, ni image.
const L = JEUX.concat([1, 2].map(i => ({ t: "Finale, jeu " + i, p: "Sous scellé : la porte du 25 n'est pas encore parue.", clos: true })));
const N = L.length, PAS = 360 / N, mod = (a, n) => ((a % n) + n) % n;

// Tableaux des scores : cinq lignes par jeu, sur le score brut. Départ fictif, tiré du plafond de chaque jeu (api/enigme.js).
const PLAFOND = { bowling: 300, flipper: 20000, tennis: 10099, labyrinthe: 1000, pastilles: 3000, penalty: 1500, etageres: 900, basket: 400, volley: 10099, haies: 4400, twirling: 600, tour: 6500, seringue: 1800, minigolf: 2000, halterophilie: 4500, handball: 8000, velo: 6000, biathlon: 4500, natation: 3000 };
const NB = 5, siens = lire("mq2-scores", {});
const table = n => ["ZAC", "PUI", "BPP", "DCI", "LOT"].map((i, k) => ({ i, s: Math.round(PLAFOND[n] * [.3, .22, .15, .09, .04][k]) })).concat(siens[n] || []).sort((a, b) => b.s - a.s || (b.t || 0) - (a.t || 0)).slice(0, NB);

const sym = g => '<svg class="sy" viewBox="0 0 24 24" aria-hidden="true">' + (g.d || '<path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="4.500" y="11" width="15" height="10" rx="2.500" fill="#FFFBF2"/>') + "</svg>";
const lignes = g => "<b>Meilleurs scores</b>" + table(g.n).map((x, k) => "<span><i>" + (k + 1) + "</i><i>" + x.i + "</i><i>" + fr(x.s) + "</i></span>").join("");
const ecran = g => g.clos ? '<div class="scel">' + CADENAS + "Sous scellé</div>" : '<img alt="" draggable="false" src="ecrans/' + g.n + '.webp"><div class="hs">' + lignes(g) + "</div>";
const piece = g => '<div class="co cg"><i>' + sym(g) + '</i></div><div class="co cd"><i>' + sym(g) + '</i></div><div class="do"></div><div class="to"></div><div class="ec"><div>' + ecran(g) + '</div></div><div class="fr"><b>' + g.t + '</b></div><div class="pu"><i class="ma"></i><i class="p1"></i><i class="p2"></i><i class="p3"></i></div><div class="ba"><div class="mo">' + sym(g) + '</div><div class="fe"></div></div><div class="om"></div>';

$("#scene").innerHTML = '<div class="sc sA" tabindex="0" role="group" aria-roledescription="carrousel" aria-label="Jeux : flèches pour tourner, Entrée pour jouer"><div class="sol"></div><div class="neon">Salle des Pharmacogames</div><div class="m"><i class="sp">' + SPIRALE + '</i><i class="cm">' + COMETE + "</i></div></div>";
const s = $(".sc"), m = $(".m"), sp = $(".sp"), cm = $(".cm");
m.style.transformStyle = "flat";
const pieces = L.map((g, i) => { const e = document.createElement("div"); e.className = "it bo"; e.style.setProperty("--k", TEINTES[i % 5]); e.innerHTML = piece(g); e.dataset.i = i; m.append(e); const c = e.children; e._ = { cg: c[0], cd: c[1], do: c[2], to: c[3], av: [c[4], c[5], c[6], c[7]], om: c[8], hs: e.querySelector(".hs"), vus: {} }; return e; });

let w = 1, r = 1, P = 1, Y = 0, recul = 0, pos = lire("mq-pos", 4), but = pos, raf = 0, vu = -1, dernier = 0, prise = null, tb = null;
function taille() {
  const l = s.clientWidth, h = s.clientHeight; w = Math.min(l * .47, (h - 92) / 2.02, 210); r = w * (l < 600 ? 1.2 : 1.36) / 2 / Math.tan(Math.PI / N); P = w * 7;
  m.style.fontSize = w / 10 + "px"; const o = h * .42; m.style.top = o + "px"; Y = h - w * 1.9 - 26 - o;
  recul = Math.max(w * 2, 2 * r * P / (l * 1.02) - P - r, (1.23 * r + 1.5 * w) * P / (h * .76) - P - r); // en plein vortex, on recule jusqu'à voir tout l'anneau
}
const montre = (e, k, el, oui) => { if (e._.vus[k] !== oui) { e._.vus[k] = oui; el.style.display = oui ? "" : "none"; } };
function dessiner() {
  const e0 = tb ? tb.e : 0, a0 = tb ? tb.a : 0, H = w * 1.9, incl = e0 * 38;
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
  const i = mod(Math.round(but), N), g = L[i], cache = Boolean(tb && tb.secret); $("#nom").classList.toggle("att", cache); $("#ph").style.visibility = $("#sco").style.visibility = cache ? "hidden" : ""; if (cache) { vu = -1; return; }
  if (i === vu) return; vu = i;
  $("#nom").textContent = g.t; $("#ph").textContent = g.p; $("#jouer").disabled = Boolean(g.clos); $("#jouer").textContent = g.clos ? "Pas encore" : "Jouer";
  if (g.clos) $("#sco").textContent = "Nom caché dans cette maquette"; else { const [x] = table(g.n); $("#sco").textContent = "Record à battre : " + fr(x.s) + ", par " + x.i; }
}
const poser = () => { pos = but = mod(but, N); garder("mq-pos", pos); };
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
  const de = pos; but = Math.round(pos) + sens * (N * 3 + 1 + Math.floor(Math.random() * (N - 1))); while (L[mod(but, N)].clos) but += sens;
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
$("#prec").onclick = () => aller(Math.round(but) - 1); $("#suiv").onclick = () => aller(Math.round(but) + 1);
$("#hasard").onclick = () => { if (tb) return hater(); const i = mod(Math.round(but), N); let j; do j = Math.floor(Math.random() * JEUX.length); while (j === i); but = j; vortex(2, 2300, .8, true); };
$("#jouer").onclick = () => jouer();
const plein = () => document.documentElement.classList.contains("eg-plein");
const ro = new ResizeObserver(() => { if (!plein()) { taille(); dessiner(); } }); ro.observe(s);
// Vortex d'ouverture : quand la salle est vraiment devant le joueur, une fois.
const io = new IntersectionObserver(x => { if (x.some(y => y.isIntersecting)) { io.disconnect(); if (!prise && !stop && pos === but) vortex(5, 2900, 1, false); } }, { threshold: .6 }); 
// Mode démonstration : l'écran de la borne de face alterne entre le jeu et son tableau.
let tour = 0; setInterval(() => { if (document.hidden || tb || prise || plein()) return; tour++; pieces.forEach((e, i) => e._.hs && e._.hs.classList.toggle("vu", i === mod(Math.round(pos), N) && tour % 2 === 1)); }, 3500);

// Musique : même fichier, même volume, même façon d'éveiller le son que la centrifugeuse. Elle se tait pendant une partie.
const mus = { pos: 0 }; let veut = lire("mq-son", 1) === 1;
const eveille = () => Boolean(mus.ctx && mus.ctx.state === "running");
const HP = on => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" fill="currentColor"/>' + (on ? '<path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>') + "</svg>";
const bouton = () => { const on = veut && eveille(), b = $("#son"); b.innerHTML = HP(on); b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-label", on ? "Couper la musique" : "Jouer la musique"); };
function eveiller() {
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const neuf = !mus.ctx;
    if (neuf) { mus.ctx = new A(); mus.gain = mus.ctx.createGain(); mus.gain.gain.value = .3; mus.gain.connect(mus.ctx.destination); mus.ctx.onstatechange = () => { bouton(); musique(); }; }
    if (neuf || !eveille()) { mus.ctx.resume()?.catch?.(() => {}); const x = mus.ctx.createBufferSource(); x.buffer = mus.ctx.createBuffer(1, 1, 22050); x.connect(mus.ctx.destination); x.start(0); }
  } catch (e) {}
}
function musique() {
  const oui = veut && mus.ctx && !document.hidden && !plein();
  if (oui && !mus.charge) mus.charge = fetch("audio/vote-centrifugeuse.mp3").then(x => { if (!x.ok) throw 0; return x.arrayBuffer(); }).then(a => new Promise((ok, ko) => mus.ctx.decodeAudioData(a, ok, ko))).then(b => { mus.buf = b; musique(); }).catch(() => { mus.charge = null; });
  if (oui && mus.buf && !mus.src && eveille()) { const x = mus.ctx.createBufferSource(); x.buffer = mus.buf; x.loop = true; x.connect(mus.gain); x.start(0, mus.pos); mus.t0 = mus.ctx.currentTime - mus.pos; mus.src = x; }
  if (!oui && mus.src) { mus.pos = (mus.ctx.currentTime - mus.t0) % mus.buf.duration; mus.src.stop(); mus.src.disconnect(); mus.src = null; }
}
$("#son").onclick = () => { veut = !(veut && eveille()); garder("mq-son", veut ? 1 : 2); if (veut) eveiller(); bouton(); musique(); };
["pointerup", "touchend", "click", "keydown"].forEach(y => document.addEventListener(y, e => { if (!veut || e.target.closest?.("#son")) return; eveiller(); musique(); }, { capture: true, passive: true }));
document.addEventListener("visibilitychange", musique); bouton();

// Partie : le vrai jeu (jeux.js), sans aucun appel au site.
let stop = null;
const fermer = () => { document.documentElement.classList.remove("eg-plein"); $("#zone").innerHTML = ""; $("#zone").removeAttribute("style"); stop = null; dispatchEvent(new Event("resize")); taille(); dessiner(); s.focus({ preventScroll: true }); };
function jouer() {
  if (tb && tb.secret) return hater(); const g = L[mod(Math.round(but), N)]; if (g.clos || stop) return; if (tb) { tb = null; poser(); dessiner(); }
  document.documentElement.classList.add("eg-plein"); musique();
  stop = PharmacoJeux[g.n]($("#zone"), { fiche: true, titre: g.t, onFin: (note, bilan, brut) => { fermer(); resultat(g, Math.max(0, Math.round(brut) || 0)); } });
}
$("#quit").onclick = () => { if (stop) stop(); fermer(); musique(); };

// Fin de partie, comme sur une borne : le score, les initiales s'il entre au tableau, puis le tableau.
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"; let clavier = null;
function resultat(g, score) {
  const T = table(g.n), rang = T.filter(x => x.s > score).length + 1, entre = score > 0 && rang <= NB, z = $("#hs"); z.classList.add("vu"); document.documentElement.style.overflow = "hidden";
  const tete = "<h2>" + g.t + '</h2><p class="gr">' + fr(score) + "</p>";
  if (!entre) return tableau(g, tete + '<p class="rg">' + (score ? "Il fallait dépasser " + fr(T[NB - 1].s) + " pour entrer au tableau" : "Aucun point cette fois") + "</p>", null);
  const I = [...lire("mq2-ini", "AAA")].map(c => Math.max(0, ABC.indexOf(c))); let ici = 0;
  z.innerHTML = "<div>" + tete + '<p class="rg">' + (rang === 1 ? "Nouveau record !" : rang + "e au tableau !") + ' Entrez vos initiales</p><div class="ini">' + I.map((_, k) => '<div data-k="' + k + '"><button type="button" data-d="1" aria-label="Lettre suivante">▲</button><output></output><button type="button" data-d="-1" aria-label="Lettre précédente">▼</button></div>').join("") + '</div><div class="go"><button type="button" id="ok">Valider</button></div></div>';
  const maj = () => z.querySelectorAll(".ini>div").forEach((e, k) => { e.classList.toggle("ac", k === ici); e.querySelector("output").textContent = ABC[I[k]]; });
  z.querySelectorAll(".ini button").forEach(b => b.onclick = () => { ici = +b.parentNode.dataset.k; I[ici] = mod(I[ici] + +b.dataset.d, ABC.length); maj(); });
  const valider = () => { clavier = null; const i = I.map(x => ABC[x]).join(""), t = Date.now(); garder("mq2-ini", i); siens[g.n] = (siens[g.n] || []).concat({ i, s: score, t }).sort((a, b) => b.s - a.s).slice(0, NB); garder("mq2-scores", siens); const e = pieces[L.indexOf(g)]._.hs; e.innerHTML = lignes(g); tableau(g, tete, t); };
  $("#ok").onclick = valider;
  clavier = e => { const c = e.key.toUpperCase(), d = { ArrowUp: 1, ArrowDown: -1 }[e.key]; if (c.length === 1 && ABC.includes(c)) { I[ici] = ABC.indexOf(c); ici = Math.min(2, ici + 1); } else if (d) I[ici] = mod(I[ici] + d, ABC.length); else if (e.key === "ArrowLeft" || e.key === "Backspace") ici = Math.max(0, ici - 1); else if (e.key === "ArrowRight") ici = Math.min(2, ici + 1); else if (e.key === "Enter" && !e.target.closest(".ini button")) { e.preventDefault(); return valider(); } else return; e.preventDefault(); maj(); };
  maj(); $("#ok").focus({ preventScroll: true });
}
function tableau(g, tete, t) {
  const z = $("#hs"), sortir = () => { clavier = null; z.classList.remove("vu"); z.innerHTML = ""; document.documentElement.style.overflow = ""; vu = -1; encadre(); musique(); s.focus({ preventScroll: true }); };
  z.innerHTML = "<div>" + tete + "<ol>" + table(g.n).map((x, k) => '<li class="' + (t && x.t === t ? "moi" : "") + '"><span>' + (k + 1) + "</span><span>" + x.i + "</span><span>" + fr(x.s) + "</span></li>").join("") + '</ol><div class="go"><button type="button" id="re">Rejouer</button><button type="button" class="ha" id="sortir">Retour à la salle</button></div></div>';
  $("#re").onclick = () => { sortir(); jouer(); }; $("#sortir").onclick = sortir; clavier = e => { if (e.key === "Escape") sortir(); }; $("#re").focus({ preventScroll: true });
}
document.addEventListener("keydown", e => { if (clavier && !e.ctrlKey && !e.metaKey && !e.altKey) clavier(e); });

// Questions
const Q = [
  ["score", "Qui voit les scores ?", "Une borne vit de la rivalité. Mais un tableau commun demande une nouvelle action du serveur, à faire par l'orchestration.", ["Un tableau commun à tous les joueurs", "Un tableau par appareil"], ["Séparé du concours, qui ne bouge pas.", "Prêt sans serveur, mais chacun joue contre lui-même."]],
  ["jeux", "Quels jeux dedans ?", "", ["Les 21 jeux d'adresse seuls", "Avec le Pharmadoku"], ["Tous ont un score, donc un tableau.", "Il n'a pas de score : sa borne resterait sans tableau."]],
  ["date", "À partir de quand ?", "Des tentatives classées restent jouables jusqu'au 30 décembre, et jusqu'au 4 janvier pour la finale. Ouvrir plus tôt donnerait un entraînement illimité.", ["Le 5 janvier, tout d'un coup", "Le 31 décembre, la finale le 5"], ["Avec la remise des prix.", "Les 19 premiers jeux n'ont alors plus rien en jeu."]],
  ["lieu", "Où la trouver ?", "", ["En haut de la page Pharmacogames", "Une fenêtre ouverte depuis l'accueil", "Une nouvelle page, avec son bouton de menu"], ["Calendrier replié dessous, et une affiche sur l'accueil y mène.", "Plus visible, mais sans adresse à partager.", "Demande de toucher au menu : à voir avec l'orchestration."]],
  ["acces", "Qui peut y jouer ?", "", ["Tout visiteur, mais seuls les joueurs connectés entrent au tableau", "Les joueurs connectés seulement"], ["Les familles essaient, le tableau reste entre vous.", "Comme aujourd'hui pour les portes closes."]],
];
const rep = lire("mq2-rep", {});
$("#f").innerHTML = Q.map(([id, t, x, o, d]) => "<fieldset><legend>" + t + "</legend>" + (x ? "<p>" + x + "</p>" : "") + '<div class="op">' + o.map((l, i) => '<label><input type="radio" name="' + id + '" id="' + id + i + '" value="' + i + '"' + ((rep[id] || 0) == i ? " checked" : "") + "><span>" + l + (i ? "" : " (recommandé)") + "<small>" + d[i] + "</small></span></label>").join("") + "</div></fieldset>").join("");
$("#rem").value = rep.rem || "";
const noter = () => { Q.forEach(([id]) => { rep[id] = +document.querySelector('[name="' + id + '"]:checked').value; }); rep.rem = $("#rem").value; garder("mq2-rep", rep); };
$("#f").onchange = noter; $("#rem").oninput = noter;
$("#copier").onclick = async () => {
  noter(); const t = "Salle d'arcade des Pharmacogames, mes réponses\n" + Q.map(([id, q, , o]) => "- " + q + " " + o[rep[id]]).join("\n") + (rep.rem.trim() ? "\n- Remarque : " + rep.rem.trim() : "");
  const z = $("#txt"); z.textContent = t; z.hidden = false;
  try { await navigator.clipboard.writeText(t); $("#dit").textContent = "Copié. Collez-le dans la conversation."; } catch (e) { $("#dit").textContent = "La copie est refusée ici : sélectionnez le texte ci-dessous."; }
};
taille(); dessiner(); encadre(); io.observe(s);
}
