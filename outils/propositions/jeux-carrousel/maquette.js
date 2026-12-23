{
const $ = s => document.querySelector(s), calme = matchMedia("(prefers-reduced-motion:reduce)").matches;
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
const garder = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const TEINTES = ["#EC7739", "#ECD567", "#E5B4D9", "#7FC8E8", "#B9A6F0"];
const CADENAS = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 9V6.5a4 4 0 0 1 8 0V9" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="3.5" y="9" width="13" height="9.5" rx="2.5" fill="currentColor"/></svg>';
// Les deux jeux de la finale du 25 ne sont pas parus : ni nom, ni image.
const L = JEUX.concat([1, 2].map(i => ({ t: "Finale, jeu " + i, p: "Sous scellé : la porte du 25 n'est pas encore parue.", s: "", clos: true })));
const N = L.length, mod = (a, n) => ((a % n) + n) % n, ecart = i => mod(i - pos + N / 2, N) - N / 2;
const meilleurs = lire("mq-scores", {});
const sym = g => '<svg class="sy" viewBox="0 0 24 24" aria-hidden="true">' + (g.d || '<path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="4.500" y="11" width="15" height="10" rx="2.500" fill="#FFFBF2"/>') + "</svg>";
const ecran = g => g.clos ? '<div class="scel">' + CADENAS + "Sous scellé</div>" : '<img alt="" draggable="false" src="ecrans/' + g.n + '.webp">';
const interp = (T, d) => { const a = Math.abs(d), i = Math.min(T.length - 2, Math.floor(a)); return Math.sign(d) * (T[i] + (T[i + 1] - T[i]) * Math.min(1, a - i)); };

// Chaque forme : son décor, sa pièce, sa mise en place. `d` : distance au jeu de face, en jeux.
const FORMES = {
  A: { axe: "x", pas: .85,
    decor: () => '<div class="sol"></div><div class="neon">Salle des Pharmacogames</div><div class="m" style="transform-style:flat"></div>',
    piece: g => '<div class="co cg"><i>' + sym(g) + '</i></div><div class="co cd"><i>' + sym(g) + '</i></div><div class="ec"><div>' + ecran(g) + '</div></div><div class="fr"><b>' + g.t + '</b></div><div class="pu"><i class="ma"></i><i class="p1"></i><i class="p2"></i><i class="p3"></i></div><div class="ba"><div class="mo">' + sym(g) + '</div><div class="fe"></div></div><div class="om"></div>', cl: "bo",
    taille(s, m) { const w = Math.min(s.clientWidth * .47, (s.clientHeight - 92) / 2.02, 210); this.w = w; this.r = w * (s.clientWidth < 600 ? 1.2 : 1.36) / 2 / Math.tan(Math.PI / N); m.style.fontSize = w / 10 + "px"; const o = s.clientHeight * .42; m.style.top = o + "px"; this.y = s.clientHeight - w * 1.9 - 26 - o; },
    poser(e, d) { const a = d * 360 / N, v = Math.abs(d) < 4.6; e.style.visibility = v ? "" : "hidden"; if (!v) return; const p = Math.max(0, 1 - Math.abs(d)); e.style.zIndex = 50 - Math.round(Math.abs(d) * 4);
      // Une perspective par borne et un ordre explicite : le tri des plans entre voisines n'est pas laissé au navigateur.
      e.style.transform = "perspective(" + this.w * 7 + "px) translate3d(0," + this.y + "px," + -this.r + "px) rotateY(" + a.toFixed(2) + "deg) translateZ(" + (this.r + p * this.w * .22).toFixed(1) + "px)"; e._o.style.opacity = Math.min(.72, Math.abs(d) * .3).toFixed(2);
      // Flanc tourné vers l'extérieur : jamais visible, il n'est pas dessiné (moins de plans, et pas de chevauchement).
      e.children[0].style.display = d > .02 ? "" : "none"; e.children[1].style.display = d < -.02 ? "" : "none"; } },
  B: { axe: "x", pas: .8,
    decor() { let r = "", f = ""; for (let i = 0; i < 12; i++) { const c = i % 2 ? "#FFFBF2" : "#EC7739", x = 20 + i * 30; r += '<path d="M200 8L' + x + " 74H" + (x + 30) + 'z" fill="' + c + '"/>'; f += '<path d="M' + x + " 74h30v12a15 13 0 0 1-30 0z\" fill=\"" + c + '" stroke="#26076D" stroke-width="3"/><circle cx="' + (x + 15) + '" cy="74" r="4" fill="#FFF3B8"/>'; }
      return '<div class="et"></div><svg class="pl" viewBox="0 0 400 90"><path d="M10 38v16a190 34 0 0 0 380 0V38z" fill="#26076D"/><ellipse cx="200" cy="38" rx="190" ry="34" fill="#ECD567" stroke="#26076D" stroke-width="4"/><ellipse cx="200" cy="36" rx="150" ry="24" fill="#EC7739"/></svg><div class="fut"></div><div class="m" style="transform-style:flat"></div><svg class="tt" viewBox="0 -14 400 124"><path d="M200-12v22" stroke="#26076D" stroke-width="4"/><path d="M200-12l26 7-26 7z" fill="#ECD567" stroke="#26076D" stroke-width="2"/><g stroke="#26076D" stroke-width="2" stroke-linejoin="round">' + r + "</g>" + f + "</svg>"; },
    piece: g => '<div class="ba"></div><div class="ro"><div>' + ecran(g) + '</div></div><div class="no">' + g.t + '</div><div class="om"></div>', cl: "na",
    A: [0, 47, 82, 112, 138, 160, 180],
    taille(s, m) { const l = Math.min(s.clientWidth, 720), h = s.clientHeight; const t = Math.min(l * 1.04, h * 1.2); this.h = h; this.t = 14 + t * .25; this.w = Math.min(l * .37, (h * .86 - this.t) / 1.3, 190); this.R = Math.min(l * .42, t * .46); m.style.fontSize = this.w / 10 + "px"; m.style.top = 0; m.style.setProperty("--pb", -(h * .09 + 24) + "px"); const q = $(".tt"), p = $(".pl"), u = $(".fut"); q.style.width = t + "px"; q.style.top = "10px"; p.style.width = t * .98 + "px"; p.style.bottom = Math.max(6, 46 - l * .06) + "px"; u.style.cssText = "width:" + this.w * .5 + "px;top:" + this.t + "px;height:" + (h * .84 - this.t) + "px"; },
    poser(e, d) { const v = Math.abs(d) < 6; e.style.visibility = v ? "" : "hidden"; if (!v) return; const a = interp(this.A, d) * Math.PI / 180, z = Math.cos(a), k = .72 + .28 * z, x = this.R * Math.sin(a), y = this.t + this.h * .055 + z * this.h * .045 + (calme ? 0 : Math.sin((d + pos) * Math.PI * .5 + d * .9 + pos * .9) * this.h * .02 * (1 - Math.max(0, 1 - Math.abs(d)))); e.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" + k.toFixed(3) + ")"; e.style.zIndex = Math.round(100 + z * 90); e._o.style.opacity = ((1 - z) * .36).toFixed(2); } },
  C: { axe: "y", pas: .9,
    decor: () => '<div class="arm"><header>Stockage rotatif des jeux<span><i></i><i></i><i></i></span></header><div class="baie"><div class="m"></div></div></div>',
    piece: g => '<div class="im">' + ecran(g) + "</div><b>" + g.t + '</b><div class="jt">' + sym(g) + '</div><div class="om"></div>', cl: "pt",
    taille(s, m) { const b = $(".baie"), em = Math.min(b.clientWidth * .92 / 32, 13.5); this.w = em * 11.8; this.r = this.w / 2 / Math.tan(Math.PI / 11); m.style.fontSize = em + "px"; m.style.top = b.clientHeight / 2 + "px"; b.style.perspective = "900px"; b.style.perspectiveOrigin = "50% 50%"; },
    poser(e, d) { const v = Math.abs(d) < 3; e.style.visibility = v ? "" : "hidden"; if (!v) return; e.style.transform = "translateZ(" + -this.r + "px) rotateX(" + (-d * 360 / 11).toFixed(2) + "deg) translateZ(" + this.r + "px)"; e._o.style.opacity = Math.min(.7, Math.abs(d) * .4).toFixed(2); } },
};

let forme = lire("mq-forme", "A"), F, s, pieces = [], pos = lire("mq-pos", 4), but = pos, raf = 0, vu = -1, dernier = 0, prise = null;
const face = () => mod(Math.round(pos), N);
function encadre() {
  const i = mod(Math.round(but), N), g = L[i]; if (i === vu) return; vu = i;
  const m = meilleurs[g.n];
  $("#nom").textContent = g.t; $("#ph").textContent = g.p;
  $("#sco").textContent = g.clos ? "Nom caché dans cette maquette" : m ? "Votre meilleur score ici : " + m.note + " sur 10" : "Format : " + g.s;
  $("#jouer").disabled = !!g.clos; $("#jouer").textContent = g.clos ? "Pas encore" : m ? "Rejouer" : "Jouer";
}
function dessiner() { pieces.forEach((e, i) => F.poser(e, ecart(i))); }
function image(t) {
  raf = 0; const dt = Math.min(.05, (t - dernier) / 1000 || .016); dernier = t;
  if (!prise) { const d = but - pos; pos += d * (1 - Math.exp(-dt * 6.5)); if (Math.abs(but - pos) < .002) pos = but; }
  dessiner(); if (!prise && pos !== but) raf = requestAnimationFrame(image); else if (!prise) { pos = but = mod(but, N); garder("mq-pos", pos); }
}
const animer = () => { if (!raf) { dernier = performance.now(); raf = requestAnimationFrame(image); } };
function aller(p) { but = p; if (calme) { pos = but = mod(but, N); dessiner(); garder("mq-pos", pos); } else animer(); encadre(); }
const vers = i => aller(Math.round(pos) + Math.round(mod(i - Math.round(pos) + N / 2, N) - N / 2));

function monter(f) {
  forme = f; F = FORMES[f]; garder("mq-forme", f); pos = but = mod(Math.round(but), N);
  document.querySelectorAll(".ong button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.f === f)));
  $("#scene").innerHTML = '<div class="sc s' + f + '" tabindex="0" role="group" aria-roledescription="carrousel" aria-label="Jeux : flèches pour tourner, Entrée pour jouer">' + F.decor() + "</div>";
  s = $(".sc"); const m = $(".m");
  pieces = L.map((g, i) => { const e = document.createElement("div"); e.className = "it " + F.cl; e.style.setProperty("--k", TEINTES[i % 5]); e.innerHTML = F.piece(g); e._o = e.querySelector(".om"); e.dataset.i = i; m.append(e); return e; });
  F.taille(s, m); dessiner(); vu = -1; encadre();
  $("#prec").textContent = F.axe === "y" ? "▲" : "‹"; $("#suiv").textContent = F.axe === "y" ? "▼" : "›";
  s.addEventListener("pointerdown", e => { if (e.button) return; prise = { id: e.pointerId, x: e.clientX, y: e.clientY, pos, t: e.timeStamp, h: [[e.timeStamp, pos]], bouge: false, i: e.target.closest(".it")?.dataset.i }; });
  s.addEventListener("keydown", e => { const k = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key]; if (k) { e.preventDefault(); aller(Math.round(but) + k); } else if (e.key === "Enter") { e.preventDefault(); jouer(); } });
}
addEventListener("pointermove", e => {
  if (!prise || e.pointerId !== prise.id) return;
  const d = F.axe === "y" ? e.clientY - prise.y : e.clientX - prise.x;
  if (!prise.bouge) { if (Math.abs(d) < 7) return; prise.bouge = true; try { s.setPointerCapture(e.pointerId); } catch (x) {} s.classList.add("prise"); }
  pos = prise.pos - d / (F.w * F.pas); prise.h.push([e.timeStamp, pos]); if (prise.h.length > 6) prise.h.shift(); but = pos; encadre(); animer();
});
function lacher(e) {
  if (!prise || e.pointerId !== prise.id) return; const p = prise; prise = null; s.classList.remove("prise");
  if (!p.bouge) { if (e.type === "pointerup" && p.i !== undefined) { if (+p.i === face()) jouer(); else vers(+p.i); } return; }
  const [t0, p0] = p.h[0], v = (pos - p0) / Math.max(16, e.timeStamp - t0) * 1000; // jeux par seconde
  aller(Math.round(pos + Math.max(-9, Math.min(9, v * .32))));
}
addEventListener("pointerup", lacher); addEventListener("pointercancel", lacher);
$("#prec").onclick = () => aller(Math.round(but) - 1); $("#suiv").onclick = () => aller(Math.round(but) + 1);
$("#hasard").onclick = () => aller(Math.round(pos) + N + 1 + mod(Math.floor(Math.random() * JEUX.length) - Math.round(pos) - 1, N));
$("#jouer").onclick = () => jouer();
document.querySelectorAll(".ong button").forEach(b => b.onclick = () => monter(b.dataset.f));
const ro = new ResizeObserver(() => { if (s && !document.documentElement.classList.contains("eg-plein")) { F.taille(s, $(".m")); dessiner(); } }); ro.observe($("#scene"));

// Partie : le vrai jeu (jeux.js), sans aucun appel au site.
let stop = null;
const fermer = () => { document.documentElement.classList.remove("eg-plein"); $("#zone").innerHTML = ""; $("#zone").removeAttribute("style"); stop = null; dispatchEvent(new Event("resize")); s.focus({ preventScroll: true }); };
function jouer() {
  const g = L[mod(Math.round(but), N)]; if (g.clos || stop) return;
  document.documentElement.classList.add("eg-plein");
  stop = PharmacoJeux[g.n]($("#zone"), { fiche: true, titre: g.t, onFin: (note, bilan, brut) => {
    fermer(); const m = meilleurs[g.n], mieux = !m || brut > m.brut; if (mieux) { meilleurs[g.n] = { note, brut }; garder("mq-scores", meilleurs); }
    vu = -1; encadre(); $("#sco").textContent = (mieux ? "Nouveau meilleur score : " : "Cette partie : ") + note + " sur 10" + (mieux ? "" : ", meilleur : " + m.note);
  } });
}
$("#quit").onclick = () => { if (stop) stop(); fermer(); };

// Questions
const Q = [
  ["forme", "Quelle forme ?", "", ["A. Bornes d'arcade", "B. Manège", "C. Armoire rotative"], ["La plus parlante, fidèle à l'esprit arcade.", "La plus festive.", "La plus métier."]],
  ["jeux", "Quels jeux dedans ?", "Un jeu d'adresse se rejoue sans fin. Une grille de Pharmadoku ou un air déjà trouvés n'ont plus de surprise.", ["Les 21 jeux d'adresse seuls", "Avec le Pharmadoku", "Avec le Pharmadoku et le blind test"], ["Un score à battre à chaque partie.", "Possible sans serveur, dans un second temps.", "Les airs viennent du serveur : à faire par l'orchestration."]],
  ["date", "À partir de quand ?", "Des tentatives classées restent jouables jusqu'au 30 décembre, et jusqu'au 4 janvier pour la finale. Ouvrir plus tôt donnerait un entraînement illimité à ceux qui ne les ont pas encore jouées.", ["Le 5 janvier, tout d'un coup", "Le 31 décembre, la finale le 5", "Dès maintenant, jeu par jeu"], ["Avec la remise des prix, sans effet sur le concours.", "Les 19 premiers jeux n'ont alors plus rien en jeu.", "Seulement les jeux où le joueur a fini ses tentatives."]],
  ["lieu", "Où le trouver ?", "", ["En haut de la page Pharmacogames", "Une fenêtre ouverte depuis l'accueil", "Une nouvelle page, avec son bouton de menu"], ["Calendrier replié dessous, et une affiche sur l'accueil y mène.", "Plus visible, mais sans adresse à partager.", "Demande de toucher au menu : à voir avec l'orchestration."]],
  ["scores", "Garder les scores ?", "", ["Le meilleur score, sur l'appareil", "Un classement hors saison entre joueurs", "Aucun score"], ["Rien à envoyer ; il ne suit pas le joueur d'un appareil à l'autre.", "Relance l'émulation, mais demande un changement du serveur.", "Le plus simple, le moins motivant."]],
  ["acces", "Qui peut y jouer ?", "", ["Tout visiteur du site, sans code", "Les joueurs, avec le code d'équipe"], ["Le concours est fini : collègues et familles peuvent essayer.", "Comme aujourd'hui pour les portes closes."]],
];
const rep = lire("mq-rep", {});
$("#f").innerHTML = Q.map(([id, t, x, o, d]) => "<fieldset><legend>" + t + "</legend>" + (x ? "<p>" + x + "</p>" : "") + '<div class="op">' + o.map((l, i) => '<label><input type="radio" name="' + id + '" id="' + id + i + '" value="' + i + '"' + ((rep[id] || 0) == i ? " checked" : "") + "><span>" + l + (i ? "" : " (recommandé)") + "<small>" + d[i] + "</small></span></label>").join("") + "</div></fieldset>").join("");
$("#rem").value = rep.rem || "";
const noter = () => { Q.forEach(([id]) => { rep[id] = +document.querySelector('[name="' + id + '"]:checked').value; }); rep.rem = $("#rem").value; garder("mq-rep", rep); };
$("#f").onchange = noter; $("#rem").oninput = noter;
$("#copier").onclick = async () => {
  noter(); const t = "Carrousel des Pharmacogames, mes réponses\n" + Q.map(([id, q, , o]) => "- " + q + " " + o[rep[id]]).join("\n") + (rep.rem.trim() ? "\n- Remarque : " + rep.rem.trim() : "");
  const z = $("#txt"); z.textContent = t; z.hidden = false;
  try { await navigator.clipboard.writeText(t); $("#dit").textContent = "Copié. Collez-le dans la conversation."; } catch (e) { $("#dit").textContent = "La copie est refusée ici : sélectionnez le texte ci-dessous."; }
};
monter(FORMES[forme] ? forme : "A");
}
