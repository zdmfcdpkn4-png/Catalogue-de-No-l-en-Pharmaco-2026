/* Salle d'arcade des Pharmacogames (demandes du pharmacien, 23 décembre) : pour continuer à jouer après les fêtes. Ligne « propre
   au site » en fin d'index.html ; rien d'autre du site n'est modifié. Ce fichier ne fait que quatre choses : attendre l'ouverture,
   le 1er janvier 2027 à minuit (demande du pharmacien, 23 décembre au soir ; d'abord le 5), heure de Paris, lue sur le serveur et jamais
   sur l'appareil, les deux bornes de la finale restant sous scellé jusqu'au 5, leur porte étant classée jusqu'au 4 au soir (FIN_PORTE) ; poser la salle (arcade/salle.js) en haut
   de la page Pharmacogames ; poser une affiche à l'accueil ; lire et déposer les scores du tableau commun. ?arcade=non coupe tout.

   Contrat du serveur (/api/arcade, à part du concours, tenu par l'orchestration ; tant qu'il manque, les scores restent sur l'appareil) :
   GET  -> 200 { t: { bowling: [["ABC", 12000, 5], …], … } } : cinq lignes par jeu au plus, triées ; initiales, score, niveau ; ni nom ni pseudo.
   POST { code, prenom, jeu, score, niveau, initiales } -> 200 { t }, 401 code, 403 avenir (avant le 1er janvier, avant le 5 pour tir et
   badminton) ou joueur (sans fiche),
   400 jeu, score ou initiales. Score : multiple de 10, 3 000 x (1 + n/2) au plus par niveau joué (n = 0 au premier). */
(() => {
  if (/[?&]arcade=non\b/.test(location.search)) return;
  const OUVRE = Date.UTC(2026, 11, 31, 23), CLOTURE = Date.UTC(2027, 0, 4, 23), FINALE = ["tir", "badminton"], API = "/api/arcade", CLE = "pm-arcade-scores", NB = 5;
  let T = {}, commun = false, ecart = null, demande = 0, une = null, ouvert = false, pose = false;
  const q = s => document.querySelector(s), acces = () => window.PharmacoAcces, joueur = () => (acces() && acces().identite && acces().identite()) || null;
  const siens = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } };

  /* ---------- Heure et scores ---------- */
  const fini = () => ecart !== null && Date.now() + ecart >= CLOTURE; // le concours est clos, à l'heure du serveur
  const noter = r => { const d = Date.parse(r.headers.get("date") || ""); if (d) ecart = d - Date.now(); };
  async function lire() {
    let r = await fetch(API, { cache: "no-store" }); const j = r.ok ? await r.json().catch(() => null) : null;
    if (j && j.t) { commun = true; T = j.t; } else if (!commun) T = siens(); // une panne passagère ne renvoie pas les scores sur l'appareil
    if (r.ok) noter(r); else { r = await fetch("/api/enigme", { cache: "no-store" }); if (r.ok) noter(r); } // une page 404 gardée en cache donnerait une vieille heure
  }
  const scores = {
    lire, commun: () => commun, fini, clos: n => FINALE.includes(n) && !fini(), joueur, table: n => (Array.isArray(T[n]) ? T[n] : []),
    // Rend true, ou le motif du refus.
    async deposer(jeu, score, niveau, initiales) {
      if (!commun) { const L = siens(); L[jeu] = (L[jeu] || []).concat([[initiales, score, niveau]]).sort((a, b) => b[1] - a[1]).slice(0, NB); try { localStorage.setItem(CLE, JSON.stringify(L)); } catch (e) {} T = L; return true; }
      const m = joueur(), code = acces() && acces().code(); if (!m || !code) return "joueur";
      const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, prenom: m.pseudo, jeu, score, niveau, initiales }) }), j = await r.json().catch(() => ({}));
      if (r.ok && j.t) { T = j.t; return true; }
      return r.status === 401 || j.error === "joueur" ? "joueur" : j.error === "initiales" ? "initiales" : "serveur";
    },
  };

  /* ---------- Ouverture ---------- */
  // Rien n'est demandé tant que l'appareil se croit loin du 1er janvier ; ensuite l'heure du serveur décide seule.
  async function guetter() {
    if (ouvert || document.hidden) return; const ici = Date.now();
    if (ecart === null ? ici < OUVRE - 864e5 : ici + ecart < OUVRE) return;
    if (ici - demande < 6e4 && demande) return; demande = ici;
    try { await lire(); } catch (e) { return; }
    if (ecart !== null && Date.now() + ecart >= OUVRE) { ouvert = true; clearInterval(tic); affiche(); ouvrir(); }
  }
  const tic = setInterval(guetter, 15000); document.addEventListener("visibilitychange", guetter); addEventListener("hashchange", () => { guetter(); if (une) une.hidden = !accueil(); ouvrir(); });

  /* ---------- La salle, en haut de la page Pharmacogames ---------- */
  const charge = (nom, src) => (window[nom] ? Promise.resolve() : new Promise((ok, ko) => { const e = document.createElement("script"); e.src = src; e.onload = ok; e.onerror = ko; document.head.append(e); }));
  const feuille = () => new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "arcade/salle.css"; l.onload = l.onerror = ok; document.head.append(l); });
  async function ouvrir() {
    const page = q("#pharmacogames"), tete = page && page.querySelector(".adv-head:not(.eg-enq-head)");
    if (!ouvert || pose || !tete || page.hidden || page.classList.contains("eg-vue-enq")) return; pose = true;
    try { await Promise.all([feuille(), charge("PharmacoArcadeJeux", "arcade/donnees.js"), charge("PharmacoArcade", "arcade/niveaux.js"), charge("PharmacoSalle", "arcade/salle.js")]); window.PharmacoSalle(tete, scores); } catch (e) { pose = false; }
  }
  // La page Pharmacogames n'existe qu'une fois son serveur joint (enigme.js).
  const vue = new MutationObserver(() => { if (!q("#pharmacogames")) return; vue.disconnect(); new MutationObserver(ouvrir).observe(q("#pharmacogames"), { attributes: true, attributeFilter: ["hidden", "class"] }); ouvrir(); if (ouvert) affiche(); }); vue.observe(document.body, { childList: true, subtree: true });

  /* ---------- L'affiche de l'accueil ---------- */
  const accueil = () => !location.hash || location.hash === "#";
  const BORNE = k => '<svg viewBox="0 0 40 66" aria-hidden="true"><path d="M5 3h30v14l3 5v41H2V22l3-5z" fill="#2C0B7C" stroke="#1A0550" stroke-width="2"/><rect x="5" y="3" width="30" height="9" rx="2" fill="' + k + '"/><rect x="8" y="15" width="24" height="18" rx="2" fill="#FFF3B8"/><path d="M12 28l5-7 4 4 3-5 4 8z" fill="' + k + '"/><path d="M4 38h32l-3 6H7z" fill="#4A22B0"/><circle cx="13" cy="40" r="2.600" fill="#EC7739"/><circle cx="23" cy="41" r="1.800" fill="#ECD567"/><circle cx="29" cy="41" r="1.800" fill="#E5B4D9"/><rect x="15" y="50" width="10" height="5" rx="1" fill="#0E0229" stroke="#B9A6F0"/></svg>';
  const CSS = `@font-face{font-family:"Lilita One";src:url(fonts/lilita-one-latin-400-normal.woff2);font-display:swap}
.jc-une{display:flex;align-items:center;gap:12px;width:100%;max-width:58ch;margin:18px 0 0;padding:12px 14px;border:4px solid #E3A92B;border-radius:18px;color:#FFFBF2;background:radial-gradient(80% 120% at 20% 50%,#6A3BD6,transparent 70%),#26076D;box-shadow:inset 0 0 0 2px #7A4306,0 0 0 2px #7A4306,6px 6px 0 2px var(--shadow,#0003);text-align:left;text-decoration:none;font:600 .92rem/1.25 var(--display,sans-serif)}
.jc-une[hidden]{display:none}.jc-une b{display:block;margin-bottom:3px;font:400 1.36rem/1 "Lilita One",var(--display,sans-serif);color:#FFE27A;text-wrap:balance}.jc-une>span:nth-child(2){flex:1;min-width:0}
.jc-une em{flex:none;padding:10px 15px 11px;border-radius:13px;font:400 1.12rem/1 "Lilita One",var(--display,sans-serif);color:#3B1D00;background:linear-gradient(#FFF1A8,#F4CB45 55%,#E3A92B);box-shadow:inset 0 2px 0 #fff,0 4px 0 #93600F}.jc-une:active em{transform:translateY(3px);box-shadow:0 1px 0 #93600F}
.jc-une:focus-visible{outline:3px solid #EC7739;outline-offset:4px}.jc-une i{flex:none;display:flex;width:84px}.jc-une i svg{width:36px;margin-right:-12px}.jc-une i svg:nth-child(2){width:42px;margin-top:-4px;z-index:1}@media(max-width:380px){.jc-une i{width:42px}.jc-une i svg:not(:nth-child(2)){display:none}}`;
  function affiche() {
    const p = q(".hero .pensee"); if (une || !p || !q("#pharmacogames")) return;
    const s = document.createElement("style"); s.textContent = CSS; document.head.append(s);
    une = document.createElement("a"); une.className = "jc-une"; une.href = "#pharmacogames"; une.hidden = !accueil();
    une.innerHTML = "<i>" + ["#EC7739", "#ECD567", "#E5B4D9"].map(BORNE).join("") + "</i><span><b>La salle d'arcade est ouverte</b>" + (fini() ? "Le concours est fini, pas la partie : vingt-deux bornes à faire chauffer." : "Hors concours et à volonté : vingt bornes à faire chauffer, deux de plus le 5 janvier.") + "</span><em>Jouer</em>";
    p.insertAdjacentElement("afterend", une);
  }
  guetter();
})();
