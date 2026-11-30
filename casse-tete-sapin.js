/* Meurtre sous la hotte dans le sapin : la goutte du 1er décembre (la chanson « Noël en Pharmaco », la moins chargée du calendrier et
   sans booster d'enquête) reçoit sous la chanson le casse-tête sur plan, grille facile seule (décision du 30 novembre).
   Propre au site Vercel, chargé après index.html ; ne touche pas au sapin : il regarde le panneau de la goutte (#avPanel)
   et, quand la goutte du jour 1 s'y affiche, glisse le casse-tête dessous. casse-tete.js n'est chargé qu'à ce moment-là.
   Personnages : les pseudos et les avatars des participants (tirés au hasard pour chaque joueur, le joueur lui-même
   exclu, coupable compris : décision du 30 novembre). La liste ne vient que du serveur, avec le code d'équipe gardé sur
   l'appareil (window.PharmacoAcces.joueurs, fourni par enigme.js) ; elle n'est jamais dans le dépôt. Sans joueur identifié,
   sans liste ou avec trop peu de noms, les personnages-objets du module complètent la distribution.
   Deux grilles 6 x 6 à scénarios différents (décision du 30 novembre), sans durée : l'essai (pion6), à volonté, et la
   tentative (ballotin), un seul dépôt. Points : 5, dépôt scellé jugé par le serveur. Action « casse » de /api/enigme :
   { code, prenom, action: "casse", grille } rend { casse: { pose, verdict } } (pose déposée ou null ; verdict null jusqu'à
   la clôture, puis { juste, coupable, solution }) ; avec en plus { pose } elle enregistre l'unique dépôt. Tant que le
   serveur ne connaît pas cette action (pas de champ casse), la tentative reste unique mais sans point : dépôt gardé sur
   l'appareil, verdict tout de suite. */
(() => {
  const JOUR = 1, GRILLE = "ballotin", ESSAI = "pion6", CLE = "pharmaco-casse-tete-sapin-2026", CLE_ENIGME = "pharmacotechnie-enigme-2026";
  let module = null, arret = null, enCours = false, courant = null; // courant : la section montée (en plein écran, elle passe sous body)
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
  // Épreuve à points si le serveur la connaît ; sinon null (bonus).
  const API = "/api/enigme";
  const appel = async corps => {
    const mem = lire(CLE_ENIGME) || {};
    if (!mem.code || !mem.prenom) return null;
    const r = await fetch(API, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ code: mem.code, prenom: mem.prenom, action: "casse" }, corps)) });
    let j = {}; try { j = await r.json(); } catch (e) {}
    return { status: r.status, j };
  };
  const epreuve = async grille => {
    let r = null; try { r = await appel({ grille: grille.id }); } catch (e) { r = null; }
    if (!r || r.status !== 200 || !r.j || !r.j.casse) return null;
    return {
      points: 5, grilles: [GRILLE],
      lire: async g => { const x = await appel({ grille: g.id }); return x && x.status === 200 && x.j.casse ? x.j.casse : null; },
      deposer: async (g, pose) => {
        let x = null; try { x = await appel({ grille: g.id, pose }); } catch (e) { x = null; }
        if (x && x.status === 200) return { ok: true };
        const E = { 409: "Un dossier est déjà déposé pour ce joueur.", 403: "Dépôt fermé : la porte est close ou la goutte n'est pas ouverte." };
        return { erreur: (x && E[x.status]) || "Dépôt impossible pour l'instant : rien n'est enregistré. Réessayez dans un moment." };
      }
    };
  };
  // Repli sans serveur : tentative unique gardée sur l'appareil, par joueur, verdict immédiat (sans point).
  const local = () => {
    const A = window.PharmacoAcces, qui = ((A && A.identite && (A.identite() || {}).pseudo) || "anonyme").toLowerCase(), k = CLE + "-depot-" + qui;
    const solution = g => {
      const N = window.PharmacoCasseTete.NOYAU, P = N.preparer(g), n = P.n, pos = {}, lig = [], col = [], R = N.regles(P);
      const pas = i => {
        if (i === P.ids.length) return true;
        const id = P.ids[i];
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          if (lig[r] || col[c] || !P.libre[r][c]) continue;
          pos[id] = [r, c]; lig[r] = col[c] = true;
          if (R.every(x => N.vraie(x, pos, P) !== false) && pas(i + 1)) return true;
          delete pos[id]; lig[r] = col[c] = false;
        }
        return false;
      };
      return pas(0) ? pos : null;
    };
    return {
      points: 0, grilles: [GRILLE],
      lire: async g => (lire(k) || {})[g.id] || null,
      deposer: async (g, pose) => {
        const t = lire(k) || {}; if (t[g.id]) return { erreur: "Un dossier est déjà déposé." };
        const N = window.PharmacoCasseTete.NOYAU, sol = solution(g);
        t[g.id] = { pose, verdict: { juste: N.controler(g, pose).ok, coupable: N.coupable(g, sol), solution: sol } };
        ecrire(k, t); return { ok: true };
      }
    };
  };
  const poser = async panneau => {
    if (enCours || panneau.querySelector(".ct-sapin") || (courant && courant.isConnected)) return;
    enCours = true;
    try {
      const CT = await charger();
      const grille = CT.GRILLES.find(g => g.id === GRILLE), essai = CT.GRILLES.find(g => g.id === ESSAI);
      const [dist, depot] = await Promise.all([distribuer(grille), epreuve(grille)]);
      if (!panneau.isConnected || !panneau.querySelector(".ap-song") || panneau.querySelector(".ct-sapin")) return;
      const z = document.createElement("section");
      z.className = "ct-sapin"; z.style.marginTop = "18px"; z.setAttribute("aria-label", "Casse-tête sur plan du 1er décembre");
      habit(); panneau.appendChild(z); courant = z;
      if (arret) try { arret(); } catch (e) {}
      arret = CT.monter(z, { grilles: [essai, grille], distribution: dist, depot: depot || local(), cle: CLE + "-" + ((window.PharmacoAcces && window.PharmacoAcces.identite && (window.PharmacoAcces.identite() || {}).pseudo) || "anonyme").toLowerCase() });
    } catch (e) { /* casse-tête indisponible : la goutte reste telle quelle */ } finally { enCours = false; }
  };
  const regarder = () => {
    const panneau = document.getElementById("avPanel"); if (!panneau) return false;
    const voir = () => {
      const AV = typeof AVENT !== "undefined" ? AVENT : null;
      const ok = panneau.querySelector(".ap-song") && (!AV || (AV[JOUR - 1] || {}).type === "chanson");
      if (ok) poser(panneau);
      else if (arret && !(courant && courant.isConnected)) { try { arret(); } catch (e) {} arret = null; courant = null; }
    };
    new MutationObserver(voir).observe(panneau, { childList: true });
    voir();
    return true;
  };
  if (!regarder()) document.addEventListener("DOMContentLoaded", regarder, { once: true });
})();
