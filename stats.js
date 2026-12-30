/* Fréquentation : petit script toujours chargé, propre au site Vercel. Deux rôles, sans rien toucher aux autres modules.
   1. Le bouton « Tableau de bord » (décision du 30 novembre) : une étiquette sous le nom du joueur connecté, dans le coin
      Pharmacomeeple, seulement si ce profil est celui qui a validé le code d'administration sur l'appareil (témoin pm-tdb :
      le pseudo, jamais le code). Sans joueur connecté, aucun bouton. L'adresse #tableau-de-bord ouvre le tableau, qui
      demande d'abord la connexion au profil puis le code. Le tableau (tableau.js) n'est chargé qu'à l'ouverture ; le
      serveur (api/stats.js) refuse tout sans le code d'administration ET le profil de l'administrateur.
   2. Le journal des connexions, en temps réel (décision du 29 novembre, après le passage en Vercel Pro), seulement sur un
      appareil qui connaît le code d'équipe : une demande à chaque connexion (arrivée, ou retour après 30 minutes d'absence)
      et à la première ouverture d'un module dans la journée, les changements proches regroupés (2,5 s), 40 au plus par jour.
      Gardé sur l'appareil : par jour, le nombre de connexions, les modules ouverts, le type d'appareil, les heures de
      connexion, l'heure de la dernière activité et, pour un joueur identifié, ce qu'il a fait de la banderole de rappel
      (rappel.js, lue dans la page sans y toucher : vue à l'écran, déroulée, étiquette suivie ; demande du pharmacien du
      7 décembre) ; seul ce qui a changé depuis le dernier envoi réussi repart. Le serveur
      l'ignore tant que STATS_JOURNAL n'est pas allumé ; l'appareil oublie alors ses journées et se tait jusqu'au lendemain.
   Sans ce fichier, ou si le serveur ne répond pas, rien ne change pour les joueurs. */
(() => {
  const API = "/api/stats", CLE = "pm-stats", TEMOIN = "pm-tdb", SESSION = "pm-stats-vu", PAUSE = 30 * 60e3;
  const KEY_JOUEUR = "pharmacotechnie-enigme-2026"; // mémoire d'enigme.js : code d'équipe et joueur identifié
  const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") || d; } catch (e) { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const ceJour = t => { try { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(t ? new Date(t) : new Date()); } catch (e) { return new Date(t || Date.now()).toISOString().slice(0, 10); } };
  const heure = () => { try { return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hour: "2-digit", hourCycle: "h23" }).format(new Date())); } catch (e) { return new Date().getHours(); } };

  const moi = () => { const m = lire(KEY_JOUEUR, {}); return { code: typeof m.code === "string" ? m.code : "", prenom: typeof m.prenom === "string" ? m.prenom : "" }; };

  /* ---------- Bouton et ouverture du tableau ---------- */
  let charge = null;
  const ouvrir = () => {
    if (window.PharmacoTableau) return window.PharmacoTableau.ouvrir();
    if (!charge) charge = new Promise((ok, ko) => { const s = document.createElement("script"); s.src = "tableau.js"; s.onload = ok; s.onerror = ko; document.head.appendChild(s); });
    charge.then(() => window.PharmacoTableau && window.PharmacoTableau.ouvrir(), () => { charge = null; });
  };
  // Témoin : le pseudo (sans accents, en minuscules) du profil qui a ouvert le tableau sur l'appareil ; « 1 » (ancienne forme) vaut pour tout profil connecté.
  const simple = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const temoin = () => { let t = ""; try { t = localStorage.getItem(TEMOIN) || ""; } catch (e) {} const p = simple(moi().prenom); return Boolean(p && t && (t === "1" || t === p)); };
  // Une seule forme : l'étiquette « Tableau de bord » sous le nom du joueur connecté, dans le coin Pharmacomeeple (sous
  // « Déconnexion », .pm-qui de menu.js, que ce fichier ne modifie pas).
  const ICONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="12" width="4" height="8" rx="1.2" fill="#26076D"/><rect x="10" y="7" width="4" height="13" rx="1.2" fill="#26076D"/><rect x="16.5" y="3.5" width="4" height="16.5" rx="1.2" fill="#EC7739" stroke="#26076D" stroke-width="1.2"/></svg>';
  let etiquette = null, style = false;
  const habiller = () => {
    if (style) return;
    style = true;
    const st = document.createElement("style");
    // Le coin Pharmacomeeple (z-index 2 dans menu.js) passerait sous les cartes du catalogue posées plus bas dans la page
    // (« La poche surprise », z-index 2) : relevé d'un cran, seulement quand il porte l'étiquette.
    st.textContent = ".pm-haut:has(.pm-tdb-l){z-index:6}.pm-tdb-l{display:flex;justify-content:flex-end;margin-top:6px}"
      + ".pm-tdb-l button{display:inline-flex;align-items:center;gap:6px;padding:4px 10px 5px;background:#ECD567;color:#26076D;border:2px solid #26076D;border-radius:8px;box-shadow:2px 2px 0 #26076D;font:600 .64rem/1.2 var(--mono,\"IBM Plex Mono\",monospace);letter-spacing:.03em;text-transform:uppercase;transform:rotate(1.5deg);cursor:pointer}"
      + ".pm-tdb-l button:hover{background:#F3E38F}.pm-tdb-l button:active{transform:rotate(-1deg) translate(1px,1px);box-shadow:1px 1px 0 #26076D}"
      + ".pm-tdb-l button:focus-visible{outline:3px solid #EC7739;outline-offset:3px}.pm-tdb-l svg{width:15px;height:15px;flex:none}"
      + "@media print{.pm-tdb-l{display:none}}";
    document.head.appendChild(st);
  };
  const poser = () => {
    if (!document.body) return;
    const qui = document.querySelector(".pm-haut .pm-qui");
    const sousNom = Boolean(qui && !qui.hidden && temoin());
    if (!sousNom && etiquette) { etiquette.remove(); etiquette = null; }
    if (sousNom && (!etiquette || etiquette.previousElementSibling !== qui)) {
      habiller();
      if (etiquette) etiquette.remove();
      etiquette = document.createElement("div");
      etiquette.className = "pm-tdb-l";
      etiquette.innerHTML = '<button type="button" title="Tableau de bord (administration)" aria-label="Tableau de bord de fréquentation (administration)">' + ICONE + "Tableau de bord</button>";
      etiquette.querySelector("button").addEventListener("click", ouvrir);
      qui.after(etiquette);
    }
  };
  window.addEventListener("pm-tdb", poser); // tableau.js prévient quand le témoin change
  window.addEventListener("pharmaco-joueur", () => setTimeout(poser, 50)); // connexion ou déconnexion d'un joueur (menu.js suit le même signal)
  [1000, 3300].forEach(t => setTimeout(poser, t)); // menu.js montre le nom du joueur à 0,8 s et 3 s
  // Une autre adresse (#sapin, #pharmacogames…) referme le tableau s'il est ouvert.
  const parAdresse = () => { if (location.hash === "#tableau-de-bord") ouvrir(); else if (window.PharmacoTableau) window.PharmacoTableau.fermer(); };
  window.addEventListener("hashchange", parAdresse);
  const pret = () => { poser(); parAdresse(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pret); else pret();

  /* ---------- Journal des connexions ---------- */
  // Les journées gardées, rangées par joueur ("" : appareil sans joueur identifié), pour qu'un poste partagé ne mélange pas deux personnes.
  // Chaque journée : c connexions, m modules, hs heures de connexion, h dernière activité, a appareil, rp banderole de
  // rappel ; e : ce qui a déjà été envoyé.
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
    if (!S.d[k]) S.d[k] = { c: 1, m: [], hs: [heure()], h: Date.now(), a: appareil(), rp: [], e: { c: 0, m: [], hs: [], a: false, rp: [] } };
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
    return h === "#sapin" ? "sapin" : h === "#pharmacogames" || h === "#pharmacomeeple" ? "pharmacogames" : h === "#vote" ? "palmares" : h === "#arcade" ? (document.getElementById("arcade") ? "arcade" : "catalogue") : h === "#enquete" ? "enquete" : h === "#tableau-de-bord" ? "" : "catalogue";
  };
  connexion(true); noter(route());
  window.addEventListener("hashchange", () => { connexion(); noter(route()); });
  window.addEventListener("pharmaco-joueur", () => noter(route())); // enigme.js : un joueur vient de s'identifier (ou de se déconnecter)
  document.addEventListener("visibilitychange", () => { if (!document.hidden) connexion(); else if (envoi) { clearTimeout(envoi); envoyer(); } });
  // Podcast : un appui sur son bouton de lecture. Enquête : son bloc vu à l'écran.
  document.addEventListener("click", e => { if (e.target && e.target.closest && e.target.closest(".pc-go")) noter("podcast"); }, true);
  // Pharmadoku et blind test (demande du pharmacien, 21 décembre) : un toucher dans leur bloc de la goutte du sapin
  // (.ct-sapin de casse-tete-sapin.js, .bt-sapin de blind-test-sapin.js, lus sans y toucher).
  document.addEventListener("click", e => { const t = e.target && e.target.closest ? e.target : null; if (!t) return; if (t.closest(".ct-sapin")) noter("pharmadoku"); else if (t.closest(".bt-sapin")) noter("blind"); }, true);
  // Banderole de rappel (rappel.js, .rp sous la citation du jour) : vue à l'écran, déroulée (« Tirer pour dérouler »),
  // étiquette suivie. Joueur identifié seulement ; une fois par jour et par geste.
  const noterRp = geste => {
    if (!geste || !moi().prenom) return;
    const f = fiche();
    if (!f.rp) f.rp = [];
    if (!f.rp.includes(geste)) { f.rp.push(geste); plusTard(); }
    garder();
  };
  const aLEcran = el => { if (!el || el.hidden) return false; const r = el.getBoundingClientRect(); return r.height > 0 && r.top < innerHeight * 0.85 && r.bottom > innerHeight * 0.15; };
  const regarderRp = () => { if (aLEcran(document.querySelector(".rp"))) noterRp("vu"); };
  document.addEventListener("click", e => {
    const t = e.target && e.target.closest ? e.target : null, rp = t && t.closest(".rp");
    if (!rp) return;
    const b = t.closest(".rp-plus");
    if (b) return setTimeout(() => { if (b.getAttribute("aria-expanded") === "true") noterRp("ouvert"); }, 0);
    const a = t.closest("a");
    if (!a) return;
    noterRp(a.hasAttribute("data-rpv") ? "brigade" : a.getAttribute("href") === "#vote" ? "hype" : a.classList.contains("g") ? "goutte" : a.hasAttribute("data-rp") ? "porte" : "");
  }, true);
  // Vote de la Hype (demande du pharmacien, 22 décembre) : usage de la centrifugeuse (vote-carrousel.js, lue dans la page
  // sans y toucher : affiche de l'accueil .vk-une, fenêtre .vk-fen, bloc #vkBloc, « bulletin détaillé » .vk-pl) et voie
  // de chaque vote enregistré : fenêtre de l'accueil, centrifugeuse du palmarès, bulletin détaillé (#vtForm), fiche du
  // catalogue (.vt-fb, .vt-fp), retrait. Joueur identifié seulement ; une fois par jour et par geste. Retrait : bulletin retiré, ou un choix retiré à la centrifugeuse. Le vote est relevé
  // à la réponse du serveur : la demande à /api/votes est observée au passage, jamais modifiée ni retenue.
  const noterVc = geste => {
    if (!geste || !moi().prenom) return;
    const f = fiche();
    if (!f.vc) f.vc = [];
    if (!f.vc.includes(geste)) { f.vc.push(geste); plusTard(); }
    garder();
  };
  let zone = "", zoneT = 0;
  const viser = e => {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const z = t.closest(".vk-fen") ? "fen" : t.closest("#vkBloc") ? "cen" : t.closest(".vt-fb,.vt-fp") ? "fic" : t.closest("#vtForm") ? "bul" : "";
    if (z) { zone = (z === "fen" || z === "cen") && t.closest('[data-a="retirer"]') ? "ret" : z; zoneT = Date.now(); } // « ret » : un choix retiré à la centrifugeuse (le bulletin repart sans lui)
    if (t.closest(".vk-une")) noterVc("fenetre");
    else if (z === "fen" || z === "cen") {
      const b = t.closest(".vk-pl");
      if (b) setTimeout(() => { if (b.getAttribute("aria-expanded") === "true") noterVc("detail"); }, 0);
      else noterVc("tourne");
    }
  };
  document.addEventListener("pointerdown", viser, true);
  document.addEventListener("click", viser, true);
  const regarderVc = () => { if (aLEcran(document.querySelector(".vk-une"))) noterVc("affiche"); if (aLEcran(document.querySelector("#vkBloc"))) noterVc("vu"); };
  try {
    const natif = window.fetch;
    if (typeof natif === "function") window.fetch = function (u, o) {
      const p = natif.apply(this, arguments);
      try {
        if (typeof u === "string" && u.split("?")[0] === "/api/votes" && o && o.method === "POST" && typeof o.body === "string") {
          const b = JSON.parse(o.body);
          if (b && (b.retirer || b.jeu || b.cats)) {
            const z = Date.now() - zoneT < 15000 ? zone : "";
            const voie = b.retirer || z === "ret" ? "retrait" : "v-" + (document.querySelector(".vk-fen") ? "fen" : z || "bul");
            p.then(r => { if (r && r.ok) noterVc(voie); }, () => {});
          }
        }
      } catch (e) {}
      return p;
    };
  } catch (e) {}
  [2500, 6000].forEach(t => setTimeout(regarderRp, t)); // le rouleau se pose après la lecture de /api/enigme
  [3000, 7000].forEach(t => setTimeout(regarderVc, t));
  window.addEventListener("hashchange", () => setTimeout(regarderVc, 1500));
  window.addEventListener("hashchange", () => setTimeout(regarderRp, 1500));
  let regard = 0;
  window.addEventListener("scroll", () => {
    if (regard) return;
    regard = setTimeout(() => {
      regard = 0;
      regarderRp(); regarderVc();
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
      const rp = f.rp || [], drp = rp.filter(x => !(e.rp || []).includes(x)), vc = f.vc || [], dvc = vc.filter(x => !(e.vc || []).includes(x));
      const dm = f.m.filter(x => !e.m.includes(x)), dh = f.hs.filter(x => !e.hs.includes(x)), dc = Math.max(0, f.c - e.c);
      if (!dc && !dm.length && !dh.length && !drp.length && !dvc.length && e.a) continue;
      L.push({ k, r: Object.assign({ j, c: f.c, m: f.m.slice(), a: f.a || "o", h: f.h, dc, dm, dh, n: !e.a }, rp.length ? { rp: rp.slice() } : {}, vc.length ? { vc: vc.slice() } : {}), avant: e, snap: { c: f.c, m: f.m.slice(), hs: f.hs.slice(), a: true, rp: rp.slice(), vc: vc.slice() } });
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
