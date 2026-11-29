/* Fréquentation : petit script toujours chargé, propre au site Vercel. Deux rôles, sans rien toucher aux autres modules.
   1. Le bouton « Tableau de bord » : il n'apparaît que sur un appareil où le code d'administration a été validé une fois
      (témoin pm-tdb dans le navigateur ; le code lui-même n'est jamais gardé). Joueur connecté : étiquette sous son nom,
      dans le coin Pharmacomeeple ; sinon bouton rond en bas à droite. L'adresse #tableau-de-bord ouvre le tableau
      sur n'importe quel appareil, code exigé. Le tableau (tableau.js) n'est chargé qu'à l'ouverture ; le serveur
      (api/stats.js) refuse tout sans le code d'administration.
   2. Le journal des connexions, en temps réel (décision du 29 novembre, après le passage en Vercel Pro), seulement sur un
      appareil qui connaît le code d'équipe : une demande à chaque connexion (arrivée, ou retour après 30 minutes d'absence)
      et à la première ouverture d'un module dans la journée, les changements proches regroupés (2,5 s), 40 au plus par jour.
      Gardé sur l'appareil : par jour, le nombre de connexions, les modules ouverts, le type d'appareil, les heures de
      connexion et l'heure de la dernière activité ; seul ce qui a changé depuis le dernier envoi réussi repart. Le serveur
      l'ignore tant que STATS_JOURNAL n'est pas allumé ; l'appareil oublie alors ses journées et se tait jusqu'au lendemain.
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
  // Deux formes, sur un appareil qui porte le témoin seulement (décision du 29 novembre) : joueur connecté, une étiquette
  // « Tableau de bord » sous son nom, dans le coin Pharmacomeeple (sous « Déconnexion », .pm-qui de menu.js, que ce fichier
  // ne modifie pas) ; sinon, un bouton rond en bas à droite.
  const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="12" width="4" height="8" rx="1.2" fill="#26076D"/><rect x="10" y="7" width="4" height="13" rx="1.2" fill="#26076D"/><rect x="16.5" y="3.5" width="4" height="16.5" rx="1.2" fill="#EC7739" stroke="#26076D" stroke-width="1.2"/></svg>';
  let bouton = null, etiquette = null, style = false;
  const habiller = () => {
    if (style) return;
    style = true;
    const st = document.createElement("style");
    st.textContent = ".pm-tdb{position:fixed;right:14px;bottom:14px;z-index:60;width:52px;height:52px;border-radius:50%;border:3px solid #26076D;background:#ECD567;box-shadow:0 3px 0 #26076D;display:grid;place-items:center;cursor:pointer;padding:0}"
      + ".pm-tdb:focus-visible{outline:3px solid #EC7739;outline-offset:3px}.pm-tdb svg{width:26px;height:26px}"
      + ".pm-tdb-l{display:flex;justify-content:flex-end;margin-top:6px}"
      + ".pm-tdb-l button{display:inline-flex;align-items:center;gap:6px;padding:4px 10px 5px;background:#ECD567;color:#26076D;border:2px solid #26076D;border-radius:8px;box-shadow:2px 2px 0 #26076D;font:600 .64rem/1.2 var(--mono,\"IBM Plex Mono\",monospace);letter-spacing:.03em;text-transform:uppercase;transform:rotate(1.5deg);cursor:pointer}"
      + ".pm-tdb-l button:hover{background:#F3E38F}.pm-tdb-l button:active{transform:rotate(-1deg) translate(1px,1px);box-shadow:1px 1px 0 #26076D}"
      + ".pm-tdb-l button:focus-visible{outline:3px solid #EC7739;outline-offset:3px}.pm-tdb-l svg{width:15px;height:15px;flex:none}"
      + "@media print{.pm-tdb,.pm-tdb-l{display:none}}";
    document.head.appendChild(st);
  };
  const poser = () => {
    if (!document.body) return;
    const qui = document.querySelector(".pm-haut .pm-qui");
    const sousNom = temoin() && qui && !qui.hidden;
    const rond = temoin() && !sousNom;
    if (!sousNom && etiquette) { etiquette.remove(); etiquette = null; }
    if (!rond && bouton) { bouton.remove(); bouton = null; }
    if (sousNom && (!etiquette || etiquette.previousElementSibling !== qui)) {
      habiller();
      if (etiquette) etiquette.remove();
      etiquette = document.createElement("div");
      etiquette.className = "pm-tdb-l";
      etiquette.innerHTML = '<button type="button" title="Tableau de bord (administration)" aria-label="Tableau de bord de fréquentation (administration)">' + ICONE + "Tableau de bord</button>";
      etiquette.querySelector("button").addEventListener("click", ouvrir);
      qui.after(etiquette);
    }
    if (rond && !bouton) {
      habiller();
      bouton = document.createElement("button");
      bouton.type = "button"; bouton.className = "pm-tdb"; bouton.title = "Tableau de bord (administration)";
      bouton.setAttribute("aria-label", "Tableau de bord de fréquentation (administration)");
      bouton.innerHTML = ICONE;
      bouton.addEventListener("click", ouvrir);
      document.body.appendChild(bouton);
    }
  };
  window.addEventListener("pm-tdb", poser); // tableau.js prévient quand le témoin change
  window.addEventListener("pharmaco-joueur", () => setTimeout(poser, 50)); // connexion ou déconnexion d'un joueur (menu.js suit le même signal)
  [1000, 3300].forEach(t => setTimeout(poser, t)); // menu.js montre le nom du joueur à 0,8 s et 3 s
  const parAdresse = () => { if (location.hash === "#tableau-de-bord") ouvrir(); };
  window.addEventListener("hashchange", parAdresse);
  const pret = () => { poser(); parAdresse(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pret); else pret();

  /* ---------- Journal des connexions ---------- */
  const moi = () => { const m = lire(KEY_JOUEUR, {}); return { code: typeof m.code === "string" ? m.code : "", prenom: typeof m.prenom === "string" ? m.prenom : "" }; };
  // Les journées gardées, rangées par joueur ("" : appareil sans joueur identifié), pour qu'un poste partagé ne mélange pas deux personnes.
  // Chaque journée : c connexions, m modules, hs heures de connexion, h dernière activité, a appareil ; e : ce qui a déjà été envoyé.
  let S = lire(CLE, {});
  if (!S || typeof S !== "object") S = {};
  S.d = S.d && typeof S.d === "object" ? S.d : {};
  const auj = ceJour();
  for (const k of Object.keys(S.d)) { const [j] = k.split("|"); if (j < auj && (Date.parse(auj) - Date.parse(j)) / 864e5 > 8) delete S.d[k]; } // au-delà de 8 jours : oublié
  const garder = () => ecrire(CLE, S);
  const appareil = () => { try { return matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820 ? "t" : "o"; } catch (e) { return "o"; } };
  let envoi = 0;
  const plusTard = () => { if (S.off === ceJour()) return; clearTimeout(envoi); envoi = setTimeout(envoyer, 2500); }; // les changements proches partent ensemble
  // La journée du joueur mémorisé ; un joueur qui s'identifie en cours de visite y entre avec une connexion.
  const fiche = () => {
    const k = ceJour() + "|" + moi().prenom;
    if (!S.d[k]) S.d[k] = { c: 1, m: [], hs: [heure()], h: Date.now(), a: appareil(), e: { c: 0, m: [], hs: [], a: false } };
    return S.d[k];
  };
  const noter = module => {
    const f = fiche();
    if (module && !f.m.includes(module)) { f.m.push(module); plusTard(); }
    f.h = Date.now();
    garder();
  };
  // Connexion : nouvel onglet, ou retour après 30 minutes sans activité.
  let vu = 0;
  try { vu = Number(sessionStorage.getItem(SESSION)) || 0; } catch (e) {}
  const connexion = premiere => {
    const t = Date.now();
    if (premiere ? vu && t - vu <= PAUSE : t - vu <= PAUSE) { vu = t; try { sessionStorage.setItem(SESSION, String(t)); } catch (e) {} return; }
    const neuve = !S.d[ceJour() + "|" + moi().prenom], f = fiche();
    if (!neuve) { f.c++; const h = heure(); if (!f.hs.includes(h)) f.hs.push(h); }
    vu = t; try { sessionStorage.setItem(SESSION, String(t)); } catch (e) {}
    garder(); plusTard();
  };
  const route = () => {
    const h = location.hash;
    return h === "#sapin" ? "sapin" : h === "#pharmacogames" || h === "#pharmacomeeple" ? "pharmacogames" : h === "#vote" ? "palmares" : h === "#tableau-de-bord" ? "" : "catalogue";
  };
  connexion(true); noter(route());
  window.addEventListener("hashchange", () => { connexion(); noter(route()); });
  window.addEventListener("pharmaco-joueur", () => noter(route())); // enigme.js : un joueur vient de s'identifier (ou de se déconnecter)
  document.addEventListener("visibilitychange", () => { if (!document.hidden) connexion(); else if (envoi) { clearTimeout(envoi); envoyer(); } });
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
      if (r.top < innerHeight * 0.8 && r.bottom > innerHeight * 0.2) noter("enquete");
    }, 800);
  }, { passive: true });

  // Envoi : ce qui a changé depuis le dernier envoi réussi, journées du joueur mémorisé seulement, rien sans code d'équipe.
  // Si le journal est éteint côté serveur, l'appareil oublie ses journées et se tait jusqu'au lendemain.
  let enCours = false;
  function envoyer() {
    envoi = 0;
    const { code, prenom } = moi(), jour = ceJour();
    if (!code || enCours || S.off === jour) return;
    S.n = S.n && S.n.j === jour ? S.n : { j: jour, n: 0 };
    if (S.n.n >= 40) return; // garde-fou : 40 envois par jour et par appareil au plus
    const L = [];
    for (const [k, f] of Object.entries(S.d)) {
      const [j, p] = k.split("|"), e = f.e || (f.e = { c: 0, m: [], hs: [], a: false });
      if (p !== prenom) continue; // les journées d'un autre joueur du poste partiront avec lui
      const dm = f.m.filter(x => !e.m.includes(x)), dh = f.hs.filter(x => !e.hs.includes(x)), dc = Math.max(0, f.c - e.c);
      if (!dc && !dm.length && !dh.length && e.a) continue;
      L.push({ k, r: { j, c: f.c, m: f.m.slice(), a: f.a || "o", h: f.h, dc, dm, dh, n: !e.a }, avant: e, snap: { c: f.c, m: f.m.slice(), hs: f.hs.slice(), a: true } });
    }
    if (!L.length) return;
    const lot = L.slice(-8);
    // Marqué envoyé avant de partir : une page qui se ferme pendant l'envoi ne laisse pas la suivante le renvoyer (double compte).
    // En cas d'échec, l'ancien état revient et les changements repartiront au tour suivant.
    lot.forEach(x => { S.d[x.k].e = x.snap; });
    S.n.n++; garder(); enCours = true;
    const annuler = () => { enCours = false; lot.forEach(x => { if (S.d[x.k] && S.d[x.k].e === x.snap) S.d[x.k].e = x.avant; }); garder(); };
    const corps = { code, journal: lot.map(x => x.r) };
    if (prenom) corps.prenom = prenom;
    try {
      fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps), keepalive: true })
        .then(r => (r.ok ? r.json() : null))
        .then(j => {
          if (!j || !(j.ok || j.journal === false)) return annuler();
          enCours = false;
          if (j.journal === false) { S.d = {}; S.off = jour; garder(); return; }
          plusTard(); // ce qui a changé pendant l'envoi part au tour suivant
        }, annuler);
    } catch (e) { annuler(); }
  }
})();
