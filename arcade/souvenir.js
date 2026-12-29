/* Pharmacogames de Noël 2026 : la borne souvenir de la salle d'arcade (demande du pharmacien, 29 décembre). Les vingt et un jeux d'adresse du
   concours, dans leur version d'origine (jeux.js, réglages intacts, tableau final d'origine). Hors classement : ni palmarès, ni brevet, ni grand
   chelem, ni coupe, ni statistique, aucun appel serveur ; seule la meilleure note de chaque jeu est gardée sur l'appareil (clé pm-arcade-noel).
   La borne n'est pas dans PharmacoArcadeJeux, que le serveur lit et que les comptes de la salle parcourent : salle.js l'ajoute à l'anneau.
   PharmacoSouvenir.ouvrir({ z, jeux, h, calme, prudent, clavier, fermer, lancer }) : z, l'écran de la salle ; jeux, PharmacoArcadeJeux, pour les
   pictogrammes ; lancer(nom, titre, fin), fin(note, bilan) à la fin de la partie, fin() si elle est quittée. */
(() => {
  // Titres du concours ; l'ordre est celui de jeux.js.
  const J = { bowling: "Le bowling des flacons", tir: "La hotte en folie", flipper: "Le flipper du préparatoire", tennis: "Le tennis de paillasse", labyrinthe: "Le labyrinthe de la ZAC", basket: "Le basket du pilulier", penalty: "Penalty au préparatoire", volley: "Le volley des poches", haies: "Le sprint du couloir", etageres: "Les étagères de la réserve", pastilles: "Les pastilles effervescentes", twirling: "La parade des seringues", tour: "La tour de garde", seringue: "Droit au septum", minigolf: "Le minigolf de la paillasse", badminton: "Le badminton des bouchons", halterophilie: "Le total du préparatoire", handball: "Le tir en suspension", velo: "L'échappée du préparatoire", biathlon: "Le biathlon du préparatoire", natation: "Le 100 mètres bain-marie" };
  // « Droit au septum » a changé de jeu dans la salle : son signe d'origine revient ici.
  const SIGNES = { seringue: '<g transform="rotate(45 12 12)"><path d="M12 .5v4M9.3 .5h5.400M12 18.500v5"/><rect x="8.700" y="5.500" width="6.600" height="13" rx="1.200" fill="#FFFBF2"/><rect x="8.700" y="11.500" width="6.600" height="7" rx="1.200" fill="#EC7739"/><path d="M7 5.500h10"/></g>' };
  const CLE = "pm-arcade-noel", lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } };
  const garder = (n, note) => { const M = lire(), avant = M[n]; if (avant === undefined || note > avant) { M[n] = note; try { localStorage.setItem(CLE, JSON.stringify(M)); } catch (e) {} } return avant; };
  const dire = v => String(v).replace(".", ",") + " sur 10";
  function ouvrir(o) {
    const { z, h } = o, noms = Object.keys(J), signe = n => SIGNES[n] || (o.jeux.find(g => g.n === n) || {}).d || ""; let dernier = null;
    const jouer = n => { o.clavier(null); const y = z.scrollTop; o.lancer(n, J[n], (note, bilan) => { dernier = n; if (note === undefined) return menu("", y); const v = Math.max(0, Math.min(10, Number(note) || 0)), avant = garder(n, v);
      menu("<b>" + h(J[n]) + " : " + dire(v) + "</b>" + (avant === undefined ? "" : v > avant ? " Votre meilleure note sur cet appareil !" : " Votre meilleure note : " + dire(avant) + ".") + "<br>" + h(bilan || ""), 0); }); };
    function menu(mot, y) {
      const M = lire(), faits = noms.filter(n => M[n] !== undefined).length;
      z.innerHTML = '<div class="large sv"><h2>Pharmacogames de Noël 2026</h2><p class="suite">' + (mot || "Les jeux d'adresse du concours, comme en décembre. Hors classement, juste pour le plaisir.") + '</p>'
        + (mot ? '<div class="jgo"><button type="button" id="ja-svr">Rejouer</button></div>' : "") + '<div class="sv-g">' + noms.map(n => '<button type="button" data-sv="' + n + '"><svg class="sy" viewBox="0 0 24 24" aria-hidden="true">' + signe(n) + "</svg><span>" + h(J[n]) + "</span><small>" + (M[n] === undefined ? "À rejouer" : dire(M[n])) + "</small></button>").join("") + "</div>"
        + '<p class="suite">' + (faits ? faits + (faits > 1 ? " jeux rejoués" : " jeu rejoué") + " sur " + noms.length + ". Notes gardées sur cet appareil." : noms.length + " jeux à retrouver.") + '</p><div class="jgo"><button type="button" class="ha" id="ja-svf">Retour à la salle</button></div></div>';
      z.classList.add("vu"); document.documentElement.style.overflow = "hidden"; z.scrollTop = y || 0;
      z.querySelectorAll("[data-sv]").forEach(b => o.prudent(b, () => jouer(b.dataset.sv))); const r = z.querySelector("#ja-svr"); if (r) o.prudent(r, () => jouer(dernier));
      const fin = () => { o.clavier(null); o.fermer(); }; z.querySelector("#ja-svf").onclick = fin; o.clavier(e => { if (e.key === "Escape") fin(); });
      (r || (dernier && z.querySelector('[data-sv="' + dernier + '"]')) || z.querySelector("[data-sv]")).focus({ preventScroll: true });
    }
    menu("", 0);
  }
  window.PharmacoSouvenir = { ouvrir, JEUX: J };
})();
