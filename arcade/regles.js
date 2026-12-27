/* Règles illustrées de la salle d'arcade (demande du pharmacien, 24 décembre) : la même présentation pour toutes les bornes et tous les niveaux.
   Chaque jeu fournit ses cartes, regles(n) -> [{ titre, texte, dessin(ctx, L, H, s) }] : une petite scène animée qui montre le geste, s en secondes,
   en boucle. La salle les affiche avant le premier niveau, dans l'écran entre deux niveaux et par le bouton « Règles ». Contrat : outils/arcade/CONTRAT.md. */
window.PharmacoRegles = (() => {
  const L = 160, H = 120, POSE = 1.2; // toile de 160 x 120 ; POSE : instant montré en mouvement réduit
  const h = x => String(x).replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0").replace(/[&<>"]/g, c => "&#" + c.charCodeAt(0) + ";");
  const html = (C, num) => '<ul class="jr" data-nb="' + C.length + '">' + C.map((c, i) => '<li><canvas aria-hidden="true"></canvas><b>' + (num && C.length > 1 ? "<i>" + (i + 1) + "</i>" : "") + h(c.titre) + "</b><span>" + h(c.texte) + "</span></li>").join("") + "</ul>";
  // Anime les cartes posées par html() ; s'arrête seul quand elles quittent la page. Un dessin en erreur s'efface, la carte garde son texte.
  function animer(el, C, calme) {
    const T = [...el.querySelectorAll(".jr canvas")].map((cv, i) => { const k = Math.min(3, Math.max(2, window.devicePixelRatio || 1)); cv.width = L * k; cv.height = H * k; return { cv, ctx: cv.getContext("2d"), k, c: C[i] }; }), t0 = performance.now(); let der = -99;
    const peindre = s => T.forEach(o => { if (o.mort) return; const x = o.ctx; x.setTransform(o.k, 0, 0, o.k, 0, 0); x.clearRect(0, 0, L, H); x.save(); try { o.c.dessin(x, L, H, s); } catch (e) { o.mort = true; o.cv.hidden = true; } x.restore(); });
    const pas = t => { if (!T.length || !T[0].cv.isConnected) return; if (t - der > 30) { der = t; peindre(calme ? POSE : Math.max(0, (t - t0) / 1000)); } if (!calme || t - t0 < 1500) requestAnimationFrame(pas); }; // en mouvement réduit, redessiné un instant : une image a pu finir de charger
    requestAnimationFrame(pas);
  }
  return { L, H, POSE, html, animer };
})();
