/* Salle d'arcade des Pharmacogames (demandes du pharmacien, 23 décembre) : pour continuer à jouer après les fêtes. Ligne « propre
   au site » en fin d'index.html ; rien d'autre du site n'est modifié. Ce fichier ne fait que quatre choses : suivre deux dates,
   heure de Paris, lues sur le serveur et jamais sur l'appareil (demande du pharmacien, 23 décembre au soir) : le 1er janvier 2027 à minuit,
   l'annonce seule, et le 6 à minuit, tous les jeux du concours clos, la salle ; poser la page « Arcade » (#arcade, demande du
   pharmacien, 30 décembre : un module à part, avec ses deux entrées et son palmarès), que arcade/module.js remplit ; poser une affiche à l'accueil (annonce sans lien, puis invitation à jouer) ; lire et déposer les scores du tableau commun. ?arcade=non coupe tout.

   Contrat du serveur (/api/arcade, à part du concours, tenu par l'orchestration ; tant qu'il manque, les scores restent sur l'appareil) :
   GET  -> 200 { t: { bowling: [["ABC", 12000, 5], …], … }, g: [["ABC", 87, 14], …] } : vingt lignes par jeu au plus, triées ; initiales, score, niveau, puis meilleure médaille de
   la partie (0 aucune, 1 bronze, 2 argent, 3 or, 4 platine ; facultative, absente = 0) ; ni nom ni pseudo.
   POST { code, prenom, jeu, score, niveau, initiales, medaille } -> 200 { t }, 401 code, 403 avenir (avant le 6 janvier) ou joueur (sans fiche),
   400 jeu, score, initiales ou prises (initiales d'un autre joueur). Score : entier (à l'unité depuis le 31 décembre, pour que deux essais ne finissent pas à égalité), 3 000 x (1 + n/2) au plus par niveau joué (n = 0 au premier).
   POST { action: "partie", code, prenom, jeu, score, niveau, duree, stats: { clé: entier }, initiales?, id? } -> 200 { g } : à chaque partie finie ; id déjà reçu : rien n'est recompté ;
   statistiques du joueur (clés du jeu, plus quatre communes à toutes les bornes : mbr, mar, mor, mpl, niveaux médaillés), et grand chelem g (dix premiers : initiales, points, bornes jouées). Points : somme sur les 47 bornes (celles déjà libérées, arcade/donnees.js) du meilleur
   niveau atteint par le joueur, dix au plus par borne, 470 au plus ; à égalité, la plus grande somme de meilleurs scores. Un joueur qui n'a
   encore jamais donné d'initiales n'y paraît pas.
   Coupes (arcade/coupe.js) : le total d'une coupe se dépose par le même POST, jeu "coupe-<id>" (treize identifiants, champ id de COUPES), niveau = circuit
   (1 Espoirs, 2 Pro, 3 Élite), score multiple de 10, 9 000, 24 000 et 52 500 au plus (3, 4 et 5 épreuves) ; rendu dans t comme une borne, hors grand chelem. Le GET rend aussi
   w, la semaine : { d: lundi, j: [[initiales, points, bornes], …], a: trois premiers
   de la semaine passée } ; c, championnat de l'équipe : [["ABC", 45210, 6], …], dix premiers : initiales, somme des meilleurs totaux du joueur sur les treize coupes, coupes courues.
   POST { action: "stats", code, prenom } -> 200 { s, i? } : ses initiales i, s'il en a, et les statistiques du joueur connecté, de même forme que sur l'appareil (scores.partie) ;
   lecture seule. Toute autre réponse : la page des statistiques garde celles de l'appareil et le dit. */
(() => {
  if (/[?&]arcade=non\b/.test(location.search)) return;
  const ANNONCE = Date.UTC(2026, 11, 31, 23), OUVRE = Date.UTC(2027, 0, 5, 23), API = "/api/arcade", CLE = "pm-arcade-scores", NB = 20;
  let T = {}, G = [], C = [], S7 = null, K = null, Q = [], O = [], pourQui = "", commun = false, frais = false, ecart = null, demande = 0, une = null, annonce = false, ouvert = false, pose = false;
  const q = s => document.querySelector(s), acces = () => window.PharmacoAcces, joueur = () => (acces() && acces().identite && acces().identite()) || null;
  const siens = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch (e) { return {}; } };

  /* ---------- Heure et scores ---------- */
  // Date du jour à Paris, d'après l'heure du serveur : c'est elle qui libère les lots (arcade/donnees.js).
  const jour = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(Date.now() + (ecart || 0));
  const noter = r => { const d = Date.parse(r.headers.get("date") || ""); if (d) ecart = d - Date.now(); };
  // Un joueur connecté reçoit en plus k, les détails de chaque joueur (action salle) ; un visiteur, ou un refus, la lecture publique.
  async function lire() {
    frais = false; if (!commun) T = siens(); const m = joueur(), code = m && acces().code && acces().code(); let r = code ? await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "salle", code, prenom: m.pseudo }) }).catch(() => null) : null; if (!r || !r.ok) r = await fetch(API, { cache: "no-store" });
    const j = r.ok ? await r.json().catch(() => null) : null;
    if (j && j.t) { commun = frais = true; T = j.t; G = Array.isArray(j.g) ? j.g : []; C = Array.isArray(j.c) ? j.c : []; S7 = j.w && Array.isArray(j.w.j) ? j.w : null; K = j.k && Array.isArray(j.k.j) ? j.k : null; Q = Array.isArray(j.q) ? j.q : []; O = Array.isArray(j.o) ? j.o : []; pourQui = K && m ? m.pseudo : ""; } // une panne passagère ne renvoie pas les scores sur l'appareil
    if (frais) envoyer(); // parties restées sur l'appareil
    if (r.ok) noter(r); else { r = await fetch("/api/enigme", { cache: "no-store" }); if (r.ok) noter(r); } // une page 404 gardée en cache donnerait une vieille heure
  }
  const scores = {
    lire, jour, commun: () => commun, frais: () => frais, // frais : la dernière lecture du serveur a réussi
     grand: () => G, semaine: () => S7, classements: () => (joueur() && joueur().pseudo === pourQui ? K : null), disciplines: () => Q, joueur, table: n => (Array.isArray(T[n]) ? T[n] : []),
    // Rend true, ou le motif du refus.
    async deposer(jeu, score, niveau, initiales, medaille) {
      if (!commun) { const L = siens(); L[jeu] = (L[jeu] || []).concat([[initiales, score, niveau, medaille || 0]]).sort((a, b) => b[1] - a[1]).slice(0, NB); try { localStorage.setItem(CLE, JSON.stringify(L)); } catch (e) {} T = L; return true; }
      const m = joueur(), code = acces() && acces().code(); if (!m || !code) return "joueur";
      const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, prenom: m.pseudo, jeu, score, niveau, initiales, medaille: medaille || 0 }) }), j = await r.json().catch(() => ({}));
      if (r.ok && j.t) { T = j.t; try { localStorage.setItem(cleIni(), JSON.stringify(initiales)); } catch (e) {} return true; }
      return r.status === 401 || j.error === "joueur" ? "joueur" : j.error === "initiales" || j.error === "prises" ? j.error : "serveur";
    },
  };

  // Statistiques (demande du pharmacien, 23 décembre) : chaque partie finie est comptée sur l'appareil, et au serveur pour un joueur connecté.
  // Par jeu : p parties, t secondes, b meilleur score, n meilleur niveau, s somme des scores, e parties finies à chaque niveau (dix, le dernier regroupe la suite), d vingt derniers scores, k { clé: [somme, meilleur] }.
  const cleSt = () => (joueur() && acces().cle ? acces().cle("pm-arcade-stats") : "pm-arcade-stats"), mesStats = () => { try { return JSON.parse(localStorage.getItem(cleSt())) || {}; } catch (e) { return {}; } };
  // Initiales de sa dernière entrée au tableau, rangées par joueur (sur un poste partagé, celles du précédent ne sont pas les siennes) ; sans joueur connecté, celles de l'appareil.
  const cleIni = () => (joueur() && acces().cle ? acces().cle("pm-arcade-ini") : "pm-arcade-ini"), INI = () => { try { return JSON.parse(localStorage.getItem(cleIni())) || ""; } catch (e) { return ""; } };
  scores.stats = mesStats; scores.initiales = INI;
  // Meilleur niveau d'une borne : celui de l'appareil ou celui du serveur (parties jouées ailleurs, relues à l'arrivée et au changement de joueur), le plus haut des deux.
  let NIV = {}, qui = "";
  scores.niveau = n => Math.max((mesStats()[n] || { n: 0 }).n, joueur() && joueur().pseudo === qui && NIV[n] || 0);
  scores.niveaux = async () => { const m = joueur(), s = await scores.statsServeur().catch(() => null); if (!s || !m) return; qui = m.pseudo; NIV = {}; for (const k in s) NIV[k] = Number(s[k] && s[k].n) || 0; };
  // Coupes et championnat (arcade/coupe.js) : progression gardée sur l'appareil, par joueur ; le total d'une coupe se dépose comme un score.
  const cleCp = () => (joueur() && acces().cle ? acces().cle("pm-arcade-coupes") : "pm-arcade-coupes");
  scores.coupes = () => { try { return JSON.parse(localStorage.getItem(cleCp())) || {}; } catch (e) { return {}; } };
  scores.garderCoupes = v => { try { localStorage.setItem(cleCp(), JSON.stringify(v)); } catch (e) {} };
  scores.championnat = () => C;
  scores.partie = (jeu, o) => {
    const S = mesStats(), x = S[jeu] || (S[jeu] = { p: 0, t: 0, b: 0, n: 0, s: 0, d: [], k: {} }); x.p++; x.e = x.e || new Array(10).fill(0); x.e[Math.min(10, o.niveau) - 1]++; x.t += o.duree; x.b = Math.max(x.b, o.score); x.n = Math.max(x.n, o.niveau); x.s += o.score; x.d = x.d.concat(o.score).slice(-20);
    for (const c in o.stats) { const v = x.k[c] || (x.k[c] = [0, 0]); v[0] += o.stats[c]; v[1] = Math.max(v[1], o.stats[c]); } try { localStorage.setItem(cleSt(), JSON.stringify(S)); } catch (e) {}
    if (!joueur()) return Promise.resolve();
    const c = cleEnv(); ranger(c, file(c).concat(Object.assign({ id: Array.from(crypto.getRandomValues(new Uint8Array(9)), v => v.toString(36).padStart(2, "0")).join(""), jeu }, o)).slice(-20)); return envoyer();
  };
  // Envoi des parties (demande de la session parente, 30 décembre) : chacune attend sur l'appareil, au nom de qui l'a jouée (vingt au plus), et n'en sort qu'à la
  // réponse du serveur. Coupure ou erreur 5xx : renvoyée à la partie suivante ou à la prochaine lecture du tableau. Code périmé (401) : gardée jusqu'à la prochaine connexion. Autre refus 4xx, donc de la partie elle-même : abandonnée.
  // id, le même à chaque renvoi : si seule la réponse s'est perdue, le serveur reconnaît la partie et ne la compte pas deux fois.
  const memoire = {}, cleEnv = () => (acces().cle ? acces().cle("pm-arcade-envoi") : "pm-arcade-envoi"), file = c => { if (memoire[c]) return memoire[c]; try { const L = JSON.parse(localStorage.getItem(c)); return Array.isArray(L) ? L : []; } catch (e) { return []; } };
  const ranger = (c, L) => { try { L.length ? localStorage.setItem(c, JSON.stringify(L)) : localStorage.removeItem(c); delete memoire[c]; } catch (e) { memoire[c] = L; } };
  async function vider() {
    const m = joueur(), code = acces() && acces().code(); if (!commun || !m || !code) return; const c = cleEnv();
    for (let x; (x = file(c)[0]) && joueur() && joueur().pseudo === m.pseudo;) {
      let r; try { r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, signal: AbortSignal.timeout ? AbortSignal.timeout(15000) : undefined, body: JSON.stringify(Object.assign({ action: "partie", code, prenom: m.pseudo }, x, INI() ? { initiales: INI() } : {})) }); } catch (e) { return; }
      const j = await r.json().catch(() => ({})); if (r.status >= 500 || r.status === 401 || j.error === "avenir") return; ranger(c, file(c).filter(y => y.id !== x.id));
      if (Array.isArray(j.g)) G = j.g;
    }
  }
  let envoi = Promise.resolve(); const envoyer = () => (envoi = envoi.then(vider).catch(() => {})); // un envoi à la fois

  scores.statsServeur = async () => {
    const m = joueur(), code = acces() && acces().code(); if (!commun || !m || !code) return null;
    const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "stats", code, prenom: m.pseudo }) }), j = r.ok ? await r.json().catch(() => null) : null;
    // i, facultatif : ses initiales, pour repérer ses lignes sur un appareil où il ne les a jamais saisies.
    if (j && /^[A-Z0-9]{3}$/.test(j.i) && joueur() && joueur().pseudo === m.pseudo) try { localStorage.setItem(cleIni(), JSON.stringify(j.i)); } catch (e) {}
    if (j) { H = j.h && typeof j.h === "object" ? j.h : null; deQui = m.pseudo; }
    return j && j.s && typeof j.s === "object" ? j.s : null;
  };
  // Progression du joueur par semaine (champ h de l'action stats), pour arcade/classements.js ; rien pour un autre joueur du même appareil.
  let H = null, deQui = ""; scores.historique = () => (joueur() && joueur().pseudo === deQui ? H : null);

  /* ---------- Ouverture ---------- */
  // Rien n'est demandé tant que l'appareil se croit loin du 1er janvier ; ensuite l'heure du serveur décide seule, relue à chacune des deux dates.
  async function guetter() {
    if (ouvert || document.hidden) return; const ici = Date.now(), cap = annonce ? OUVRE : ANNONCE;
    if (ecart === null ? ici < ANNONCE - 864e5 : ici + ecart < cap) return;
    if (demande && ici - demande < 6e4) return; demande = ici;
    let lu = false;
    try { if (ici + (ecart || 0) >= OUVRE) { await lire(); lu = true; } else noter(await fetch("/api/enigme", { cache: "no-store" })); } catch (e) { return; }
    const la = ecart === null ? 0 : Date.now() + ecart; if (la >= ANNONCE) annonce = true;
    if (la >= OUVRE) { if (!lu) await lire().catch(() => {}); ouvert = true; clearInterval(tic); ouvrir(); }
    if (annonce) affiche();
  }
  const tic = setInterval(guetter, 15000); document.addEventListener("visibilitychange", guetter); addEventListener("hashchange", () => { guetter(); if (une) une.hidden = !accueil(); vuePage(); ouvrir(); });

  /* ---------- La page « Arcade » ---------- */
  const charge = (nom, src) => (window[nom] ? Promise.resolve() : new Promise((ok, ko) => { const e = document.createElement("script"); e.src = src; e.onload = ok; e.onerror = ko; document.head.append(e); }));
  const feuille = src => new Promise(ok => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = src; l.onload = l.onerror = ok; document.head.append(l); });
  // Posée au 6 janvier, une fois la page Pharmacogames là (c'est elle qui connaît le joueur) ; ses fichiers attendent la première visite.
  let page = null;
  function vuePage() {
    if (!page) return; const on = location.hash === "#arcade"; page.hidden = !on; if (!on) return;
    document.querySelectorAll("#avent,.ind,.bar,main").forEach(e => { e.hidden = true; }); page.scrollIntoView({ block: "start" });
  }
  async function ouvrir() {
    if (!ouvert || !q("#pharmacogames")) return;
    if (!page) { page = document.createElement("section"); page.id = "arcade"; page.className = "arc"; page.hidden = true; page.setAttribute("aria-label", "Salle d'arcade"); q("#pharmacogames").insertAdjacentElement("afterend", page); vuePage(); }
    if (pose || page.hidden) return; pose = true; const y = scrollY; // la page, encore vide, est trop courte pour défiler jusqu'à elle : on y revient une fois remplie
    try { await Promise.all([feuille("arcade/salle.css"), feuille("arcade/module.css"), feuille("arcade/classements.css"), feuille("arcade/trouver.css"), charge("PharmacoClassements", "arcade/classements.js").catch(() => {}), charge("PharmacoEffets", "arcade/effets.js").catch(() => {}), charge("PharmacoArcadeJeux", "arcade/donnees.js"), charge("PharmacoArcade", "arcade/niveaux.js"), charge("PharmacoSalle", "arcade/salle.js"), charge("PharmacoArcadeModule", "arcade/module.js")]); window.PharmacoArcadeOuvrir(window.PharmacoArcadeToutOuvert ? "" : jour()); window.PharmacoArcadeModule(page, scores); if (!page.hidden && scrollY === y) page.scrollIntoView({ block: "start" }); } catch (e) { pose = false; page.innerHTML = '<p class="arc-ko" role="alert">La salle n\'a pas pu se charger : la connexion a peut-être flanché.</p><div class="arc-bt"><button type="button" style="min-height:44px">Réessayer</button></div>'; page.querySelector("button").onclick = e => { e.target.disabled = true; e.target.textContent = "Chargement…"; ouvrir(); }; }
  }
  // La page Pharmacogames n'existe qu'une fois son serveur joint (enigme.js).
  const vue = new MutationObserver(() => { if (!q("#pharmacogames")) return; vue.disconnect(); ouvrir(); if (annonce) affiche(); }); vue.observe(document.body, { childList: true, subtree: true });

  /* ---------- L'affiche de l'accueil ---------- */
  const accueil = () => !location.hash || location.hash === "#";
  const BORNE = k => '<svg viewBox="0 0 40 66" aria-hidden="true"><path d="M5 3h30v14l3 5v41H2V22l3-5z" fill="#2C0B7C" stroke="#1A0550" stroke-width="2"/><rect x="5" y="3" width="30" height="9" rx="2" fill="' + k + '"/><rect x="8" y="15" width="24" height="18" rx="2" fill="#FFF3B8"/><path d="M12 28l5-7 4 4 3-5 4 8z" fill="' + k + '"/><path d="M4 38h32l-3 6H7z" fill="#4A22B0"/><circle cx="13" cy="40" r="2.600" fill="#EC7739"/><circle cx="23" cy="41" r="1.800" fill="#ECD567"/><circle cx="29" cy="41" r="1.800" fill="#E5B4D9"/><rect x="15" y="50" width="10" height="5" rx="1" fill="#0E0229" stroke="#B9A6F0"/></svg>';
  const CSS = `@font-face{font-family:"Lilita One";src:url(fonts/lilita-one-latin-400-normal.woff2);font-display:swap}
.jc-une{display:flex;align-items:center;gap:12px;width:100%;max-width:58ch;margin:18px 0 0;padding:12px 14px;border:4px solid #E3A92B;border-radius:18px;color:#FFFBF2;background:radial-gradient(80% 120% at 20% 50%,#6A3BD6,transparent 70%),#26076D;box-shadow:inset 0 0 0 2px #7A4306,0 0 0 2px #7A4306,6px 6px 0 2px var(--shadow,#0003);text-align:left;text-decoration:none;font:600 .92rem/1.25 var(--display,sans-serif)}
.jc-une[hidden]{display:none}div.jc-une em{background:none;color:#FFE27A;box-shadow:inset 0 0 0 2px #FFE27A}.jc-une b{display:block;margin-bottom:3px;font:400 1.36rem/1 "Lilita One",var(--display,sans-serif);color:#FFE27A;text-wrap:balance}.jc-une>span:nth-child(2){flex:1;min-width:0}
.jc-une em{flex:none;padding:10px 15px 11px;border-radius:13px;font:400 1.12rem/1 "Lilita One",var(--display,sans-serif);color:#3B1D00;background:linear-gradient(#FFF1A8,#F4CB45 55%,#E3A92B);box-shadow:inset 0 2px 0 #fff,0 4px 0 #93600F}a.jc-une:active em{transform:translateY(3px);box-shadow:0 1px 0 #93600F}
.jc-une:focus-visible{outline:3px solid #EC7739;outline-offset:4px}.jc-une i{flex:none;display:flex;width:84px}.jc-une i svg{width:36px;margin-right:-12px}.jc-une i svg:nth-child(2){width:42px;margin-top:-4px;z-index:1}@media(max-width:380px){.jc-une i{width:42px}.jc-une i svg:not(:nth-child(2)){display:none}}`;
  function affiche() {
    const p = q(".hero .pensee"), etat = ouvert ? "ouverte" : "annonce"; if (!p || !q("#pharmacogames") || (une && une.dataset.etat === etat)) return;
    if (!une) { const s = document.createElement("style"); s.textContent = CSS; document.head.append(s); }
    const e = document.createElement(ouvert ? "a" : "div"); e.className = "jc-une"; e.dataset.etat = etat; if (ouvert) e.href = "#arcade"; e.hidden = !accueil();
    e.innerHTML = "<i>" + ["#EC7739", "#ECD567", "#E5B4D9"].map(BORNE).join("") + "</i><span><b>" + (ouvert ? "La salle d'arcade est ouverte</b>Le concours est fini, pas la partie : " + (jour() < "2027-01-24" ? "cinq nouvelles bornes tous les deux jours, jusqu'au 24 janvier." : "quarante-huit bornes à faire chauffer.") + "</span><em>Jouer</em>" : "Une salle d'arcade en préparation</b>Libération par lots : cinq bornes le 6 janvier, puis cinq de plus tous les deux jours, jusqu'au 24.</span><em>6 janv.</em>");
    if (une) une.replaceWith(e); else p.insertAdjacentElement("afterend", e); une = e;
    if (ouvert && O.some(t => t.phase === "inscriptions" || t.phase === "poules")) charge("PharmacoTournoisAvis", "arcade/tournois-avis.js").then(() => window.PharmacoTournoisAvis(), () => {}); // avis au joueur placé dans une poule
  }
  guetter();
})();
