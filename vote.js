/* Vote de la Hype et hall of fame.
   Propre au site Vercel : ce module parle à /api/votes (un bulletin par prénom, code d'équipe exigé).
   Un bulletin : une médaille par catégorie du catalogue (CATS), puis la plus grande Hype désignée parmi ses médaillés
   (décision du 30 novembre ; si le jeu désigné perd sa médaille, la distinction tombe). Le vote se clôt à la date donnée par le serveur (`ferme`) : la page l'annonce, puis retire le bulletin (`clos`).
   Il s'appuie sur les données du catalogue (G, CATS) et n'affiche rien si le serveur de vote
   ne répond pas, par exemple dans l'artefact claude.ai. */
(() => {
  if (typeof G === "undefined" || typeof CATS === "undefined" || !Array.isArray(G)) return;
  const API = "/api/votes", KEY = "pharmacotechnie-vote-2026";
  const q = s => document.querySelector(s);
  const h = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'").toLowerCase();
  const BY = new Map(G.map(g => [g.n, g]));
  let mem = {};
  try { mem = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { mem = {}; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) {} };
  // Interrupteur du groupe affiché (window.PharmacoGroupe, fourni par enigme.js) : pour la seule fiche qui compte dans les deux
  // groupes, le palmarès suit le groupe choisi aux Pharmacogames (un vote par groupe). Pour tous les autres, rien ne change.
  const codeVote = () => { try { const c = window.PharmacoGroupe && window.PharmacoGroupe.code(); if (c) return c; } catch (e) {} try { const c = window.PharmacoAcces && window.PharmacoAcces.code && window.PharmacoAcces.code(); if (c) return c; } catch (e) {} try { const c = (JSON.parse(localStorage.getItem("pharmacotechnie-enigme-2026") || "{}") || {}).code; if (c) return c; } catch (e) {} return mem.code || undefined; }; // le code du joueur identifié aux Pharmacogames, puis le code gardé par les Pharmacogames sur l'appareil (joueur déconnecté), passent avant le code gardé par le palmarès : un joueur du groupe restreint voit son groupe, même si l'appareil a gardé un jour le code d'équipe (signalé le 11 décembre)
  let votes = [], aConfirmer = "", sec, ferme = "", clos = false;
  // Sans code d'équipe : le décompte public des jeux (ni prénom ni bulletin). La page en refait des voix anonymes, que le
  // rendu compte comme les autres ; `anonyme` retire alors tout ce qui nomme un votant, `bulletins` garde leur nombre.
  let anonyme = false, bulletins = 0, hier = null; const catOuv = new Set(); // catOuv : tiroirs « Toutes les voix » ouverts // hier : les bulletins tels qu'à minuit (évolution depuis la veille)
  async function lirePublic() {
    let r;
    try { r = await call({ public: true }); } catch (e) { r = { status: 0, j: {} }; }
    anonyme = true; votes = []; bulletins = 0; hier = null;
    if (r.status === 200 && r.j.public) {
      etat(r.j); bulletins = r.j.n || 0;
      votes = recu((r.j.b || []).slice(0, 300).map(x => ({ p: "", g: x && x.g, c: x && x.c })));
      hier = Array.isArray(r.j.hier) ? recu(r.j.hier.slice(0, 300)) : null;
    }
    show(false);
    q("#vtHall").hidden = !votes.length;
    if (votes.length) render();
  }
  const KS = Object.keys(CATS).sort((a, b) => CATS[a].o - CATS[b].o);
  // Voix d'un bulletin dans une catégorie : seulement si le jeu est bien rangé dans cette catégorie du catalogue.
  const voixCat = (v, k) => { const g = v.c && v.c[k]; return g && BY.has(g) && BY.get(g).c === k ? g : ""; };
  // Bulletin remis d'aplomb d'après le catalogue : une médaille par catégorie (jeu bien rangé dans la sienne), et la plus
  // grande Hype seulement si elle est l'un de ces médaillés. Vote à l'ancien format (un jeu, sans catégorie) : ce jeu
  // reçoit la médaille de sa catégorie et la plus grande Hype.
  const normer = v => {
    const c = {};
    KS.forEach(k => { const g = voixCat(v, k); if (g) c[k] = g; });
    let g = v.g && BY.has(v.g) ? v.g : "";
    if (g) { const k = BY.get(g).c; if (!c[k]) c[k] = g; if (c[k] !== g) g = ""; }
    return { p: v.p, t: v.t, g, c };
  };
  const recu = L => (L || []).filter(Boolean).map(normer);
  const etat = j => { ferme = typeof j.ferme === "string" ? j.ferme : ""; clos = j.clos === true; };
  const jourFin = () => { const d = new Date(ferme + "T12:00:00Z"); return isNaN(d) ? "" : new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(d); };
  // Liste fermée des participants : elle arrive du serveur avec le classement (code d'équipe exigé). Quand elle existe,
  // le prénom se choisit dans un menu ; sans liste, la saisie libre reste. Le prénom mémorisé vaut s'il est dans la liste.
  let noms = [];
  function lister() {
    const sel = q("#vtNom"), avec = noms.length > 0;
    if (avec && sel.options.length !== noms.length + 1) {
      const garde = sel.value || noms.find(n => mem.prenom && norm(n) === norm(mem.prenom)) || "";
      sel.innerHTML = '<option value="">Choisir dans la liste</option>' + noms.map(n => '<option value="' + h(n) + '">' + h(n) + "</option>").join("");
      sel.value = garde;
    }
    sel.hidden = !avec; q("#vtPrenom").hidden = avec; q("#vtHint").hidden = avec;
  }

  // Médaille au logo de l'unité (or, argent, bronze), la même que celle des classements : ruban, disque frappé du logo, rang.
  const METAL = { 1: ["#F2C230", "#FFE89A", "Médaille d'or"], 2: ["#C9CEDA", "#F1F3F8", "Médaille d'argent"], 3: ["#D98A4E", "#F6C9A4", "Médaille de bronze"] };
  let nMed = 0;
  // Pastille d'évolution depuis la veille (demande du pharmacien, 1er décembre), la même pour les jeux, les joueurs et les
  // brigades : flèche en relief verte (places gagnées), rouge (places perdues), signe égal doré (stable), étoile violette
  // (nouveau au classement). d : places gagnées (rang d'hier moins rang du jour).
  const FLE = {
    up: '<path d="M8 1.6 14.6 8.4H10.6V14.4H5.4V8.4H1.4Z"/>',
    down: '<path d="M8 14.4 14.6 7.6H10.6V1.6H5.4V7.6H1.4Z"/>',
    eq: '<rect x="2" y="3.6" width="12" height="3.3" rx="1.2"/><rect x="2" y="9.1" width="12" height="3.3" rx="1.2"/>',
    neuf: '<path d="M8 1.2 10 5.6 14.8 6.1 11.2 9.3 12.2 14 8 11.6 3.8 14 4.8 9.3 1.2 6.1 6 5.6Z"/>'
  };
  const evo = (d, neuf) => {
    const k = neuf ? "neuf" : d > 0 ? "up" : d < 0 ? "down" : "eq", n = Math.abs(d || 0);
    const dit = neuf ? "Nouveau au classement depuis hier" : d > 0 ? n + (n > 1 ? " places gagnées" : " place gagnée") + " depuis hier" : d < 0 ? n + (n > 1 ? " places perdues" : " place perdue") + " depuis hier" : "Stable depuis hier";
    return '<span class="vt-evo ' + k + '" title="' + dit + '"><svg viewBox="0 0 16 16" aria-hidden="true"><g class="ep">' + FLE[k] + '</g><g class="fa">' + FLE[k] + "</g></svg>"
      + (n && !neuf ? '<b aria-hidden="true">' + n + "</b>" : "") + '<span class="sr">' + dit + "</span></span>";
  };
  // Rangs d'une liste de bulletins pour une clé (jeu de la plus grande Hype, ou médaille d'une catégorie) : rang de compétition.
  const rangsDe = (L, cle) => {
    const n = new Map();
    L.forEach(v => { const g = cle(v); if (g) n.set(g, (n.get(g) || 0) + 1); });
    const S = [...n].sort((a, b) => b[1] - a[1]), R = new Map();
    let r = 0;
    S.forEach((x, i) => { if (!i || x[1] !== S[i - 1][1]) r = i + 1; R.set(x[0], r); });
    return R;
  };
  const med = n => { const id = "vtm" + (++nMed); return '<svg class="vt-med" viewBox="0 0 120 150" role="img" aria-label="' + METAL[n][2] + ", rang " + n + '"><defs><radialGradient id="' + id + '" cx="35%" cy="28%" r="80%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="' + METAL[n][1] + '"/><stop offset="1" stop-color="' + METAL[n][0] + '"/></radialGradient></defs>'
    + '<path d="M34 4h22l14 46H48Z" fill="#EC7739" stroke="#26076D" stroke-width="5" stroke-linejoin="round"/><path d="M86 4H64L50 50h22Z" fill="#E5B4D9" stroke="#26076D" stroke-width="5" stroke-linejoin="round"/>'
    + '<circle cx="60" cy="97" r="50" fill="#1b0550" opacity=".35"/><circle cx="60" cy="94" r="50" fill="' + METAL[n][0] + '" stroke="#26076D" stroke-width="6"/><circle cx="60" cy="94" r="40" fill="url(#' + id + ')" stroke="#26076D" stroke-width="3"/>'
    + '<image href="img/logo-pharmacotechnie.webp" x="26" y="60" width="68" height="68"/><circle cx="98" cy="128" r="17" fill="#26076D"/><text x="98" y="136" text-anchor="middle" font-size="24" fill="#ECD567">' + n + "</text></svg>"; };
  // Remise des prix du 25 décembre (décisions du pharmacien, 5 décembre) : le palmarès final des jeux, lu par palmares.js qui
  // joue la scène. Médailles par catégorie (ex aequo au même rang) et plus grande Hype ; null tant qu'aucun bulletin n'est lu.
  const prixJeux = () => {
    if (!votes.length) return null;
    const img = g => { const x = BY.get(g); return x && x.img ? "img/" + x.img : ""; };
    const cats = KS.map(k => {
      const n = new Map();
      votes.forEach(v => { const g = voixCat(v, k); if (g) n.set(g, (n.get(g) || 0) + 1); });
      const L = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"));
      let rg = 0;
      L.forEach((r, i) => { if (!i || r[1] !== L[i - 1][1]) rg = i + 1; r.rg = rg; });
      return { titre: CATS[k].n + " · " + CATS[k].f, nom: CATS[k].n, marches: [1, 2, 3].map(m => L.filter(r => r.rg === m).map(r => ({ nom: r[0], img: img(r[0]), v: r[1] }))) };
    }).filter(c => c.marches[0].length);
    const hy = new Map();
    votes.forEach(v => { if (v.g) hy.set(v.g, (hy.get(v.g) || 0) + 1); });
    const n = Math.max(0, ...hy.values());
    return { bulletins: votes.length, cats, hype: { n, jeux: !n ? [] : [...hy].filter(e => e[1] === n).map(e => ({ nom: e[0], img: img(e[0]) })).sort((a, b) => a.nom.localeCompare(b.nom, "fr")) } };
  };
  // Classements des brigades et des joueurs : palmares.js, chargé à la première ouverture de la page avec un code valable.
  let pal = null, palAttente = null;
  const palmares = () => {
    if (pal) return pal.charger();
    if (!palAttente) palAttente = new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = "palmares.js"; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); })
      .then(() => { pal = window.PharmacoPalmares.monter(q("#vtPal"), { code: codeVote, medaille: med, evolution: evo, jeux: prixJeux, voteClos: () => clos }); });
    return palAttente.then(() => pal.charger()).catch(() => {});
  };

  const call = async body => {
    const r = await fetch(API, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    return { status: r.status, j };
  };

  fetch(API, { cache: "no-store" }).then(r => (r.ok ? r.json() : null)).then(j => { if (j && j.ready) { init(); fiches(); } }).catch(() => {});

  /* Vote depuis les fiches du catalogue (demande du pharmacien, 30 novembre) : pour le joueur identifié sur l'appareil
     (PharmacoAcces.identite), pendant que le vote est ouvert, chaque fiche porte une pastille. Un toucher déplie le
     choix : la médaille de la catégorie du jeu (une seule par catégorie : médailler un autre jeu la déplace, après un
     second toucher de confirmation ; un toucher sur sa propre médaille la retire) et, sur une fiche déjà médaillée
     seulement, « Ma plus grande Hype » (une seule, parmi ses médaillés ; elle tombe si le jeu perd sa médaille). Le joueur donne son pseudo
     (`joueur`) et son code : le serveur du vote retrouve lui-même le nom de la liste et reste seul juge (liste fermée,
     ouverture, clôture). Sans joueur identifié, avant l'ouverture ou après la clôture : aucune pastille.
     index.html n'est pas touché : les pastilles sont reposées à chaque réaffichage de la liste. */
  let F = null, fTour = 0, fArme = "";
  const joueurFiche = () => { try { const A = window.PharmacoAcces, i = A && A.identite && A.identite(), c = i && A.code && A.code(); return c ? { code: c, pseudo: i.pseudo } : null; } catch (e) { return null; } };
  const bulletinDe = (r, nom) => { const v = nom && (r.j.votes || []).find(x => norm(x.p) === norm(nom)); return v ? normer(v) : null; };
  const ICO_VOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 2h3.4l1.6 5h-3.4zM16 2h-3.4L11 7h3.4z" fill="currentColor" opacity=".55"/><circle cx="12" cy="14.5" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m12 10.4 1.25 2.6 2.85.38-2.08 1.98.52 2.84L12 16.84 9.46 18.2l.52-2.84L7.9 13.38l2.85-.38z" fill="currentColor"/></svg>';
  const CSS_FICHES = `
.vt-fb{position:absolute;left:10px;bottom:10px;z-index:1;display:grid;place-items:center;width:40px;height:40px;padding:0;border:2.5px solid var(--line);border-radius:50%;background:#FFFBF2;color:#26076D;cursor:pointer;box-shadow:3px 3px 0 rgba(38,7,109,.35)}
.vt-fb svg{width:24px;height:24px}
.vt-fb[aria-pressed="true"]{color:#4A2F00;background:radial-gradient(circle at 32% 28%,#fff 0,rgba(255,255,255,0) 34%),#F2C230}
.vt-fb.hype{box-shadow:0 0 0 3px #EC7739,3px 3px 0 3px rgba(38,7,109,.35)}
.mini .vt-fb{left:5px;bottom:5px;width:38px;height:38px}
.vt-fp{display:grid;gap:8px;margin:0;padding:10px 12px 12px;background:#FFFBF2;color:#26076D;border-top:2.5px dashed #26076D}
.vt-fp[hidden]{display:none}
.vt-fp button{display:block;width:100%;min-height:44px;padding:7px 12px;text-align:left;border:2.5px solid #26076D;border-radius:12px;background:#fff;color:#26076D;font:800 .92rem var(--display);cursor:pointer;box-shadow:3px 3px 0 rgba(38,7,109,.35)}
.vt-fp button[aria-pressed="true"]{background:#ECD567}
.vt-fp button.arme{background:#26076D;color:#FFFBF2}
.vt-fp button small{display:block;font:600 .72rem var(--mono);opacity:.8}
.vt-fp p{margin:0;font-size:.84rem;font-weight:800}.vt-fp p:empty{display:none}`;
  const monBulletin = () => ({ g: (F.mien && F.mien.g) || "", c: Object.assign({}, F.mien && F.mien.c) });
  function panneauFiche(card, msg) {
    const g = BY.get(card.querySelector(".vt-fb").dataset.n), pan = card.querySelector(".vt-fp");
    if (!g || !pan) return;
    const B = monBulletin(), a = B.c[g.c] || "", ici = a === g.n, hype = ici && B.g === g.n, cat = CATS[g.c] ? CATS[g.c].n : "";
    const bouton = (k, t, presse, arme, etat) => '<button type="button" data-k="' + k + '" aria-pressed="' + presse + '"' + (arme ? ' class="arme"' : "") + ">" + h(t) + "<small>" + h(etat) + "</small></button>";
    pan.innerHTML = bouton("m", "Ma médaille " + cat, ici, fArme === g.n + "|m",
      fArme === g.n + "|m" ? "Touchez de nouveau pour confirmer : remplace " + a : ici ? "Ce jeu porte votre médaille. Un toucher la retire." : a ? "Remplace " + a : "Médaille libre")
      + (ici ? bouton("g", "Ma plus grande Hype", hype, fArme === g.n + "|g",
        fArme === g.n + "|g" ? "Touchez de nouveau pour confirmer : remplace " + B.g : hype ? "C'est votre meilleur jeu, toutes catégories. Un toucher le retire." : B.g ? "Remplace " + B.g : "À désigner parmi vos médaillés") : "")
      + '<p role="status">' + h(msg || "") + "</p>";
  }
  function poserFiches() {
    if (!F) return;
    document.querySelectorAll("#list .card").forEach(card => {
      const rx = card.querySelector(".rxbtn"), zone = card.querySelector(".domewrap");
      if (!rx || !zone || !BY.has(rx.dataset.n)) return;
      let b = card.querySelector(".vt-fb");
      if (!b) {
        b = document.createElement("button");
        b.type = "button"; b.className = "vt-fb"; b.dataset.n = rx.dataset.n; b.innerHTML = ICO_VOTE; b.setAttribute("aria-expanded", "false");
        zone.appendChild(b);
        const pan = document.createElement("div");
        pan.className = "vt-fp"; pan.hidden = true;
        zone.insertAdjacentElement("afterend", pan);
      }
      const g = BY.get(b.dataset.n), B = monBulletin(), mien = B.c[g.c] === g.n, hype = mien && B.g === g.n;
      b.setAttribute("aria-pressed", mien);
      b.classList.toggle("hype", hype);
      b.setAttribute("aria-label", (hype ? "Votre plus grande Hype : " : mien ? "Votre médaille : " : "Médailler ") + g.n);
      if (!card.querySelector(".vt-fp").hidden) panneauFiche(card);
    });
  }
  const oterFiches = () => { F = null; document.querySelectorAll("#list .vt-fb,#list .vt-fp").forEach(e => e.remove()); };
  async function voterFiche(card, k) {
    const g = BY.get(card.querySelector(".vt-fb").dataset.n), B = monBulletin(), a = k === "g" ? B.g : B.c[g.c] || "";
    if (k === "g" && B.c[g.c] !== g.n) return panneauFiche(card);
    if (a && a !== g.n && fArme !== g.n + "|" + k) { fArme = g.n + "|" + k; return panneauFiche(card); }
    fArme = "";
    if (k === "g") B.g = a === g.n ? "" : g.n;
    else { if (B.g && B.g === B.c[g.c]) B.g = ""; if (a === g.n) delete B.c[g.c]; else B.c[g.c] = g.n; } // la médaille bouge : la plus grande Hype tombe
    const vide = !B.g && !Object.keys(B.c).length;
    let r;
    try { r = await call(vide ? { code: F.code, joueur: F.pseudo, retirer: true } : { code: F.code, joueur: F.pseudo, jeu: B.g, cats: B.c, remplacer: true }); } catch (e) { r = { status: 0, j: {} }; }
    if (!F) return;
    if (r.status === 200) {
      F.mien = bulletinDe(r, r.j.moi);
      if (r.j.moi) { mem.prenom = r.j.moi; save(); }
      if (sec && !sec.hidden && F.code === codeVote()) { votes = r.j.votes ? recu(r.j.votes) : votes; render(); }
      poserFiches();
      return panneauFiche(card, k === "g" ? (a === g.n ? "Distinction retirée." : "Plus grande Hype enregistrée. Merci !") : a === g.n ? "Médaille retirée." : "Médaille décernée. Merci !");
    }
    if (r.status === 403 && (r.j.error === "scellee" || r.j.error === "close")) return oterFiches();
    panneauFiche(card, r.status === 400 && (r.j.error === "liste" || r.j.error === "joueur") ? "Votre fiche n'est pas reliée à la liste des participants. Prévenez l'équipe de pharmacotechnie." : "Vote impossible pour l'instant. Réessayez dans un instant.");
  }
  let fPret = false;
  async function fiches() {
    const liste = q("#list"), J = joueurFiche(), n = ++fTour;
    if (!liste) return;
    if (!fPret) {
      fPret = true;
      const st = document.createElement("style");
      st.textContent = CSS_FICHES;
      document.head.appendChild(st);
      new MutationObserver(() => { if (F && liste.querySelector(".card") && !liste.querySelector(".vt-fb")) poserFiches(); }).observe(liste, { childList: true });
      liste.addEventListener("click", e => {
        const b = e.target.closest(".vt-fb"), v = e.target.closest(".vt-fp button");
        if (!F) return;
        if (b || e.target.closest(".vt-fp")) e.stopPropagation(); // en vue réduite, le toucher ouvrirait sinon la vue détaillée de la fiche
        if (b) { const pan = b.closest(".card").querySelector(".vt-fp"); pan.hidden = !pan.hidden; b.setAttribute("aria-expanded", !pan.hidden); fArme = ""; if (!pan.hidden) panneauFiche(b.closest(".card")); }
        else if (v) voterFiche(v.closest(".card"), v.dataset.k);
      }, true);
      window.addEventListener("hashchange", () => { if (!location.hash || location.hash === "#") fiches(); });
      window.addEventListener("pharmaco-groupe", fiches);
      window.addEventListener("pharmaco-joueur", fiches); // connexion ou déconnexion sur l'appareil
    }
    if (!J) return oterFiches();
    if (F && (F.code !== J.code || F.pseudo !== J.pseudo)) oterFiches(); // autre joueur : ses pastilles d'abord retirées
    let r;
    try { r = await call({ code: J.code, joueur: J.pseudo }); } catch (e) { return; }
    if (n !== fTour) return;
    if (r.status !== 200 || r.j.ouvre || r.j.clos) return oterFiches();
    F = { code: J.code, pseudo: J.pseudo, mien: r.j.mien ? normer(r.j.mien) : null };
    poserFiches();
  }

  const CSS = `
.vt [hidden]{display:none!important}
.vt .adv-intro a{color:inherit;font-weight:800;text-underline-offset:3px}
.vt-body{display:grid;grid-template-columns:minmax(0,360px) minmax(0,1fr);gap:24px 28px;align-items:start;margin-top:18px}
.vt-panel{min-width:0;padding:16px 18px 18px;background:var(--surface);color:var(--on-surface);border:3px solid var(--line);border-radius:18px;box-shadow:6px 6px 0 var(--shadow)}
.vt-panel h3{margin:0;font-weight:800;font-size:1.3rem;line-height:1.1}
.vt-panel label{display:block;margin:14px 0 5px;font:600 .72rem var(--mono);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.vt-panel input,.vt-panel select{display:block;width:100%;min-height:46px;font:700 1rem var(--display);color:var(--on-surface);background:#fff;border:2.5px solid var(--line);border-radius:12px;padding:8px 10px}
.vt-hint{margin:6px 0 0;font-size:.82rem;color:var(--muted)}
.vt-panel label span{opacity:.75}
.vt-cat{margin:16px 0 0;padding:2px 12px 12px;border:2.5px dashed var(--line);border-radius:14px}
.vt-cat legend{padding:0 6px;font:800 .95rem var(--display)}
.vt-panel label.vt-hype{display:flex;align-items:center;gap:8px;margin:6px 0 0;font:800 .86rem var(--display);letter-spacing:0;text-transform:none;color:var(--on-surface);cursor:pointer}
.vt-panel label.vt-hype input{display:inline-block;flex:0 0 auto;width:22px;min-height:22px;height:22px;padding:0;accent-color:#26076D}
.vt-panel label.vt-hype:has(input:disabled){opacity:.45;cursor:default}
.vt-fin{margin:12px 0 0;font:600 .72rem var(--mono);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.vt-fin:empty{display:none}
.vt-formes details{margin-top:6px;font-size:.84rem}
.vt-formes summary{cursor:pointer;font:600 .7rem var(--mono);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.vt-formes ol{margin:4px 0 0;padding-left:20px}
.vt-formes ol li{padding:0;border:0;border-radius:0;background:none;overflow-wrap:anywhere}
.vt-formes ol span{margin-left:6px}
/* Tiroir « Toutes les voix » d'une catégorie (proposition A retenue par le pharmacien, 4 décembre). */
.vt-formes .vt-tg{display:flex;align-items:center;gap:6px;min-height:32px;margin:8px auto 0;padding:3px 12px;border:2px solid var(--line);border-radius:999px;background:var(--foil-a);color:var(--on-surface);font:600 .74rem var(--mono);cursor:pointer}
.vt-tg svg{width:11px;height:8px;transition:transform .35s}.vt-tg[aria-expanded="true"]{background:var(--mu)}.vt-tg[aria-expanded="true"] svg{transform:rotate(180deg)}
.vt-tg:focus-visible{outline:3px solid var(--or);outline-offset:2px}
.vt-tir{display:grid;grid-template-rows:0fr;transition:grid-template-rows .45s cubic-bezier(.2,.9,.3,1)}.vt-tir.ouvert{grid-template-rows:1fr}
.vt-tir>div{overflow:hidden;visibility:hidden;transition:visibility 0s .45s}.vt-tir.ouvert>div{visibility:visible;transition-delay:0s}
.vt-formes .vt-tl{display:grid;gap:7px;margin:8px 0 0;padding:8px 0 0;list-style:none;border-top:2px dashed var(--li);text-align:left}
.vt-tl li{display:grid;grid-template-columns:1.6em minmax(0,1fr) auto;gap:2px 8px;align-items:center;font-size:.86rem}
.vt-tl i{grid-row:1/3;font:800 .9rem var(--display);font-style:normal;font-variant-numeric:tabular-nums}
.vt-tl .vt-tn{min-width:0;overflow-wrap:anywhere}.vt-tl .vt-tn b{font-weight:800}.vt-tl .vt-tn .vt-evo{margin-left:6px;vertical-align:-3px}
.vt-tl small{display:block;font:600 .7rem var(--mono);color:var(--muted)}
.vt-tl .vt-tb{grid-column:2/4;position:relative;height:8px;border-radius:999px;background:var(--foil-a);box-shadow:inset 0 2px 2px rgba(38,7,109,.2);overflow:hidden}
.vt-tl .vt-tb u{position:absolute;inset:0 auto 0 0;border-radius:999px;background:var(--or);transform-origin:left;transition:transform .7s cubic-bezier(.2,.9,.3,1)}
.vt-tl .r1 .vt-tb u{background:#F2C230}.vt-tl .r2 .vt-tb u{background:#B9B6C8}.vt-tl .r3 .vt-tb u{background:#D98B4E}
.vt-tir.ferme .vt-tb u{transform:scaleX(0)}
.vt-tl .vt-tv{font:600 .74rem var(--mono);white-space:nowrap}
.vt-formes .vt-tl li{padding:0;background:none;border:0;border-radius:0;box-shadow:none}.vt-formes .vt-tl .vt-tn{font:600 .9rem/1.2 var(--display)}.vt-formes .vt-tl .vt-tn b{display:inline;margin:0;font:800 .9rem/1.2 var(--display)}
.vt-formes .vt-tl small{font:600 .7rem var(--mono);letter-spacing:0;text-transform:none}.vt-formes .vt-tl .vt-tv{font:600 .74rem var(--mono)}
.vt-mine{margin:10px 0 0;padding:8px 11px;background:var(--mu);border:2.5px solid var(--line);border-radius:12px;font-size:.92rem}
.vt-msg{margin:12px 0 0;font-size:.92rem;font-weight:800}
.vt-msg:empty{display:none}
.vt-msg.err{color:var(--off)}.vt-msg.ok{color:var(--ok)}.vt-msg.warn{color:var(--warn)}
.vt-prev{display:flex;align-items:center;gap:12px;margin:12px 0 0;padding:8px 10px;border:2.5px dashed var(--line);border-radius:12px}
.vt-prev img{width:64px;height:64px;object-fit:contain;flex:0 0 auto}
.vt-prev b{display:block;font-weight:800;line-height:1.15;overflow-wrap:anywhere}
.vt-prev small{font-size:.8rem;color:var(--muted)}
.vt-head{display:flex;align-items:baseline;justify-content:space-between;gap:6px 12px;flex-wrap:wrap}
.vt-sum{margin:3px 0 0;font:600 .72rem var(--mono);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.vt-sum:empty{display:none}
.vt-empty{margin:14px 0 0}
/* Podium en volume : trois blocs vus de trois quarts haut (face avant, dessus en trapèze, ombre au sol), boîtes posées
   dessus, médailles en métal. Tout en CSS, sans image ni mouvement. */
.vt-pod{position:relative;isolation:isolate;display:flex;justify-content:center;align-items:flex-end;gap:0;max-width:560px;margin:14px auto 0;padding:18px 12px 30px;list-style:none;border-radius:20px;background:radial-gradient(70% 62% at 50% 34%,#FFF4C2 0,rgba(255,244,194,0) 72%)}
.vt-pod::after{content:"";position:absolute;z-index:-1;left:3%;right:3%;bottom:8px;height:34px;background:radial-gradient(closest-side,rgba(38,7,109,.42),rgba(38,7,109,0));filter:blur(3px)}
.vt-step{--p0:#8E72E0;--p1:#5330B4;--p2:#26076D;flex:1 1 0;min-width:0;max-width:36%;display:grid;gap:0;justify-items:center;text-align:center}
.vt-step.s1{order:2;z-index:1;--m0:#FFF6C9;--m1:#F6C83C;--m2:#B97D0C;--mt:#4A2F00}
.vt-step.s2{order:1;--m0:#FFFFFF;--m1:#D3D9E6;--m2:#7F8AA3;--mt:#252C3D}
.vt-step.s3{order:3;--m0:#FFE4CC;--m1:#E09A60;--m2:#96501F;--mt:#3D1C05}
.vt-step ul{display:grid;gap:10px;justify-items:center;width:100%;margin:0;padding:0 4px;list-style:none}
.vt-step li{display:grid;gap:5px;justify-items:center;min-width:0;max-width:100%;border-radius:10px}
.vt-step li b{order:-1;font-weight:800;font-size:.88rem;line-height:1.12;overflow-wrap:anywhere}
.vt-step img{position:relative;z-index:2;display:block;width:78px;height:78px;object-fit:contain;filter:drop-shadow(0 9px 5px rgba(38,7,109,.5)) drop-shadow(0 1px 1px rgba(38,7,109,.35))}
.vt-step li:last-child img{top:11px}
.s1 img{width:98px;height:98px}
.vt-socle{position:relative;z-index:0;display:grid;justify-items:center;align-content:start;gap:4px;width:100%;margin-top:18px;padding:14px 2px 12px;color:#FFF7DC;border-radius:0 0 7px 7px;background:linear-gradient(90deg,rgba(0,0,0,.26),rgba(0,0,0,0) 16%,rgba(255,255,255,.07) 50%,rgba(0,0,0,0) 84%,rgba(0,0,0,.3)),linear-gradient(180deg,var(--p1),var(--p2));box-shadow:inset 0 2px 0 rgba(255,255,255,.3),inset 0 -14px 18px -10px rgba(0,0,0,.45)}
.vt-socle::before{content:"";position:absolute;left:0;right:0;bottom:100%;height:18px;background:radial-gradient(42% 70% at 50% 62%,rgba(20,3,66,.5),rgba(20,3,66,0)),linear-gradient(180deg,var(--p0),#6A49CC);clip-path:polygon(9% 0,91% 0,100% 100%,0 100%)}
.s1 .vt-socle{min-height:168px;box-shadow:inset 0 2px 0 rgba(255,255,255,.3),inset 0 -14px 18px -10px rgba(0,0,0,.45),-10px 6px 12px -8px rgba(15,2,50,.6),10px 6px 12px -8px rgba(15,2,50,.6)}
.s2 .vt-socle{min-height:136px}
.s3 .vt-socle{min-height:116px}
.vt-med{display:block;flex:0 0 auto;filter:drop-shadow(0 3px 3px rgba(20,3,66,.45))}.vt-med text{font-family:var(--display);font-weight:800}
.vt-socle .vt-med{width:62px;height:auto}.s1 .vt-socle .vt-med{width:76px}
.vt-socle>span:last-child{font:600 .72rem var(--mono);white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.5)}
.vt-row .vt-med{width:34px;height:auto}
.vt-row img,.vt-prev img{filter:drop-shadow(0 4px 3px rgba(38,7,109,.38))}
.vt-row,.vt-formes>li{box-shadow:0 2px 0 rgba(255,255,255,.9) inset,0 6px 10px -6px rgba(38,7,109,.35)}
/* Pastille d'évolution depuis la veille : bonbon en relief (dégradé, reflet, tranche dessous), flèche extrudée. */
.vt-evo{--e0:#7BE3A0;--e1:#1E9E57;--e2:#0E6B37;position:relative;display:inline-flex;align-items:center;gap:1px;flex:0 0 auto;align-self:center;height:20px;padding:0 6px 0 3px;border-radius:999px;font:800 .74rem/1 var(--display);color:#fff;white-space:nowrap;vertical-align:middle;text-shadow:0 1px 0 rgba(0,0,0,.3);border:1.5px solid var(--e2);background:radial-gradient(130% 80% at 30% 0,rgba(255,255,255,.6) 0,rgba(255,255,255,0) 52%),linear-gradient(180deg,var(--e0),var(--e1));box-shadow:inset 0 1px 0 rgba(255,255,255,.65),inset 0 -2px 2px rgba(0,0,0,.18),0 2px 0 var(--e2),0 3px 5px rgba(20,3,66,.35)}
.vt-evo svg{display:block;width:14px;height:14px;flex:0 0 auto;overflow:visible}
.vt-evo .ep{fill:var(--e2);transform:translate(.9px,1.3px)}.vt-evo .fa{fill:#fff}
.vt-evo.down{--e0:#FF9C8C;--e1:#DA4238;--e2:#932120}
.vt-evo.eq{--e0:#FFF2B0;--e1:#E5B42A;--e2:#9A7208;color:#4A2F00;text-shadow:0 1px 0 rgba(255,255,255,.55);padding:0 4px}
.vt-evo.eq .fa{fill:#FFFBF2}
.vt-evo.neuf{--e0:#D5C4FF;--e1:#7048DA;--e2:#3A1A97;padding:0 4px}
.vt-evo.neuf .fa{fill:#FFE27A}
.vt-evo.up svg{animation:vtMonte 1.6s ease-in-out infinite}.vt-evo.down svg{animation:vtDescend 1.6s ease-in-out infinite}
@keyframes vtMonte{0%,100%{transform:translateY(.5px)}50%{transform:translateY(-1.5px)}}
@keyframes vtDescend{0%,100%{transform:translateY(-.5px)}50%{transform:translateY(1.5px)}}
.vt-n .vt-evo{margin:0 auto 0 6px}
.vt-step li .vt-evo{order:-1}.vt-step li .vt-evo b{order:0;font-size:inherit;line-height:1}
/* Ex aequo sur une marche du podium des jeux (16 décembre) : boîtes côte à côte, noms en liste serrée. */
.vt-step.ex{flex-grow:1.35;max-width:46%}.vt-step.ex:only-child{max-width:88%}
.vt-exq{margin:0 0 6px;padding:2px 9px;border:2px solid #26076D;border-radius:999px;background:#ECD567;color:#26076D;font-weight:800;font-size:.66rem;letter-spacing:.04em;text-transform:uppercase;white-space:nowrap;box-shadow:0 2px 0 #26076D}
.vt-step.ex ul{gap:3px}.vt-step.ex ul li{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:2px 5px}.vt-step.ex ul li b{order:0;font-size:.8rem}.vt-step.ex ul li .vt-evo{order:0}
.vt-exa{position:relative;z-index:2;display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-end;width:100%;margin-top:8px;padding:0 2px}
.vt-step .vt-exa img{top:11px;width:58px;height:58px;margin:0 -3px}.vt-step.ex3 .vt-exa img{width:50px;height:50px}
.vt-formes .vt-mrk b .vt-evo,.vt-formes ol li .vt-evo{margin-left:6px;vertical-align:-3px;font-family:var(--display)}
.vt-formes .vt-evo b{display:inline;margin:0;font-size:inherit;line-height:1}
/* Mini podium de chaque catégorie (demande du pharmacien, 1er décembre) : les trois premiers rangs, ex aequo sur la même
   marche (deux jaquettes au plus, puis +n), marche vide grisée ; la légende dessous porte les noms et les voix. */
.vt-formes .vt-mini{position:relative;isolation:isolate;display:flex;align-items:flex-end;justify-content:center;max-width:250px;margin:6px auto 0;padding:10px 4px 9px;list-style:none;border-radius:12px;background:radial-gradient(70% 72% at 50% 30%,#FFF4C2 0,rgba(255,244,194,0) 72%)}
.vt-mini::after{content:"";position:absolute;z-index:-1;left:5%;right:5%;bottom:3px;height:14px;background:radial-gradient(closest-side,rgba(38,7,109,.4),rgba(38,7,109,0))}
.vt-formes .vt-mini>li{--p0:#8E72E0;--p1:#5330B4;--p2:#26076D;flex:1 1 0;min-width:0;display:grid;justify-items:center}
.vt-mini>.s1{order:2;z-index:1}.vt-mini>.s2{order:1}.vt-mini>.s3{order:3}
.vt-mj{position:relative;z-index:1;display:flex;align-items:flex-end;justify-content:center;max-width:100%}
.vt-mj img{display:block;width:38px;height:38px;max-width:100%;object-fit:contain;filter:drop-shadow(0 5px 3px rgba(38,7,109,.5)) drop-shadow(0 1px 1px rgba(38,7,109,.3))}
.s1 .vt-mj img{width:48px;height:48px}
.vt-mj img+img{margin-left:-10px}
.vt-mj:has(img+img) img{width:30px;height:30px}.s1 .vt-mj:has(img+img) img{width:36px;height:36px}
.vt-formes .vt-mj em{position:relative;z-index:1;flex:0 0 auto;align-self:flex-start;margin-left:-8px;white-space:nowrap;padding:1px 5px;border-radius:999px;background:#26076D;color:#FFFBF2;font:800 .66rem/1.3 var(--display);font-style:normal}
.vt-mb{position:relative;display:grid;justify-items:center;align-content:start;width:100%;margin-top:9px;padding-top:4px;border-radius:0 0 5px 5px;background:linear-gradient(90deg,rgba(0,0,0,.26),rgba(0,0,0,0) 16%,rgba(255,255,255,.08) 50%,rgba(0,0,0,0) 84%,rgba(0,0,0,.3)),linear-gradient(180deg,var(--p1),var(--p2));box-shadow:inset 0 1px 0 rgba(255,255,255,.3),inset 0 -8px 10px -6px rgba(0,0,0,.45)}
.vt-mb::before{content:"";position:absolute;left:0;right:0;bottom:100%;height:9px;background:linear-gradient(180deg,var(--p0),#6A49CC);clip-path:polygon(9% 0,91% 0,100% 100%,0 100%)}
.s1 .vt-mb{height:50px}.s2 .vt-mb{height:38px}.s3 .vt-mb{height:30px}
.vt-mb .vt-med{width:21px;height:auto}.s1 .vt-mb .vt-med{width:25px}
.vt-mini>.nul .vt-mb{filter:saturate(.25);opacity:.4}
.vt-formes .vt-mrk{display:grid;gap:5px;margin:8px 0 0;padding:0;list-style:none}
.vt-formes .vt-mrk li{display:grid;grid-template-columns:20px minmax(0,1fr);column-gap:7px;align-items:start}
.vt-mrk .r1{--m1:#F6C83C;--m2:#B97D0C;--mt:#4A2F00}.vt-mrk .r2{--m1:#D3D9E6;--m2:#7F8AA3;--mt:#252C3D}.vt-mrk .r3{--m1:#E09A60;--m2:#96501F;--mt:#3D1C05}
.vt-mrk i{grid-row:span 2;display:grid;place-items:center;width:20px;height:20px;margin-top:1px;border-radius:50%;border:1.5px solid var(--m2);background:radial-gradient(circle at 32% 28%,#fff 0,rgba(255,255,255,0) 42%),var(--m1);color:var(--mt);font:800 .68rem/1 var(--display);font-style:normal}
.vt-formes .vt-mrk b{margin:0;font-size:.86rem;line-height:1.15;overflow-wrap:break-word}.vt-formes .vt-mrk .r1 b{font-size:.95rem}
.vt-formes .vt-mrk span{font:600 .7rem var(--mono);color:var(--muted)}
.vt-formes>li{position:relative}
.vt-formes>li:not(.vide)::after{content:"★";position:absolute;top:-9px;right:-7px;display:grid;place-items:center;width:28px;height:28px;border-radius:50%;font-size:.9rem;line-height:1;color:#4A2F00;background:radial-gradient(circle at 31% 26%,rgba(255,255,255,.95) 0,rgba(255,255,255,0) 32%),radial-gradient(circle,#F6C83C 0 58%,#B97D0C 60% 66%,#F6C83C 68%);box-shadow:0 0 0 2px #B97D0C,0 4px 5px rgba(0,0,0,.35),inset 0 -3px 4px rgba(0,0,0,.2)}
.vt-sub{margin:20px 0 0;font:600 .72rem var(--mono);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.vt-formes{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0 0;padding:0;list-style:none}
.vt-formes li{min-width:0;padding:8px 10px;background:#fff;border:2.5px solid var(--line);border-radius:12px}
.vt-formes small{display:block;font:600 .68rem var(--mono);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.vt-formes b{display:block;margin-top:2px;font-weight:800;line-height:1.15;overflow-wrap:anywhere}
.vt-formes span{font:600 .74rem var(--mono)}
.vt-formes li.vide b{font-weight:600;color:var(--muted)}
.vt-list{display:grid;gap:8px;margin:8px 0 0;padding:0;list-style:none}
.vt-row{display:grid;grid-template-columns:34px 44px minmax(0,1fr);gap:8px 10px;align-items:center;padding:8px 10px;background:#fff;border:2.5px solid var(--line);border-radius:14px}
.vt-row.np{grid-template-columns:34px minmax(0,1fr)}
.vt-rk{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;border:2.5px solid var(--line);background:var(--foil-a);font:800 .95rem/1 var(--display);font-variant-numeric:tabular-nums}
.vt-row img{display:block;width:44px;height:44px;object-fit:contain}
.vt-main{min-width:0}
.vt-n{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin:0;font-weight:800;line-height:1.15}
.vt-n b{min-width:0;font-weight:800;overflow-wrap:anywhere}
.vt-n span{flex:0 0 auto;font:600 .78rem var(--mono);white-space:nowrap}
.vt-who{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0 0;padding:0;list-style:none}
.vt-who li{font-size:.78rem;font-weight:700;background:var(--chip);border:2px solid color-mix(in srgb,var(--line) 70%,transparent);border-radius:8px;padding:1px 8px}
.vt-who li.me{background:var(--pressed);color:var(--pressed-on);border-color:var(--line)}
.vt-cites{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 0;padding:10px;list-style:none;border:2.5px dashed var(--line);border-radius:14px}
.vt-cites li{max-width:100%;padding:2px 9px;background:#fff;border:2px solid var(--line);border-radius:8px;font-size:.84rem;font-weight:800;overflow-wrap:anywhere}
.vt-cites small{margin-left:6px;font:600 .7rem var(--mono);color:var(--muted)}
.vt-cites li.me{background:var(--pressed);color:var(--pressed-on)}
.vt-cites li.me small{color:inherit}
.vt-hit{animation:hit 1.6s ease-out}
@media(max-width:860px){.vt-body{grid-template-columns:minmax(0,1fr)}}
@media(max-width:400px){.vt-formes{grid-template-columns:minmax(0,1fr)}.vt-pod{padding-left:2px;padding-right:2px}.vt-step img{width:60px;height:60px}.s1 img{width:76px;height:76px}.vt-step li b{font-size:.8rem}.vt-socle .vt-med{width:50px}.s1 .vt-socle .vt-med{width:60px}}
@media print{.vt-fb,.vt-fp{display:none}}
@media (prefers-reduced-motion:reduce){.vt-hit{animation:none}.vt-evo svg{animation:none!important}.vt-tir,.vt-tir *,.vt-tg svg{transition:none!important}}
/* Soirée de gala (demande du pharmacien, 1er décembre) : fond propre à la page Palmarès, posé par-dessus le fond du site
   (classe vt-on sur <html> tant que #vote est affiché) : violet nuit, faisceaux de projecteurs dorés, confettis et
   paillettes fixes, reflet doré au sol. Décor seul ; les paillettes scintillent, sauf en mouvement réduit. */
.vt-gala{display:none;position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;background:radial-gradient(62% 34% at 50% 102%,rgba(246,200,60,.34),rgba(246,200,60,0) 72%),radial-gradient(95% 55% at 50% -8%,#5428B8 0,rgba(84,40,184,0) 70%),linear-gradient(180deg,#2B0C7C 0,#1A0656 52%,#0D0232 100%)}
html.vt-on .vt-gala{display:block}
.vt-gala i{position:absolute;inset:0}
.vt-gala .vt-gb{background:conic-gradient(from 146deg at 6% -4%,rgba(255,224,140,0) 0deg,rgba(255,224,140,.22) 6deg,rgba(255,224,140,.08) 13deg,rgba(255,224,140,0) 19deg),conic-gradient(from 195deg at 94% -4%,rgba(255,224,140,0) 0deg,rgba(255,224,140,.08) 6deg,rgba(255,224,140,.22) 13deg,rgba(255,224,140,0) 19deg),conic-gradient(from 171deg at 50% -10%,rgba(255,244,210,0) 0deg,rgba(255,244,210,.11) 9deg,rgba(255,244,210,0) 18deg);filter:blur(5px)}
.vt-gala .vt-gc{background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><g opacity='.85'><rect x='22' y='30' width='9' height='4' rx='1' fill='%23F6C83C' transform='rotate(28 26 32)'/><rect x='132' y='18' width='8' height='4' rx='1' fill='%23EC7739' transform='rotate(-35 136 20)'/><rect x='242' y='52' width='9' height='4' rx='1' fill='%23E9A6D8' transform='rotate(60 246 54)'/><rect x='70' y='118' width='8' height='4' rx='1' fill='%23FFFBF2' transform='rotate(-15 74 120)'/><rect x='196' y='140' width='9' height='4' rx='1' fill='%23F6C83C' transform='rotate(75 200 142)'/><rect x='280' y='190' width='8' height='4' rx='1' fill='%238E72E0' transform='rotate(20 284 192)'/><rect x='36' y='230' width='9' height='4' rx='1' fill='%23EC7739' transform='rotate(-55 40 232)'/><rect x='150' y='262' width='8' height='4' rx='1' fill='%23E9A6D8' transform='rotate(40 154 264)'/><circle cx='96' cy='58' r='2.2' fill='%23F6C83C'/><circle cx='214' cy='96' r='1.8' fill='%23FFFBF2'/><circle cx='14' cy='160' r='2' fill='%23E9A6D8'/><circle cx='120' cy='196' r='2.4' fill='%23EC7739'/><circle cx='252' cy='252' r='2' fill='%23F6C83C'/><circle cx='176' cy='6' r='1.6' fill='%238E72E0'/></g></svg>") 0 0/300px 300px;opacity:.75}
.vt-gala .vt-gp{background:url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><g fill='%23FFF4C2'><path d='M40 20l2 7 7 2-7 2-2 7-2-7-7-2 7-2z'/><path d='M170 60l1.5 5 5 1.5-5 1.5-1.5 5-1.5-5-5-1.5 5-1.5z'/><path d='M100 140l2.4 8 8 2.4-8 2.4-2.4 8-2.4-8-8-2.4 8-2.4z'/><path d='M200 190l1.2 4 4 1.2-4 1.2-1.2 4-1.2-4-4-1.2 4-1.2z'/><circle cx='130' cy='30' r='1.2'/><circle cx='20' cy='110' r='1'/><circle cx='60' cy='200' r='1.3'/><circle cx='190' cy='120' r='1'/></g></svg>") 40px 70px/220px 220px;animation:vtScint 3.8s ease-in-out infinite alternate}
.vt-gala .vt-gv{background:radial-gradient(130% 95% at 50% 38%,rgba(6,0,24,0) 58%,rgba(6,0,24,.6) 100%)}
@keyframes vtScint{from{opacity:.3}to{opacity:.95}}
html.vt-on .vt{--shadow:#08001F}
html.vt-on .vt h2{text-shadow:0 0 22px rgba(246,200,60,.5),5px 5px 0 #08001F}
html.vt-on .pl-h3 h3{text-shadow:0 0 16px rgba(246,200,60,.45),3px 3px 0 #08001F}
html.vt-on footer{color:#E6DCFA}
html.vt-on .pm a:not([aria-current="page"]) b,html.vt-on .pm small{color:#FFF6DC;text-shadow:0 1px 2px rgba(8,0,31,.8)}
@media print{.vt-gala{display:none!important}}
@media (prefers-reduced-motion:reduce){.vt-gala .vt-gp{animation:none;opacity:.7}}`;

  function init() {
    const st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);

    const cats = Object.keys(CATS).sort((a, b) => CATS[a].o - CATS[b].o);
    sec = document.createElement("section");
    sec.className = "wrap adv vt";
    sec.id = "vote";
    sec.hidden = true;
    sec.setAttribute("aria-labelledby", "vote-t");
    sec.innerHTML = '<p class="adv-back"><a class="go" href="#">Retour au catalogue</a></p>'
      + '<div class="adv-head"><h2 id="vote-t">Le palmarès <span>des jeux</span></h2>'
      + '<p class="adv-intro">Tout le palmarès de Noël en Pharmaco : les brigades, les joueurs, puis les jeux du catalogue et le vote de la Hype : une médaille par catégorie, et la plus grande Hype parmi ses médaillés.</p></div>'
      + '<p class="pg-bascule" id="vtGrp" hidden></p>'
      + '<div id="vtPal"></div>'
      + '<div class="vt-body"><div>'
      + '<form class="vt-panel" id="vtGate" novalidate><h3>Réservé à l\'équipe</h3>'
      + '<p class="vt-hint">Avec le code : les classements des brigades et des joueurs, le détail des voix et votre bulletin.</p>'
      + '<label for="vtCode">Code d\'équipe</label><input id="vtCode" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="64" required>'
      + '<p class="vt-hint">Le code vous a été transmis avec le lien du catalogue.</p>'
      + '<p class="vt-msg" id="vtGateMsg" role="status"></p><button class="go main" type="submit">Entrer</button></form>'
      + '<form class="vt-panel" id="vtForm" novalidate hidden><h3>Votre bulletin</h3>'
      + '<p class="vt-mine" id="vtMine" hidden></p>'
      + '<label for="vtPrenom">Votre prénom</label><input id="vtPrenom" type="text" autocomplete="given-name" maxlength="24" required>'
      + '<select id="vtNom" aria-label="Votre prénom" hidden></select>'
      + '<p class="vt-hint" id="vtHint">Un seul prénom, sans espace. Un homonyme dans l\'équipe ? Ajoutez une initiale : Marie-L.</p>'
      + '<fieldset class="vt-cat"><legend>Une médaille par catégorie</legend>'
      + cats.map(k => '<label for="vtC' + k + '">' + h(CATS[k].n) + " <span>· " + h(CATS[k].f) + '</span></label><select id="vtC' + k + '" data-c="' + k + '"><option value="">Choisir un jeu</option>'
        + G.filter(g => g.c === k).sort((a, b) => a.n.localeCompare(b.n, "fr")).map(g => '<option value="' + h(g.n) + '">' + h(g.n) + "</option>").join("") + "</select>"
        + '<label class="vt-hype"><input type="checkbox" data-h="' + k + '" disabled><span>Ma plus grande Hype</span></label>').join("")
      + "</fieldset>"
      + '<p class="vt-hint">Médaillez un jeu par catégorie (une seule suffit), puis cochez votre plus grande Hype parmi vos médaillés. Le bulletin se complète ou se corrige jusqu\'à la clôture.</p>'
      + '<p class="vt-fin" id="vtFin"></p>'
      + '<p class="vt-msg" id="vtMsg" role="status"></p><button class="go main" type="submit" id="vtBtn">Déposer mon bulletin</button></form>'
      + '<div class="vt-panel" id="vtClos" hidden><h3>Scellé posé</h3><p class="vt-hint" id="vtClosT"></p></div>'
      + "</div>"
      + '<div class="vt-panel" id="vtHall" hidden><div class="vt-head"><h3>Hall of fame</h3><button class="linkbtn" type="button" id="vtRefresh">Actualiser</button></div>'
      + '<p class="vt-sum" id="vtSum"></p><p class="vt-empty" id="vtEmpty">Aucun vote pour l\'instant. À vous d\'ouvrir le bal.</p>'
      + '<h4 class="vt-sub" id="vtPodT" hidden>La plus grande Hype</h4><ol class="vt-pod" id="vtPod" aria-label="Podium des jeux" hidden></ol>'
      + '<h4 class="vt-sub" id="vtListT" hidden>Le détail des voix</h4><ol class="vt-list" id="vtList" aria-labelledby="vtListT"></ol>'
      + '<h4 class="vt-sub" id="vtCitesT" hidden>Également cités, une voix chacun</h4><ul class="vt-cites" id="vtCites" aria-labelledby="vtCitesT" hidden></ul>'
      + '<h4 class="vt-sub" id="vtFormesT" hidden>Les médaillés par catégorie</h4><ul class="vt-formes" id="vtFormes" aria-labelledby="vtFormesT" hidden></ul></div>'
      + "</div>";
    (q("#avent") || q("header.hero")).insertAdjacentElement("afterend", sec);
    const gala = document.createElement("div");
    gala.className = "vt-gala";
    gala.setAttribute("aria-hidden", "true");
    gala.innerHTML = '<i class="vt-gb"></i><i class="vt-gc"></i><i class="vt-gp"></i><i class="vt-gv"></i>';
    document.body.appendChild(gala);

    const a = document.createElement("a");
    a.className = "go avgo";
    a.href = "#vote";
    a.innerHTML = '<svg viewBox="0 0 18 22" aria-hidden="true"><path d="M1 21v-8h5v8zM6.5 21V6h5v15zM12 21v-5h5v5z" fill="currentColor"/></svg>Voter pour mon jeu préféré';
    const ancre = q(".avgo") || q(".lead");
    if (ancre) ancre.insertAdjacentElement("afterend", a);

    q("#vtGate").addEventListener("submit", async e => {
      e.preventDefault();
      const code = q("#vtCode").value.trim();
      if (!code) return say("#vtGateMsg", "Saisissez le code d'équipe.", "err");
      say("#vtGateMsg", "", "");
      let r;
      try { r = await call({ code }); } catch (err) { r = { status: 0, j: {} }; }
      if (r.status === 200) { mem.code = code; save(); q("#vtCode").value = ""; votes = recu(r.j.votes); hier = Array.isArray(r.j.hier) ? recu(r.j.hier) : hier; if (Array.isArray(r.j.liste)) noms = r.j.liste; anonyme = false; etat(r.j); show(true); render(); palmares(); }
      else if (r.status === 401) say("#vtGateMsg", "Code inconnu. Demandez-le à l'équipe de pharmacotechnie.", "err");
      else say("#vtGateMsg", "Le vote ne répond pas. Réessayez dans un instant.", "err");
    });

    q("#vtForm").addEventListener("submit", async e => {
      e.preventDefault();
      const prenom = (noms.length ? q("#vtNom").value : q("#vtPrenom").value).trim(), btn = q("#vtBtn");
      if (noms.length && !prenom) return say("#vtMsg", "Choisissez votre prénom dans la liste.", "err");
      if (prenom.length < 2 || prenom.length > 24 || !/^\p{L}+(?:[-'’]\p{L}+)*$/u.test(prenom))
        return say("#vtMsg", "Un seul prénom, sans espace ni chiffre (trait d'union accepté).", "err");
      const cats = {};
      document.querySelectorAll("#vtForm select[data-c]").forEach(e => { if (e.value) cats[e.dataset.c] = e.value; });
      const hy = q("#vtForm input[data-h]:checked"), jeu = (hy && cats[hy.dataset.h]) || "";
      const nb = (jeu ? 1 : 0) + Object.keys(cats).length;
      if (!nb) return say("#vtMsg", "Décernez au moins une médaille : choisissez un jeu.", "err");
      const cle = norm(prenom) + "|" + jeu + "|" + KS.map(k => cats[k] || "").join("|");
      btn.disabled = true;
      let r;
      try { r = await call({ code: codeVote(), prenom, jeu, cats, remplacer: aConfirmer === cle }); } catch (err) { r = { status: 0, j: {} }; }
      btn.disabled = false;
      if (r.status === 200) {
        mem.prenom = prenom; save();
        votes = r.j.votes ? recu(r.j.votes) : votes;
        reset();
        say("#vtMsg", r.j.inchange ? "C'était déjà votre bulletin." : (r.j.remplace ? "Bulletin remplacé : " : "Bulletin enregistré : ") + (nb - (jeu ? 1 : 0)) + (nb - (jeu ? 1 : 0) > 1 ? " médailles" : " médaille") + (jeu ? " et votre plus grande Hype" : "") + ". Merci " + prenom + " !", "ok");
        render(jeu || true);
      } else if (r.status === 409) {
        aConfirmer = cle;
        btn.textContent = "Remplacer ce bulletin";
        say("#vtMsg", r.j.prenom + " a déjà déposé un bulletin. Si c'est vous, validez de nouveau pour le remplacer." + (noms.length ? "" : " Sinon, ajoutez une initiale à votre prénom."), "warn");
      } else if (r.status === 401) { delete mem.code; save(); load(); }
      else if (r.status === 400 && r.j.error === "liste") { say("#vtMsg", "Ce prénom n'est pas dans la liste des participants. Prévenez l'équipe de pharmacotechnie.", "err"); load(); }
      else if (r.status === 400 && r.j.error === "prenom") say("#vtMsg", "Un seul prénom, sans espace ni chiffre (trait d'union accepté).", "err");
      else if (r.status === 403 && r.j.error === "scellee") say("#vtMsg", "Jury sous hotte : le vote n'est pas encore ouvert.", "warn");
      else if (r.status === 403 && r.j.error === "close") load();
      else if (r.status === 403) say("#vtMsg", "Le vote est complet.", "err");
      else say("#vtMsg", "Vote impossible pour l'instant. Réessayez dans un instant.", "err");
    });

    q("#vtPrenom").addEventListener("input", reset);
    q("#vtNom").addEventListener("change", reset);
    // Une seule plus grande Hype, cochée sur une catégorie médaillée ; changer ou vider la médaille la fait tomber.
    const cases = () => [...document.querySelectorAll("#vtForm input[data-h]")];
    const accorder = () => cases().forEach(c => { c.disabled = !q("#vtC" + c.dataset.h).value; if (c.disabled) c.checked = false; });
    document.querySelectorAll("#vtForm select[data-c]").forEach(e => e.addEventListener("change", () => { const c = q('#vtForm input[data-h="' + e.dataset.c + '"]'); c.checked = false; accorder(); reset(); }));
    cases().forEach(c => c.addEventListener("change", () => { if (c.checked) cases().forEach(x => { if (x !== c) x.checked = false; }); reset(); }));
    sec.addEventListener("vt-accorder", accorder);
    q("#vtRefresh").addEventListener("click", () => load());
    q("#vtFormes").addEventListener("click", e => {
      const b = e.target.closest(".vt-tg"); if (!b) return;
      const k = b.dataset.cat, tir = q("#vtc-" + k), on = !catOuv.has(k);
      catOuv[on ? "add" : "delete"](k); b.setAttribute("aria-expanded", String(on)); if (!tir) return;
      tir.classList.toggle("ouvert", on);
      if (on && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) { tir.classList.add("ferme"); void tir.offsetWidth; requestAnimationFrame(() => requestAnimationFrame(() => tir.classList.remove("ferme"))); }
    });
    window.addEventListener("hashchange", view);
    window.addEventListener("pharmaco-groupe", () => { if (!sec.hidden) { q("#vtNom").innerHTML = ""; reset(); say("#vtMsg", "", ""); load(); } });
    view();
  }

  function say(sel, text, kind) {
    const el = q(sel);
    el.textContent = text;
    el.className = "vt-msg" + (kind ? " " + kind : "");
  }

  function reset() {
    aConfirmer = "";
    q("#vtBtn").textContent = "Déposer mon bulletin";
  }

  function show(ok) {
    q("#vtGate").hidden = ok;
    q("#vtForm").hidden = !ok || clos;
    q("#vtClos").hidden = !ok || !clos;
    q("#vtHall").hidden = !ok;
  }

  function view() {
    const on = location.hash === "#vote";
    sec.hidden = !on;
    document.documentElement.classList.toggle("vt-on", on); // fond de gala propre à la page
    if (!on) return;
    document.querySelectorAll("#avent,.ind,.bar,main").forEach(e => { e.hidden = true; });
    sec.scrollIntoView({ block: "start" });
    load();
  }

  async function load() {
    const code = codeVote();
    try { if (window.PharmacoGroupe) window.PharmacoGroupe.bascule(q("#vtGrp")); } catch (e) {}
    if (!code) { if (pal) pal.vider(); return lirePublic(); }
    let r;
    try { r = await call({ code }); } catch (e) { r = { status: 0, j: {} }; }
    if (r.status === 401) { if (code === mem.code) { delete mem.code; save(); } if (pal) pal.vider(); return lirePublic(); }
    anonyme = false;
    if (r.status === 200) etat(r.j);
    show(true);
    if (r.status !== 200) return say("#vtMsg", "Le classement ne répond pas. Réessayez dans un instant.", "err");
    votes = recu(r.j.votes);
    hier = Array.isArray(r.j.hier) ? recu(r.j.hier) : null;
    if (Array.isArray(r.j.liste)) noms = r.j.liste;
    render();
    palmares();
  }

  const voix = n => n + " voix";

  function render(flash) {
    const par = new Map();
    votes.forEach(v => { if (!v.g) return; if (!par.has(v.g)) par.set(v.g, []); par.get(v.g).push(v); });
    const rows = [...par].map(([g, vs]) => ({ g, vs })).sort((a, b) => b.vs.length - a.vs.length || a.g.localeCompare(b.g, "fr"));
    const moi = mem.prenom ? norm(mem.prenom) : "";
    let rang = 0, prec = -1;
    rows.forEach((r, i) => { if (r.vs.length !== prec) { rang = i + 1; prec = r.vs.length; } r.rang = rang; r.jeu = BY.get(r.g); });
    const img = (g, lazy) => (g ? '<img src="img/' + h(g.img) + '" alt=""' + (lazy ? ' loading="lazy"' : "") + ">" : "");
    // Évolution depuis la veille : seulement s'il y avait des bulletins à minuit (sinon, pas de point de comparaison).
    const H = hier && hier.length ? hier : null, RH = H ? rangsDe(H, v => v.g) : null;
    const evoDe = (R, g, rang) => (!R ? "" : R.has(g) ? evo(R.get(g) - rang) : evo(0, true));

    // Podium : les trois premiers rangs, les ex aequo partagent une marche. Toujours montré (demande du pharmacien, 23 décembre :
    // six jeux à une voix le faisaient disparaître au profit d'une liste) ; au-delà de six ex aequo, une marche en montre six et « +n ».
    const tete = rows.filter(r => r.rang <= 3), podium = tete.length > 0;
    q("#vtPod").hidden = !podium;
    q("#vtPodT").hidden = !rows.length;
    q("#vtListT").textContent = podium ? "Le détail des voix" : "Le classement et le détail des voix";
    q("#vtPod").innerHTML = !podium ? "" : [1, 2, 3].map(n => {
      const L = tete.filter(r => r.rang === n);
      // Ex aequo (demande du pharmacien, 16 décembre) : pastille « n ex aequo », noms en liste serrée, boîtes côte à côte sur la
      // marche au lieu d'une colonne empilée, comme les joueurs du palmarès.
      if (L.length > 1) return '<li class="vt-step s' + n + " ex ex" + Math.min(L.length, 3) + '"><p class="vt-exq">' + L.length + ' ex aequo</p><ul>' + L.slice(0, 6).map(r => '<li data-g="' + h(r.g) + '"><b>' + h(r.g) + "</b>" + evoDe(RH, r.g, r.rang) + "</li>").join("") + (L.length > 6 ? "<li><b>+" + (L.length - 6) + "</b></li>" : "")
        + '</ul><div class="vt-exa">' + L.slice(0, 6).map(r => img(r.jeu)).join("") + '</div><div class="vt-socle">' + med(n) + "<span>" + voix(L[0].vs.length) + '<span class="sr"> chacun, ex aequo</span></span></div></li>';
      return !L.length ? "" : '<li class="vt-step s' + n + '"><ul>' + L.map(r => '<li data-g="' + h(r.g) + '">' + img(r.jeu) + "<b>" + h(r.g) + "</b>" + evoDe(RH, r.g, r.rang) + "</li>").join("")
        + '</ul><div class="vt-socle">' + med(n) + "<span>" + voix(L[0].vs.length) + (L.length > 1 ? '<span class="sr"> chacun, ex aequo</span>' : "") + "</span></div></li>";
    }).join("");

    // La Hype par catégorie : les voix de catégorie des bulletins, comptées à part de la voix générale. Égalité en tête :
    // ex aequo. Le classement complet de la catégorie se déplie sous son lauréat.
    // Tiroir de chaque catégorie : tous ses jeux, leurs voix, leurs plus grandes Hype et leur évolution depuis hier.
    const tiroirCat = (k, L, RK) => {
      const ouv = catOuv.has(k), tot = L.reduce((t, r) => t + r[1], 0), hy = g => (par.get(g) || []).length;
      return '<button type="button" class="vt-tg" data-cat="' + k + '" aria-expanded="' + ouv + '" aria-controls="vtc-' + k + '">Toutes les voix (' + tot + ')<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M2 2l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>'
        + '<div class="vt-tir' + (ouv ? " ouvert" : "") + '" id="vtc-' + k + '"><div><ul class="vt-tl">' + L.map(r => '<li class="r' + r.rg + '"><i><span class="sr">Rang </span>' + r.rg + '</i><span class="vt-tn"><b>' + h(r[0]) + "</b>" + evoDe(RK, r[0], r.rg)
          + (hy(r[0]) ? "<small>dont " + hy(r[0]) + (hy(r[0]) > 1 ? " plus grandes Hype" : " plus grande Hype") + "</small>" : "") + '</span><span class="vt-tv">' + voix(r[1]) + '</span><span class="vt-tb" aria-hidden="true"><u style="width:' + r[1] / L[0][1] * 100 + '%"></u></span></li>').join("") + "</ul></div></div>";
    };
    q("#vtFormes").innerHTML = KS.map(k => {
      const n = new Map();
      votes.forEach(v => { const g = voixCat(v, k); if (g) n.set(g, (n.get(g) || 0) + 1); });
      const L = [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"));
      let rg = 0;
      L.forEach((r, i) => { if (!i || r[1] !== L[i - 1][1]) rg = i + 1; r.rg = rg; });
      const P = [1, 2, 3].map(m => L.filter(r => r.rg === m)), RK = H ? rangsDe(H, v => voixCat(v, k)) : null;
      const jaq = r => { const g = BY.get(r[0]); return g ? '<img src="img/' + h(g.img) + '" alt="" title="' + h(r[0]) + '" loading="lazy">' : ""; };
      return "<li" + (L.length ? "" : ' class="vide"') + "><small>" + h(CATS[k].n + " · " + CATS[k].f) + "</small>"
        + (!L.length ? "<b>Pas encore de voix</b><span>à vous de doser</span>"
          : '<ol class="vt-mini" aria-hidden="true">' + P.map((S, i) => '<li class="s' + (i + 1) + (S.length ? "" : " nul") + '"><span class="vt-mj">' + S.slice(0, 2).map(jaq).join("") + (S.length > 2 ? "<em>+" + (S.length - 2) + "</em>" : "") + '</span><span class="vt-mb">' + med(i + 1) + "</span></li>").join("") + "</ol>"
            + '<ol class="vt-mrk" aria-label="' + h("Podium " + CATS[k].n) + '">' + P.map((S, i) => !S.length ? "" : '<li class="r' + (i + 1) + '"><i><span class="sr">Rang </span>' + (i + 1) + "</i><b>" + (S.length <= 2 ? S.map(r => h(r[0]) + evoDe(RK, r[0], r.rg)).join(" et ") : S.length + " jeux à égalité") + "</b><span>" + voix(S[0][1]) + (S.length > 1 ? S.length === 2 ? " chacun, ex\u00a0aequo" : " chacun" : "") + "</span></li>").join("") + "</ol>"
            + tiroirCat(k, L, RK)) + "</li>";
    }).join("");

    // Détail des voix : les jeux du podium et ceux qui ont au moins deux voix. Les autres sont regroupés en dessous.
    const detail = rows.filter(r => r.vs.length > 1 || (podium && r.rang <= 3)), cites = rows.filter(r => !detail.includes(r));
    q("#vtList").innerHTML = detail.map(r => {
      const vu = podium && r.rang <= 3;
      return '<li class="vt-row' + (r.rang <= 3 ? " r" + r.rang : "") + (vu ? " np" : "") + '" data-g="' + h(r.g) + '">' + (r.rang <= 3 ? med(r.rang) : '<span class="vt-rk"><span class="sr">Rang </span>' + r.rang + "</span>")
        + (vu ? "" : img(r.jeu, true) || "<span></span>")
        + '<div class="vt-main"><p class="vt-n"><b>' + h(r.g) + "</b>" + evoDe(RH, r.g, r.rang) + "<span>" + voix(r.vs.length) + "</span></p>"
        + (anonyme ? "" : '<ul class="vt-who" aria-label="Ont voté pour ce jeu">' + r.vs.map(v => "<li" + (norm(v.p) === moi ? ' class="me"' : "") + ">" + h(v.p) + "</li>").join("") + "</ul>") + "</div></li>";
    }).join("");
    q("#vtCites").innerHTML = cites.map(r => '<li data-g="' + h(r.g) + '"' + (!anonyme && norm(r.vs[0].p) === moi ? ' class="me"' : "") + ">" + h(r.g) + (anonyme ? "" : "<small>" + h(r.vs[0].p) + "</small>") + "</li>").join("");
    q("#vtFormes").hidden = q("#vtFormesT").hidden = !votes.length;
    q("#vtListT").hidden = !detail.length;
    q("#vtCites").hidden = q("#vtCitesT").hidden = !cites.length;
    const tous = new Set(rows.map(r => r.g));
    votes.forEach(v => KS.forEach(k => { const g = voixCat(v, k); if (g) tous.add(g); }));
    const nb = anonyme ? bulletins : votes.length;
    q("#vtSum").textContent = votes.length ? nb + (nb > 1 ? " bulletins · " : " bulletin · ") + tous.size + (tous.size > 1 ? " jeux cités" : " jeu cité") : "";
    const fin = jourFin();
    q("#vtFin").textContent = fin && !clos ? "Clôture : " + fin + " à minuit" : "";
    q("#vtClosT").textContent = "Le vote est clos" + (fin ? " depuis le " + fin + " à minuit" : "") + ". Le lot est libéré : voici le palmarès.";
    q("#vtEmpty").hidden = votes.length > 0;

    const mien = !anonyme && moi && votes.find(v => norm(v.p) === moi);
    const mine = q("#vtMine");
    mine.hidden = !mien;
    if (mien) mine.textContent = mien.p + ", votre bulletin : " + KS.map(k => (voixCat(mien, k) ? CATS[k].n + ", " + voixCat(mien, k) : "")).concat([mien.g ? "plus grande Hype, " + mien.g : "plus grande Hype à désigner"]).filter(Boolean).join(" ; ") + ".";
    if (!q("#vtPrenom").value && mem.prenom) q("#vtPrenom").value = mem.prenom;
    lister();
    // Bulletin déjà déposé : il revient dans le formulaire tant que rien n'y est choisi (jamais par-dessus une saisie en cours).
    const champs = [...document.querySelectorAll("#vtForm select[data-c]")];
    if (mien && !champs.some(e => e.value)) {
      champs.forEach(e => { e.value = voixCat(mien, e.dataset.c); });
      sec.dispatchEvent(new Event("vt-accorder"));
      document.querySelectorAll("#vtForm input[data-h]").forEach(c => { c.checked = Boolean(mien.g) && voixCat(mien, c.dataset.h) === mien.g; });
    }

    if (typeof flash === "string") {
      const cible = [...document.querySelectorAll("#vtHall [data-g]")].filter(e => e.dataset.g === flash);
      cible.forEach(e => e.classList.add("vt-hit"));
      if (cible[0]) cible[0].scrollIntoView({ block: "nearest" });
    }
  }
})();
