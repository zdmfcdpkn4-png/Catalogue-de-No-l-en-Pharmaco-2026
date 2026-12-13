/* Meurtre sous la hotte dans le sapin. Six séances (SEANCES) : 1er décembre sous la chanson, 6, 11, 15 et 20 décembre en fin de
   goutte, après le ticket et le booster de l'enquête, 25 décembre en fin de goutte après le certificat, avec quatre grilles de série
   et son barème (5, 2, 2, 3) (demandes du pharmacien) ; distribution et décors propres.
   Le jour se lit dans le titre de la goutte (« Dose du 11 décembre »). Historique de la séance du 1er : la goutte du 1er décembre (la chanson « Noël en Pharmaco », la moins chargée du calendrier et
   sans booster d'enquête) reçoit sous la chanson le casse-tête sur plan, grille facile seule (décision du 30 novembre).
   Propre au site Vercel, chargé après index.html ; ne touche pas au sapin : il regarde le panneau de la goutte (#avPanel)
   et, quand la goutte du jour 1 s'y affiche, glisse le casse-tête dessous. casse-tete.js n'est chargé qu'à ce moment-là.
   Personnages : les pseudos et les avatars des participants (tirés au hasard pour chaque joueur, le joueur lui-même
   exclu, coupable compris : décision du 30 novembre). La liste ne vient que du serveur, avec le code d'équipe gardé sur
   l'appareil (window.PharmacoAcces.joueurs, fourni par enigme.js) ; elle n'est jamais dans le dépôt. Sans joueur identifié,
   sans liste ou avec trop peu de noms, les personnages-objets du module complètent la distribution.
   Sans durée (décisions du 30 novembre) : l'essai 6 x 6 (pion6), à volonté, puis une série de tentatives uniques, sans
   essai : ballotin (6 x 6, 5 points, obligatoire d'abord), guirlande (7 x 7, +2) une fois la précédente déposée, bûche (8 x 8,
   +2) de même (depuis le 13 décembre une grille fausse n'arrête plus la série). Verdict juste ou faux dès le dépôt (sans la solution, montrée à la clôture). Action « casse » de /api/enigme :
   { code, prenom, action: "casse", grille } rend { casse: { pose, verdict } } (pose déposée ou null ; verdict null jusqu'à
   la clôture, puis { juste, coupable, solution }) ; avec en plus { pose } elle enregistre l'unique dépôt. Tant que le
   serveur ne connaît pas cette action (pas de champ casse), la tentative reste unique mais sans point : dépôt gardé sur
   l'appareil, verdict tout de suite. */
(() => {
  // Séances par jour de goutte (décision du 30 novembre pour le 1er ; 11 et 20 décembre puis 6 et 15 ajoutés à la demande du pharmacien) :
  // type et marque du contenu de la goutte sous lequel se glisser, grille d'essai (jamais déposée), série dans l'ordre.
  // Le 1er garde ses clés d'origine (suffixe vide) : rien ne change pour les dépôts déjà faits.
  const SEANCES = {
    1: { type: "chanson", marque: ".ap-song", essai: "pion6", serie: ["ballotin", "guirlande", "buche"], suffixe: "" },
    6: { type: "ticket", marque: ".ap-tk", essai: "liste", serie: ["bascule", "musique", "marionnette"], suffixe: "-j6" },
    11: { type: "ticket", marque: ".ap-tk", essai: "sablier", serie: ["tampon", "clementines", "calendrier"], suffixe: "-j11" },
    15: { type: "ticket", marque: ".ap-tk", essai: "grelot", serie: ["carte", "lanterne", "boussole"], suffixe: "-j15" },
    20: { type: "ticket", marque: ".ap-tk", essai: "bonnet", serie: ["boule", "cadeau", "epices"], suffixe: "-j20" },
    // 25 décembre (demande du pharmacien, 13 décembre) : quatre grilles de série, barème 5, 2, 2, 3 (12 au plus).
    25: { type: "voeux", marque: ".ap-vx", essai: "noel25", serie: ["lait25", "biscuits25", "carotte25", "hotte25"], suffixe: "-j25", points: [5, 2, 2, 3] }
  }, BAREME = [5, 2, 2];
  const pointsDe = S => { const o = {}; S.serie.forEach((id, i) => (o[id] = (S.points || BAREME)[i])); return o; };
  const CLE = "pharmaco-casse-tete-sapin-2026", CLE_ENIGME = "pharmacotechnie-enigme-2026";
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
  const distribuer = async (liste0, S) => {
    const A = window.PharmacoAcces, moi = A && A.identite && A.identite(), mem = lire(CLE_ENIGME) || {};
    if (!A || !A.joueurs || !moi || !mem.code) return {};
    const suspects = [...new Set(liste0.flatMap(g => g.persos.filter(p => p.role === "suspect").map(p => p.id)))];
    const garde = lire(CLE + "-roles" + S.suffixe) || {}, cle = String(moi.pseudo).toLowerCase();
    let r;
    try { r = await A.joueurs(mem.code); } catch (e) { r = null; }
    const liste = r && Array.isArray(r.joueurs) ? r.joueurs.filter(j => j.pseudo && j.pseudo.toLowerCase() !== cle) : [];
    if (!liste.length) return {};
    let noms = Array.isArray(garde[cle]) ? garde[cle].filter(n => liste.some(j => j.pseudo === n)) : [];
    if (noms.length < Math.min(suspects.length, liste.length)) {
      noms = melanger(liste.map(j => j.pseudo).sort(), cle + S.serie[0]).slice(0, suspects.length);
      garde[cle] = noms; ecrire(CLE + "-roles" + S.suffixe, garde);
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
  const epreuve = async (grille, S) => {
    let r = null; try { r = await appel({ grille: grille.id }); } catch (e) { r = null; }
    if (!r || r.status !== 200 || !r.j || !r.j.casse) return null;
    return {
      points: pointsDe(S), grilles: S.serie, chaine: true,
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
  const local = S => {
    const A = window.PharmacoAcces, qui = ((A && A.identite && (A.identite() || {}).pseudo) || "anonyme").toLowerCase(), k = CLE + S.suffixe + "-depot-" + qui;
    return {
      points: 0, grilles: S.serie, chaine: true,
      lire: async g => (lire(k) || {})[g.id] || null,
      deposer: async (g, pose) => {
        const t = lire(k) || {}; if (t[g.id]) return { erreur: "Un dossier est déjà déposé." };
        // Verdict immédiat, juste ou faux, sans la solution (décision du 30 novembre).
        const N = window.PharmacoCasseTete.NOYAU, juste = N.controler(g, pose).ok;
        t[g.id] = { pose, verdict: juste ? { juste: true, coupable: N.coupable(g, pose) } : { juste: false } };
        ecrire(k, t); return { ok: true };
      }
    };
  };
  // Jour affiché dans le panneau, lu dans son titre (« Dose du 11 décembre ») ; la goutte sous scellé dit « Goutte du ».
  const jourDe = panneau => { const t = panneau.querySelector(".ap-h h3"), m = t && /^Dose du (\d+)/.exec(t.textContent.trim()); return m ? +m[1] : 0; };
  const poser = async (panneau, jour) => {
    const S = SEANCES[jour];
    if (!S || enCours || panneau.querySelector(".ct-sapin") || (courant && courant.isConnected)) return;
    enCours = true;
    try {
      const CT = await charger();
      const essai = CT.GRILLES.find(g => g.id === S.essai), serie = S.serie.map(id => CT.GRILLES.find(g => g.id === id));
      if (!essai || serie.some(g => !g)) return;
      const [dist, depot] = await Promise.all([distribuer(serie, S), epreuve(serie[0], S)]);
      if (!panneau.isConnected || jourDe(panneau) !== jour || !panneau.querySelector(S.marque) || panneau.querySelector(".ct-sapin")) return;
      const z = document.createElement("section");
      z.className = "ct-sapin"; z.style.marginTop = "18px"; z.dataset.jour = jour; z.setAttribute("aria-label", "Casse-tête sur plan du " + (jour === 1 ? "1er" : jour) + " décembre");
      habit(); panneau.appendChild(z); courant = z;
      if (arret) try { arret(); } catch (e) {}
      arret = CT.monter(z, { grilles: [essai].concat(serie), distribution: dist, depot: depot || local(S), regles: jour === 1, cle: CLE + S.suffixe + "-" + ((window.PharmacoAcces && window.PharmacoAcces.identite && (window.PharmacoAcces.identite() || {}).pseudo) || "anonyme").toLowerCase() });
    } catch (e) { /* casse-tête indisponible : la goutte reste telle quelle */ } finally { enCours = false; }
  };
  const regarder = () => {
    const panneau = document.getElementById("avPanel"); if (!panneau) return false;
    const voir = () => {
      const AV = typeof AVENT !== "undefined" ? AVENT : null;
      const j = jourDe(panneau), S = SEANCES[j];
      const ok = S && panneau.querySelector(S.marque) && (!AV || (AV[j - 1] || {}).type === S.type);
      if (ok) poser(panneau, j);
      else if (arret && !(courant && courant.isConnected)) { try { arret(); } catch (e) {} arret = null; courant = null; }
    };
    new MutationObserver(voir).observe(panneau, { childList: true });
    voir();
    return true;
  };
  if (!regarder()) document.addEventListener("DOMContentLoaded", regarder, { once: true });
})();
