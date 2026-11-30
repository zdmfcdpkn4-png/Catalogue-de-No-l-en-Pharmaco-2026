/* Sudosage dans le sapin : la goutte du 1er décembre (la chanson « Noël en Pharmaco », la moins chargée du calendrier et
   sans booster d'enquête) reçoit sous la chanson le casse-tête sur plan, grille facile seule (décision du 30 novembre).
   Propre au site Vercel, chargé après index.html ; ne touche pas au sapin : il regarde le panneau de la goutte (#avPanel)
   et, quand la goutte du jour 1 s'y affiche, glisse le casse-tête dessous. casse-tete.js n'est chargé qu'à ce moment-là.
   Personnages : les pseudos et les avatars des participants (tirés au hasard pour chaque joueur, le joueur lui-même
   exclu, coupable compris : décision du 30 novembre). La liste ne vient que du serveur, avec le code d'équipe gardé sur
   l'appareil (window.PharmacoAcces.joueurs, fourni par enigme.js) ; elle n'est jamais dans le dépôt. Sans joueur identifié,
   sans liste ou avec trop peu de noms, les personnages-objets du module complètent la distribution.
   Bonus sans point : rien n'est envoyé au serveur, l'avancement reste sur l'appareil. */
(() => {
  const JOUR = 1, GRILLE = "ballotin", CLE = "pharmaco-casse-tete-sapin-2026", CLE_ENIGME = "pharmacotechnie-enigme-2026";
  let module = null, arret = null, enCours = false;
  const charger = () => module || (module = new Promise((ok, ko) => {
    if (window.PharmacoCasseTete) return ok(window.PharmacoCasseTete);
    const sc = document.createElement("script"); sc.src = "casse-tete.js";
    sc.onload = () => (window.PharmacoCasseTete ? ok(window.PharmacoCasseTete) : ko()); sc.onerror = () => { module = null; ko(); };
    document.head.appendChild(sc);
  }));
  const lire = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  // Petit tirage à graine, pour un ordre stable d'une visite à l'autre.
  const melanger = (l, graine) => {
    let x = 0; for (const ch of graine) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
    const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { x = (x * 1103515245 + 12345) >>> 0; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  // Distribution : un participant par suspect. Gardée sur l'appareil, par joueur, pour que les rôles ne changent pas.
  const distribuer = async grille => {
    const A = window.PharmacoAcces, moi = A && A.identite && A.identite(), mem = lire(CLE_ENIGME) || {};
    if (!A || !A.joueurs || !moi || !mem.code) return {};
    const suspects = grille.persos.filter(p => p.role === "suspect").map(p => p.id);
    const garde = lire(CLE + "-roles") || {}, cle = String(moi.pseudo).toLowerCase();
    let r;
    try { r = await A.joueurs(mem.code); } catch (e) { r = null; }
    const liste = r && Array.isArray(r.joueurs) ? r.joueurs.filter(j => j.pseudo && j.pseudo.toLowerCase() !== cle) : [];
    if (!liste.length) return {};
    let noms = Array.isArray(garde[cle]) ? garde[cle].filter(n => liste.some(j => j.pseudo === n)) : [];
    if (noms.length < Math.min(suspects.length, liste.length)) {
      noms = melanger(liste.map(j => j.pseudo).sort(), cle + GRILLE).slice(0, suspects.length);
      garde[cle] = noms; ecrire(CLE + "-roles", garde);
    }
    const D = {};
    await Promise.all(noms.map(async (n, i) => {
      const j = liste.find(x => x.pseudo === n); let svg = "";
      try { svg = A.dessin && j.avatar ? await A.dessin(j.avatar, j.brigade) : ""; } catch (e) { svg = ""; }
      D[suspects[i]] = { nom: n, dessin: svg || undefined };
    }));
    return D;
  };
  // Dans le panneau étroit du sapin : carte allégée et plan élargi jusqu'au bord, pour garder des cases de 44 px.
  const habit = () => {
    if (document.getElementById("ct-sapin-style")) return;
    const st = document.createElement("style"); st.id = "ct-sapin-style";
    st.textContent = ".ct-sapin .ct-carte{padding:12px 8px 14px;border-width:2px;box-shadow:none}.ct-sapin .ct-zone:not(.ct-z8){width:calc(100% + 12px);max-width:none;margin:0 -6px}";
    document.head.appendChild(st);
  };
  const poser = async panneau => {
    if (enCours || panneau.querySelector(".ct-sapin")) return;
    enCours = true;
    try {
      const CT = await charger();
      const grille = CT.GRILLES.find(g => g.id === GRILLE);
      const dist = await distribuer(grille);
      if (!panneau.isConnected || !panneau.querySelector(".ap-song") || panneau.querySelector(".ct-sapin")) return;
      const z = document.createElement("section");
      z.className = "ct-sapin"; z.style.marginTop = "18px"; z.setAttribute("aria-label", "Casse-tête sur plan du 1er décembre");
      habit(); panneau.appendChild(z);
      if (arret) try { arret(); } catch (e) {}
      arret = CT.monter(z, { grilles: [grille], distribution: dist, cle: CLE + "-" + ((window.PharmacoAcces && window.PharmacoAcces.identite && (window.PharmacoAcces.identite() || {}).pseudo) || "anonyme").toLowerCase() });
    } catch (e) { /* casse-tête indisponible : la goutte reste telle quelle */ } finally { enCours = false; }
  };
  const regarder = () => {
    const panneau = document.getElementById("avPanel"); if (!panneau) return false;
    const voir = () => {
      const AV = typeof AVENT !== "undefined" ? AVENT : null;
      const ok = panneau.querySelector(".ap-song") && (!AV || (AV[JOUR - 1] || {}).type === "chanson");
      if (ok) poser(panneau);
      else if (arret && !panneau.querySelector(".ct-sapin")) { try { arret(); } catch (e) {} arret = null; }
    };
    new MutationObserver(voir).observe(panneau, { childList: true });
    voir();
    return true;
  };
  if (!regarder()) document.addEventListener("DOMContentLoaded", regarder, { once: true });
})();
