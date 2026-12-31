/* Effets animés du module Arcade (choix du pharmacien, 31 décembre) : onde au clic, records en particules, médailles au logo qui arrivent en
   tournant, classement animé (scores qui défilent, lignes qui glissent). Le podium vivant est en CSS (module.css, « Effets »).
   Ce fichier regarde la page sans la commander : retiré, tout marche pareil, sans effet. Rien ne bouge en mouvement réduit (les médailles restent,
   posées). Rien pendant une partie. Aucun appel serveur, aucun clignotement.
   Lu ailleurs, à garder accordé : #ja-hs, .jf-go, .jf-fs, .jf-rec, .jf-mds, .bl, .jf-md (salle.js, bilan.js) ; .cla, .cl-l, .cl-pod (classements.js). */
window.PharmacoEffets = (() => {
  "use strict";
  const calme = () => matchMedia("(prefers-reduced-motion:reduce)").matches, fr = n => n.toLocaleString("fr-FR"), nombre = t => { const c = String(t).replace(/[\s\u00a0\u202f]/g, ""); return /^\d+$/.test(c) ? Number(c) : null; };
  const CODE = { bronze: "br", argent: "ar", or: "or", platine: "pl" }, medaille = (m, d) => '<i class="arc-m fx-m" data-m="' + m + '" style="--d:' + (d || 0) + 'ms" aria-hidden="true"></i>';

  /* Onde : part du doigt, dans le bouton. */
  document.addEventListener("pointerdown", e => {
    const b = e.target.closest && e.target.closest(".arc button,.ja button"); if (!b || b.disabled || calme() || b.closest("#ja-zone")) return;
    const r = b.getBoundingClientRect(), o = document.createElement("span"); if (getComputedStyle(b).position === "static") b.classList.add("fx-b"); o.className = "fx-o"; o.setAttribute("aria-hidden", "true");
    o.innerHTML = '<i style="left:' + (e.clientX - r.left).toFixed(0) + "px;top:" + (e.clientY - r.top).toFixed(0) + 'px"></i>'; b.append(o); setTimeout(() => o.remove(), 620);
  }, { passive: true });

  /* Particules : une gerbe qui retombe, moins de deux secondes. */
  function gerbe(n, y) {
    if (calme() || document.hidden) return; const c = document.createElement("canvas"), x = c.getContext("2d"), d = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight, T = ["#ECD567", "#EC7739", "#E5B4D9", "#B9A6F0", "#7FE3D8", "#FFFBF2"]; if (!x) return;
    c.className = "fx-c"; c.width = W * d; c.height = H * d; x.scale(d, d); document.body.append(c);
    const P = Array.from({ length: n }, (_, i) => { const a = Math.random() * 6.283, v = 3 + Math.random() * 9; return { x: W / 2, y: H * y, u: Math.cos(a) * v, w: Math.sin(a) * v - 4, t: 4 + Math.random() * 5, c: T[i % 6], a: a, r: i % 3 }; }), t0 = performance.now(); let der = t0;
    requestAnimationFrame(function pas(t) {
      const q = Math.min(3, Math.max(0, (t - der) / 16.7)), k = (t - t0) / 1800, f = Math.pow(.982, q); der = t; x.clearRect(0, 0, W, H); x.globalAlpha = Math.max(0, 1 - Math.max(0, k) ** 2);
      for (const p of P) { p.x += p.u * q; p.y += p.w * q; p.u *= f; p.w = p.w * f + .2 * q; p.a += .1 * q; x.fillStyle = p.c; x.save(); x.translate(p.x, p.y); x.rotate(p.a); if (p.r) { x.beginPath(); x.arc(0, 0, p.t / 2, 0, 7); x.fill(); } else x.fillRect(-p.t / 2, -p.t / 3, p.t, p.t * .66); x.restore(); }
      if (k < 1) requestAnimationFrame(pas); else c.remove();
    });
  }

  /* Écrans de fin : record et médailles. Un écran n'est lu qu'une fois ; le record de la borne ne part qu'une fois par partie. */
  let dit = false; const lus = new WeakSet();
  function ecran(z) {
    const e = z.firstElementChild; if (!e || lus.has(e)) return; lus.add(e); if (e.matches(".jf-go")) { dit = false; return; }
    if (e.matches(".bl-gagne")) { const m = e.querySelector(".jf-md>b"), k = m && CODE[m.textContent.trim().toLowerCase()]; if (k) m.insertAdjacentHTML("beforebegin", medaille(k, 1100)); if (/^Record/.test((e.querySelector(".bl-tete h2") || {}).textContent)) setTimeout(() => e.isConnected && gerbe(60, .3), 900); return; }
    if (e.matches(".jf-fs")) {
      let M = e.querySelector(".jf-mds"); const S = M ? [...M.children] : []; S.forEach((s, i) => { const k = CODE[(s.textContent.trim().toLowerCase().match(/^[a-z]+/) || [""])[0]], d = s.querySelector(".md"); if (k && d) { d.insertAdjacentHTML("beforebegin", medaille(k, 250 + i * 160)); d.remove(); } });
      // Iridium : borne menée jusqu'au niveau 10 (choix du pharmacien, 31 décembre).
      const l = [...e.querySelectorAll("dl>div")].find(x => /^Niveau atteint/.test(x.textContent)), n = l ? parseInt(l.querySelector("dd").lastChild.textContent, 10) : 0;
      if (n >= 10) { if (!M) { M = document.createElement("p"); M.className = "jf-mds"; e.querySelector("dl").before(M); } M.insertAdjacentHTML("beforeend", '<span class="fx-ir">' + medaille("ir", 250 + S.length * 160) + "Iridium : borne maîtrisée</span>"); }
      if ([...e.querySelectorAll(".jf-rec")].some(x => /^Record/.test(x.textContent))) setTimeout(() => e.isConnected && gerbe(80, .32), 900); return;
    }
    if (!dit && [...e.querySelectorAll(".rg")].some(x => /^Nouveau record/.test(x.textContent))) { dit = true; gerbe(120, .34); }
  }

  /* Classements : les nombres défilent depuis leur valeur d'avant, les lignes glissent de leur ancienne place. */
  const defiler = (t, de, a) => { if (de === a) return; const t0 = performance.now(), fin = t.data; t.data = fr(de); requestAnimationFrame(function pas(x) { if (!t.isConnected) return; const k = Math.min(1, Math.max(0, (x - t0) / 700)); t.data = k < 1 ? fr(Math.round(de + (a - de) * (1 - Math.pow(1 - k, 3)))) : fin; if (k < 1) requestAnimationFrame(pas); }); };
  let vue = "", avant = new Map();
  function classement(pan) {
    const c = pan.querySelector(".cla"); if (!c) return; const a = c.querySelector(".cl-nav [aria-current]"), v = a ? a.dataset.cv : "", meme = v === vue, neuf = new Map(), H = c.getBoundingClientRect().top, bouge = !calme() && !document.hidden; vue = v;
    const lire = (cle, e, t) => { const n = t && t.nodeType === 3 ? nombre(t.data) : null, y = e.getBoundingClientRect().top - H, x = meme ? avant.get(cle) : null; neuf.set(cle, { n, y }); return { n, y, x }; }, F = [];
    c.querySelectorAll(".cl-l").forEach(e => { const b = e.querySelector("summary>b"), m = e.querySelector("summary>em"); if (b && m) F.push([e, m.firstChild, lire("l" + b.firstChild.textContent, e, m.firstChild), true]); });
    c.querySelectorAll(".cl-pod>div:not(.nul)").forEach((e, i) => { const t = e.lastChild; F.push([e, t, lire("p" + i, e, t), false]); });
    if (bouge) for (const [e, t, { n, y, x }, glisse] of F) { if (n !== null) defiler(t, x && x.n !== null ? x.n : 0, n); const d = x && glisse ? x.y - y : 0; if (Math.abs(d) > 2 && Math.abs(d) < 900) e.animate([{ transform: "translateY(" + d + "px)" }, { transform: "none" }], { duration: 600, easing: "cubic-bezier(.3,1.2,.4,1)" }); }
    avant = neuf;
  }

  /* Veille : la page de l'arcade arrive après ce fichier. */
  let hs = null, pan = null; const poser = () => {
    const z = document.getElementById("ja-hs"), p = document.getElementById("arc-palmares");
    if (z && z !== hs) { hs = z; new MutationObserver(() => ecran(z)).observe(z, { childList: true }); }
    if (p && p !== pan) { pan = p; new MutationObserver(() => classement(p)).observe(p, { childList: true }); classement(p); }
    return hs && pan;
  };
  if (!poser()) { const o = new MutationObserver(() => { if (poser()) o.disconnect(); }); o.observe(document.body, { childList: true, subtree: true }); }
  return { gerbe };
})();
