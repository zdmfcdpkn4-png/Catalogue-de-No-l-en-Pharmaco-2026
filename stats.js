/* Fréquentation : petit script toujours chargé, propre au site Vercel. Deux rôles, sans rien toucher aux autres modules.
   1. Le bouton « Tableau de bord » : il n'apparaît que sur un appareil où le code d'administration a été validé une fois
      (témoin pm-tdb dans le navigateur ; le code lui-même n'est jamais gardé). L'adresse #tableau-de-bord ouvre le tableau
      sur n'importe quel appareil, code exigé. Le tableau (tableau.js) n'est chargé qu'à l'ouverture ; le serveur
      (api/stats.js) refuse tout sans le code d'administration.
   2. Le journal des connexions, au plus une demande par appareil et par jour, et seulement sur un appareil qui connaît
      le code d'équipe. Le serveur l'ignore tant que STATS_JOURNAL n'est pas allumé ; l'appareil le note et se tait jusqu'au
      lendemain. Gardé sur l'appareil : par jour, le nombre de connexions (arrivée, ou retour après 30 minutes d'absence),
      les modules ouverts, le type d'appareil, les heures de connexion et l'heure de la dernière activité. Le détail d'une
      journée part avec la première visite du lendemain ; l'arrivée du jour part tout de suite.
   Sans ce fichier, ou si le serveur ne répond pas, rien ne change pour les joueurs. */
(() => {
  const API = "/api/stats", CLE = "pm-stats", TEMOIN = "pm-tdb", SESSION = "pm-stats-vu", PAUSE = 30 * 60e3;
  const KEY_JOUEUR = "pharmacotechnie-enigme-2026"; // mémoire d'enigme.js : code d'équipe et joueur identifié
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (e) { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const ceJour = t => { try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(t ? new Date(t) : new Date()); } catch (e) { return new Date(t || Date.now()).toISOString().slice(0, 10); } };
  const heure = () => { try { return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(new Date())); } catch (e) { return new Date().getHours(); } };

  /* ---------- Bouton et ouverture du tableau ---------- */
  let charge = null;
  const ouvrir = () => {
    if (window.PharmacoTableau) return window.PharmacoTableau.ouvrir();
    if (!charge) charge = new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "tableau.js"; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
    charge.then(() => window.PharmacoTableau && window.PharmacoTableau.ouvrir(), () => { charge = null; });
  };
  const temoin = () => { try { return localStorage.getItem(TEMOIN) === "1"; } catch (e) { return false; } };
  let bouton = null;
  const poser = () => {
    if (!temoin()) { if (bouton) { bouton.remove(); bouton = null; } return; }
    if (bouton || !document.body) return;
    const st = document.createElement("style");
    st.textContent = ".pm-tdb{position:fixed;right:14px;bottom:14px;z-index:60;width:52px;height:52px;border-radius:50%;border:3px solid #26076D;background:#ECD567;box-shadow:0 3px 0 #26076D;display:grid;place-items:center;cursor:pointer;padding:0}"
      + ".pm-tdb:focus-visible{outline:3px solid #EC7739;outline-offset:3px}.pm-tdb svg{width:26px;height:26px}"
      + "@media print{.pm-tdb{display:none}}";
    document.head.appendChild(st);
    bouton = document.createElement("button");
    bouton.type = "button"; bouton.className = "pm-tdb"; bouton.title = "Tableau de bord (administration)";
    bouton.setAttribute("aria-label", "Tableau de bord de fréquentation (administration)");
    bouton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="12" width="4" height="8" rx="1.2" fill="#26076D"/><rect x="10" y="7" width="4" height="13" rx="1.2" fill="#26076D"/><rect x="16.5" y="3.5" width="4" height="16.5" rx="1.2" fill="#EC7739" stroke="#26076D" stroke-width="1.2"/></svg>';
    bouton.addEventListener("click", ouvrir);
    document.body.appendChild(bouton);
  };
  window.addEventListener("pm-tdb", poser); // tableau.js prévient quand le témoin change
  const parAdresse = () => { if (location.hash === "#tableau-de-bord") ouvrir(); };
  window.addEventListener("hashchange", parAdresse);
  const pret = () => { poser(); parAdresse(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pret); else pret();

  /* ---------- Journal des connexions ---------- */
  const moi = () => { const m = lire(KEY_JOUEUR, {}); return { code: typeof m.code === "string" ? m.code : "", prenom: typeof m.prenom === "string" ? m.prenom : "" }; };
  // Les journées gardées, rangées par joueur ("" : appareil sans joueur identifié), pour qu'un poste partagé ne mélange pas deux personnes.
  let S = lire(CLE, {});
  if (!S || typeof S !== "object") S = {};
  S.d = S.d && typeof S.d === "object" ? S.d : {};
  const auj = ceJour();
  for (const k of Object.keys(S.d)) { const [j] = k.split("|"); if (j < auj && (Date.parse(auj) - Date.parse(j)) / 864e5 > 8) delete S.d[k]; } // au-delà de 8 jours : oublié
  const garder = () => ecrire(CLE, S);
  const fiche = () => {
    const k = ceJour() + "|" + moi().prenom;
    return S.d[k] || (S.d[k] = { c: 0, m: [], hs: [], h: 0, a: "" });
  };
  const appareil = () => { try { return matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820 ? "t" : "o"; } catch (e) { return "o"; } };
  const noter = module => {
    const f = fiche();
    if (module && !f.m.includes(module)) f.m.push(module);
    f.h = Date.now(); f.a = f.a || appareil();
    garder();
  };
  // Connexion : nouvel onglet, ou retour après 30 minutes sans activité.
  const connexion = () => {
    let vu = 0;
    try { vu = Number(sessionStorage.getItem(SESSION)) || 0; } catch (e) {}
    const t = Date.now();
    if (!vu || t - vu > PAUSE) { const f = fiche(); f.c++; const h = heure(); if (!f.hs.includes(h)) f.hs.push(h); garder(); }
    try { sessionStorage.setItem(SESSION, String(t)); } catch (e) {}
  };
  const route = () => {
    const h = location.hash;
    return h === "#sapin" ? "sapin" : h === "#pharmacogames" || h === "#pharmacomeeple" ? "pharmacogames" : h === "#vote" ? "palmares" : h === "#tableau-de-bord" ? "" : "catalogue";
  };
  connexion(); noter(route());
  window.addEventListener("hashchange", () => { connexion(); noter(route()); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) connexion(); });
  // Podcast : un appui sur son bouton de lecture. Enquête : son bloc vu à l'écran.
  document.addEventListener("click", e => { if (e.target && e.target.closest && e.target.closest(".pc-go")) noter("podcast"); }, true);
  let regard = 0;
  window.addEventListener("scroll", () => {
    if (regard) return;
    regard = setTimeout(() => {
      regard = 0;
      const el = document.getElementById("egEnquete");
      if (!el || el.hidden) return;
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.8 && r.bottom > innerHeight * 0.2 && !fiche().m.includes("enquete")) noter("enquete");
    }, 800);
  }, { passive: true });

  // Envoi : au plus une demande par jour et par appareil ; rien sans code d'équipe ; silence jusqu'au lendemain si le journal est éteint.
  const envoyer = () => {
    const { code, prenom } = moi();
    if (!code || S.envoi === auj) return;
    const L = [];
    for (const [k, f] of Object.entries(S.d)) {
      const [j, p] = k.split("|");
      if (p !== prenom) continue; // les journées d'un autre joueur du poste partiront avec lui
      if (j < auj && !f.fin) L.push({ j, c: f.c || 1, m: f.m, a: f.a || "o", hs: f.hs, h: f.h, f: true, k });
      else if (j === auj && prenom) L.push({ j, c: f.c || 1, m: f.m, a: f.a || "o", hs: [], h: f.h, k }); // l'arrivée du jour (joueur identifié seulement)
    }
    if (!L.length) return;
    S.envoi = auj; garder(); // une seule tentative par jour, même en cas d'échec réseau
    const corps = { code, journal: L.slice(-8).map(({ k, ...r }) => r) };
    if (prenom) corps.prenom = prenom;
    try {
      fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps), keepalive: true })
        .then(r => (r.ok ? r.json() : null))
        .then(j => {
          if (!j) return;
          if (j.journal === false) { S.d = {}; garder(); return; } // journal éteint : rien n'est gardé sur l'appareil
          if (j.ok) { L.forEach(r => { if (r.f && S.d[r.k]) S.d[r.k].fin = true; }); garder(); }
        }, () => {});
    } catch (e) {}
  };
  setTimeout(envoyer, 4000); // après le chargement de la page, pour ne rien ralentir
})();
