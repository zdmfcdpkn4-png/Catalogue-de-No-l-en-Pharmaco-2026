/* Blind test au xylophone dans le sapin (demandes du pharmacien, 8 et 9 décembre) : en fin de goutte du 24 décembre,
   après la surprise du jour et le booster de l'enquête. Dix airs tirés par le serveur, joués au xylophone
   (xylophone.js, chargé à ce moment-là seulement, ambiance de soirée), quatre titres proposés, chrono visible.
   Propre au site Vercel, chargé après index.html ; ne touche pas au sapin : il regarde le panneau de la goutte
   (#avPanel) et, quand la goutte du jour JOUR s'y affiche, glisse le blind test dessous. Le jour se lit dans le titre
   de la goutte (« Dose du 24 décembre »). Ce fichier ne contient ni titre ni mélodie : tout vient du serveur, à
   l'instant où le chrono de l'air part.

   Serveur : action « blind » de /api/enigme, avec le code et le pseudo gardés sur l'appareil par enigme.js.
     { action: "blind" }                 lecture seule ;
     { action: "blind", lancer: true }   lance le chrono de l'air courant (ou rend l'air déjà en cours) ;
     { action: "blind", rep: k }         scelle la réponse (0 à 3 : rang de la proposition ; -1 : temps écoulé).
   Réponse : { blind: vue }, vue = { etat, jour, ferme, nb, i, fini, q?: { k, notes, tempo, options, duree, reste },
   pts?, bonnes?, detail?: [{ titre, choix, juste }] }.
   Verdict (décision du pharmacien, 9 décembre : verdict immédiat, 2 points par air, 20 au plus) : dès que la vue porte
   `detail`, la page montre après chaque air le bon titre, juste ou faux, et le score (`pts`), puis à la fin le tableau
   au logo. Tant que le serveur ne rend `detail` qu'à la clôture, la page dit seulement « Réponse scellée » et annonce
   les résultats pour le lendemain de la clôture : elle suit ce que le serveur lui donne, elle ne juge rien elle-même.
   Champs facultatifs lus s'ils existent : `max` (points possibles ; sinon 2 par air), `pts` d'une ligne de `detail`.

   Rien sans joueur identifié sur l'appareil (une invitation à se connecter), rien si le serveur ne connaît pas
   l'action ou ne répond pas (la goutte reste telle quelle). Une réponse n'est jamais perdue : elle est gardée sur
   l'appareil jusqu'à l'accusé du serveur et renvoyée tant que le réseau manque ; page rechargée pendant un air, il
   reprend avec le temps restant donné par le serveur.
   Son : PharmacoXylophone.eveil() est appelée dans le geste qui lance chaque air (règle de Safari). Pendant un air,
   le témoin window.PharmacoBlindSon vaut true et l'évènement « pm-blind-son » part sur window (même modèle que
   PharmacoJeuxSon) ; les sons et vidéos du panneau de la goutte sont mis en pause et l'ambiance du sapin arrêtée.
   Adresse d'essai : ?blind=12 monte le blind test dans la goutte du 12 ; ?blind=non coupe tout. */
(() => {
  let essai = null; try { essai = new URLSearchParams(location.search).get("blind"); } catch (e) {}
  if (essai === "non") return;
  const JOUR = /^\d{1,2}$/.test(essai || "") ? +essai : 24;
  const API = "/api/enigme", CLE_ENIGME = "pharmacotechnie-enigme-2026", CLE = "pharmaco-blind-test-2026";
  const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  let vue = null, zone = null, lecteur = null, tableau = null, raf = 0, echeance = 0, duree = 0, enCours = false;
  let geste = false, confirme = false, envoi = false, choisi = null, dernier = null, note = "", seconde = -1, module = null;

  const lire = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
  const ecrire = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const memoire = () => lire(CLE_ENIGME) || {};
  const cleAttente = () => CLE + "-attente-" + String(memoire().prenom || "").toLowerCase();
  const vibre = n => { try { if (typeof window.PharmacoVibre === "function") window.PharmacoVibre(n); } catch (e) {} };
  const mk = (t, c, txt) => { const x = document.createElement(t); if (c) x.className = c; if (txt !== undefined) x.textContent = txt; return x; };
  const charger = () => module || (module = new Promise((ok, ko) => {
    if (window.PharmacoXylophone) return ok(window.PharmacoXylophone);
    const sc = document.createElement("script"); sc.src = "xylophone.js";
    sc.onload = () => (window.PharmacoXylophone ? ok(window.PharmacoXylophone) : ko()); sc.onerror = () => { module = null; ko(); };
    document.head.appendChild(sc);
  }));
  const appel = async corps => {
    const mem = memoire();
    if (!mem.code || !mem.prenom) return null;
    const r = await fetch(API, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.assign({ code: mem.code, prenom: mem.prenom, action: "blind" }, corps)) });
    let j = {}; try { j = await r.json(); } catch (e) {}
    return { status: r.status, j };
  };
  // Lendemain de la clôture, en toutes lettres : « 2026-12-29 » donne « 30 décembre ».
  const lendemain = iso => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); if (!m) return "";
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3] + 1));
    return (d.getUTCDate() === 1 ? "1er" : d.getUTCDate()) + " " + MOIS[d.getUTCMonth()];
  };
  const jugee = () => Array.isArray(vue && vue.detail);                 // le serveur rend-il le verdict ?
  const maxi = () => (vue && Number(vue.max)) || (vue ? vue.nb * 2 : 0);

  /* ---------- Le silence autour de l'air ---------- */
  const son = on => {
    if (Boolean(window.PharmacoBlindSon) === on) return;
    window.PharmacoBlindSon = on;
    try { window.dispatchEvent(new Event("pm-blind-son")); } catch (e) {}
    if (!on) return;
    document.querySelectorAll("#avPanel audio, #avPanel video").forEach(m => { try { if (!m.paused && !m.muted) m.pause(); } catch (e) {} });
    try { if (typeof avMusique === "function") avMusique(); } catch (e) {} // l'ambiance du sapin s'arrête en fondu
  };

  /* ---------- Les styles ---------- */
  const CSS = `
.bt-sapin{margin-top:18px;padding-top:14px;border-top:2px dashed var(--line,#26076D);font-family:var(--display,"Bricolage Grotesque","Trebuchet MS",system-ui,sans-serif);color:var(--on-surface,#26076D);text-align:left}
.bt-sapin *{box-sizing:border-box}
.bt-h{margin:0;font:800 1.15rem/1.2 var(--display,"Bricolage Grotesque",system-ui,sans-serif);text-wrap:balance}
.bt-tete{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin:8px 0 0;font:600 .72rem/1.3 var(--mono,"IBM Plex Mono",ui-monospace,monospace);text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#4E3D7C)}
.bt-tete b{font:800 1rem/1 var(--display,"Bricolage Grotesque",system-ui,sans-serif);color:var(--on-surface,#26076D);font-variant-numeric:tabular-nums;letter-spacing:0}
.bt-p{margin:8px 0 0;font-size:.95rem;line-height:1.4}
.bt-regles{margin:10px 0 0;padding:0;list-style:none;display:grid;gap:7px;font-size:.92rem;line-height:1.35}
.bt-regles li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:9px;align-items:baseline}
.bt-regles b{display:inline-block;min-width:3.4em;padding:2px 8px;text-align:center;border-radius:999px;background:var(--pressed,#26076D);color:var(--pressed-on,#ECD567);font-size:.78rem;line-height:1.5}
.bt-son{margin:10px 0 0;font:600 .72rem/1.4 var(--mono,"IBM Plex Mono",ui-monospace,monospace);color:var(--muted,#4E3D7C)}
.bt-warn{margin:12px 0 0;padding:9px 11px;border:2px solid var(--line,#26076D);border-radius:10px;background:#F7EBB8;font-size:.9rem;line-height:1.35}
.bt-acts{display:flex;flex-wrap:wrap;gap:9px;margin:12px 0 0}
.bt-go,.bt-non{min-height:48px;margin:0;padding:9px 20px;font:800 1rem/1.1 var(--display,"Bricolage Grotesque",system-ui,sans-serif);border:2.5px solid var(--line,#26076D);border-radius:999px;cursor:pointer;touch-action:manipulation}
.bt-go{flex:1 1 200px;color:var(--pressed-on,#ECD567);background:var(--pressed,#26076D);box-shadow:3px 3px 0 var(--shadow,#26076D)}
.bt-non{color:var(--on-surface,#26076D);background:#fff}
.bt-go:active:not(:disabled){transform:translate(2px,2px);box-shadow:1px 1px 0 var(--shadow,#26076D)}
.bt-go:disabled{opacity:.6;cursor:default;box-shadow:none}
.bt-sapin button:focus-visible{outline:3px solid var(--focus,#26076D);outline-offset:3px}
.bt-chrono{position:relative;height:16px;margin:10px 0 0;border:2.5px solid var(--line,#26076D);border-radius:999px;background:#fff;overflow:hidden}
.bt-chrono i{position:absolute;inset:0;transform-origin:0 50%;background:#ECD567}
.bt-chrono.fin i{background:#EC7739}
.bt-temps{margin:4px 0 0;font:600 .72rem/1.3 var(--mono,"IBM Plex Mono",ui-monospace,monospace);color:var(--muted,#4E3D7C);font-variant-numeric:tabular-nums}
.bt-opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;margin:12px 0 0}
.bt-opt{display:flex;align-items:center;gap:9px;min-width:0;min-height:54px;margin:0;padding:8px 10px;text-align:left;font:700 .92rem/1.2 var(--display,"Bricolage Grotesque",system-ui,sans-serif);color:var(--on-surface,#26076D);background:#fff;border:2.5px solid var(--line,#26076D);border-radius:12px;cursor:pointer;touch-action:manipulation}
.bt-opt i{display:grid;place-items:center;flex:0 0 auto;width:28px;height:28px;border-radius:50%;border:2px solid var(--line,#26076D);background:#F4F2F8;font:800 .85rem/1 var(--display,"Bricolage Grotesque",system-ui,sans-serif);font-style:normal}
.bt-opt span{min-width:0;overflow-wrap:break-word;hyphens:auto}
.bt-opt:disabled{cursor:default;opacity:.55}
.bt-opt.pris{opacity:1;background:var(--pressed,#26076D);color:var(--pressed-on,#ECD567)}
.bt-opt.pris i{background:#ECD567;color:#26076D}
.bt-verdict{margin:12px 0 0;padding:12px;border:2.5px solid var(--line,#26076D);border-radius:12px;background:#fff;font-size:.95rem;line-height:1.4}
.bt-verdict b{display:block;font-size:1.05rem;line-height:1.25}
.bt-verdict.bon{background:#DDF3E6;border-color:#1C7454}.bt-verdict.faux{background:#F8DCD6;border-color:#AE3A2C;border-style:dashed}
.bt-note{margin:8px 0 0;min-height:1.2em;font:600 .72rem/1.4 var(--mono,"IBM Plex Mono",ui-monospace,monospace);color:var(--muted,#4E3D7C)}
.bt-detail{margin:12px 0 0;padding:0;list-style:none;display:grid;gap:6px}
.bt-detail li{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:9px;align-items:baseline;padding:8px 10px;border:2px solid var(--line,#26076D);border-radius:10px;background:#fff;font-size:.88rem;line-height:1.3}
.bt-detail li.faux{border-style:dashed;background:#FBF1EE}
.bt-detail small{display:block;font:600 .68rem/1.35 var(--mono,"IBM Plex Mono",ui-monospace,monospace);color:var(--muted,#4E3D7C)}
.bt-detail em{font:800 .8rem/1 var(--display,"Bricolage Grotesque",system-ui,sans-serif);font-style:normal;font-variant-numeric:tabular-nums}
@media(max-width:380px){.bt-opt{font-size:.8rem;padding:6px;gap:6px}.bt-opt i{width:24px;height:24px;font-size:.75rem}}
@media(prefers-reduced-motion:reduce){.bt-go:active:not(:disabled){transform:none}}
`;
  const styles = () => { if (document.getElementById("bt-css")) return; const s = mk("style"); s.id = "bt-css"; s.textContent = CSS; document.head.appendChild(s); };

  /* ---------- Les écrans ---------- */
  const libere = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (lecteur) { try { lecteur.demonter(); } catch (e) {} lecteur = null; }
    if (tableau) { try { tableau.fermer(); } catch (e) {} tableau = null; }
  };
  const tete = (gauche, score) => {
    const t = mk("p", "bt-tete"); t.append(mk("span", "", gauche));
    if (score) { const s = mk("span", "", "Score "); s.append(mk("b", "", String(vue.pts || 0))); t.append(s); }
    return t;
  };
  const bouton = (cls, txt, fn) => { const b = mk("button", cls, txt); b.type = "button"; b.addEventListener("click", fn); return b; };
  const lignes = () => {
    const ul = mk("ul", "bt-detail");
    vue.detail.forEach((d, i) => {
      const li = mk("li", d.juste ? "" : "faux"), c = mk("span");
      c.append(mk("b", "", String(d.titre)), mk("small", "", d.juste ? "Reconnu" : d.choix ? "Votre réponse : " + d.choix : "Sans réponse"));
      li.append(mk("em", "", String(i + 1)), c, mk("em", "", d.juste ? "+" + (Number(d.pts) || 2) : "0"));
      ul.append(li);
    });
    return ul;
  };
  const bilan = corps => {
    const X = window.PharmacoXylophone; if (!X || !X.bilan) return;
    const D = vue.detail, bonnes = vue.bonnes !== undefined ? vue.bonnes : D.filter(d => d.juste).length, vides = D.filter(d => !d.choix).length;
    const pts = vue.pts !== undefined ? vue.pts : D.reduce((s, d) => s + (d.juste ? Number(d.pts) || 2 : 0), 0), part = maxi() ? pts / maxi() : 0;
    tableau = X.bilan(corps, {
      score: pts, max: maxi(), airs: D.map(d => (d.juste ? 1 : 0)),
      chiffres: [[bonnes + "/" + vue.nb, "airs reconnus"], [vides, "sans réponse"], [vue.nb, "airs joués"]],
      phrase: part >= 0.8 ? "Oreille validée : lot libéré avec les félicitations du contrôle." : part >= 0.5 ? "Dosage correct : quelques airs sont restés sous scellé." : "Lot à retravailler : un tour de chant s'impose avant le réveillon."
    });
  };

  function peindre() {
    if (!zone || !zone.isConnected || !vue) return;
    libere();
    zone.textContent = "";
    zone.append(mk("h3", "bt-h", "Blind test au xylophone"));
    const fini = vue.fini || vue.i >= vue.nb;
    if (vue.etat === "close") { son(false); return clos(); }
    if (vue.q) return manche();
    son(false);
    if (fini) return termine();
    if (!vue.i) return accueil();
    entreDeux();
  }
  function accueil() {
    zone.append(mk("p", "bt-p", "Dix airs joués au xylophone, tirés au sort. À vous de retrouver le titre de chacun."));
    const ul = mk("ul", "bt-regles");
    [["♪", "Chaque air est joué une fois, avec deux réécoutes au plus."], ["A B C D", "Quatre titres proposés, une seule réponse, scellée dès le toucher."], ["2 pts", "Deux points par air reconnu, vingt au plus. Le chrono court dès le lancement de l'air."]]
      .forEach(l => { const li = mk("li"); li.append(mk("b", "", l[0]), mk("span", "", l[1])); ul.append(li); });
    zone.append(ul, mk("p", "bt-son", "Montez le son et désactivez le mode silencieux avant de lancer."));
    const acts = mk("div", "bt-acts");
    if (confirme) {
      const w = mk("p", "bt-warn"); w.setAttribute("role", "alert");
      w.append("Vous jouez en tant que ", mk("b", "", String(memoire().prenom || "")), ". Dix airs d'affilée, une seule série : dès le lancement, le chrono de chaque air est impossible à arrêter.");
      zone.append(w);
      acts.append(bouton("bt-go", "Je confirme, je lance", lancer), bouton("bt-non", "Pas maintenant", () => { confirme = false; peindre(); }));
    } else acts.append(bouton("bt-go", "Lancer le blind test", () => { confirme = true; peindre(); const b = zone.querySelector(".bt-go"); if (b) b.focus({ preventScroll: true }); }));
    zone.append(acts, mk("p", "bt-note", note));
  }
  function verdict() {
    const D = jugee() ? vue.detail[vue.detail.length - 1] : null;
    if (D) {
      const v = mk("div", "bt-verdict " + (D.juste ? "bon" : "faux")); v.setAttribute("role", "status");
      v.append(mk("b", "", D.juste ? "Bien entendu : +" + (Number(D.pts) || 2) + " points" : D.choix ? "Raté" : "Temps écoulé"), "C'était « " + D.titre + " »." + (!D.juste && D.choix ? " Vous aviez répondu « " + D.choix + " »." : ""));
      return v;
    }
    const v = mk("div", "bt-verdict"); v.setAttribute("role", "status");
    v.append(mk("b", "", dernier && dernier.vide ? "Temps écoulé" : "Réponse scellée"), dernier && dernier.vide ? "Cet air est scellé sans réponse." : "Le verdict sortira avec les résultats.");
    return v;
  }
  function entreDeux() {
    zone.append(tete("Air " + vue.i + " sur " + vue.nb, jugee()), verdict());
    const acts = mk("div", "bt-acts"); acts.append(bouton("bt-go", "Air suivant", lancer));
    zone.append(acts, mk("p", "bt-note", note));
  }
  function termine() {
    zone.append(tete(vue.nb + " airs sur " + vue.nb, false));
    if (jugee()) { const c = mk("div"); zone.append(c); bilan(c); zone.append(lignes()); return; }
    const j = lendemain(vue.ferme);
    zone.append(mk("p", "bt-p", (vue.nb === 10 ? "Dix" : vue.nb) + " réponses scellées" + (j ? ", résultats le " + j + "." : ".")));
  }
  function clos() {
    if (!jugee() || !vue.detail.length) { zone.append(mk("p", "bt-p", "Le blind test est clos.")); return; }
    zone.append(tete("Résultats", false));
    const c = mk("div"); zone.append(c); bilan(c); zone.append(lignes());
  }
  function manche() {
    const Q = vue.q, X = window.PharmacoXylophone;
    son(true);
    zone.append(tete("Air " + Q.k + " sur " + vue.nb, jugee()));
    const barre = mk("div", "bt-chrono"), jauge = mk("i"), temps = mk("p", "bt-temps");
    barre.setAttribute("aria-hidden", "true"); barre.append(jauge);
    const scene = mk("div"), opts = mk("div", "bt-opts"), msg = mk("p", "bt-note", note);
    msg.setAttribute("role", "status");
    (Q.options || []).slice(0, 4).forEach((t, k) => {
      const b = mk("button", "bt-opt" + (choisi === k ? " pris" : "")); b.type = "button"; b.dataset.k = k; b.disabled = envoi;
      b.append(mk("i", "", "ABCD"[k]), mk("span", "", String(t)));
      b.addEventListener("click", () => repondre(k));
      opts.append(b);
    });
    zone.append(barre, temps, scene, opts, msg);
    duree = Number(Q.duree) || 30;
    if (X) {
      lecteur = X.monter(scene, { notes: Q.notes, tempo: Q.tempo, timbre: Q.timbre, relectures: 2 });
      if (geste) { geste = false; lecteur.jouer(); } // lancé dans un geste : l'air part seul ; page rechargée : bouton « Écouter »
    }
    seconde = -1;
    const pas = () => {
      const reste = Math.max(0, (echeance - performance.now()) / 1000), s = Math.ceil(reste);
      jauge.style.transform = "scaleX(" + Math.min(1, reste / duree).toFixed(4) + ")";
      if (s !== seconde) {
        seconde = s; temps.textContent = s + " s pour répondre"; barre.classList.toggle("fin", s <= 5);
        if (s <= 5 && s > 0 && !envoi) vibre("tic");
      }
      if (reste <= 0) { if (!envoi) repondre(-1); return; }
      raf = requestAnimationFrame(pas);
    };
    pas();
  }

  /* ---------- Les échanges ---------- */
  const recoit = v => { vue = v; if (v && v.q) echeance = performance.now() + Math.max(0, Number(v.q.reste) || 0) * 1000; };
  const REFUS = { sapin: "Ouvrez d'abord la goutte du " + JOUR + " dans le sapin.", avenir: "Le blind test n'est pas encore ouvert.", close: "Le blind test est clos.", fini: "Les dix airs sont joués." };
  async function lancer() {
    if (enCours) return;
    enCours = true; note = "";
    try { window.PharmacoXylophone && window.PharmacoXylophone.eveil(); } catch (e) {} // dans le geste, avant tout appel au serveur
    zone.querySelectorAll(".bt-go,.bt-non").forEach(b => (b.disabled = true));
    let r = null; try { r = await appel({ lancer: true }); } catch (e) { r = null; }
    enCours = false;
    if (r && r.j && r.j.blind) { recoit(r.j.blind); confirme = false; choisi = null; dernier = null; geste = Boolean(vue.q); if (!vue.q) note = REFUS[r.j.error] || ""; }
    else note = r && r.status === 401 ? "Code inconnu : reconnectez-vous aux Pharmacogames." : (r && REFUS[r.j && r.j.error]) || "Le serveur ne répond pas : rien n'est lancé. Réessayez dans un moment.";
    peindre();
  }
  // Une réponse n'est jamais perdue : gardée sur l'appareil, renvoyée tant que le serveur n'a pas répondu.
  async function repondre(k) {
    if (envoi || !vue || !vue.q) return;
    envoi = true; choisi = k >= 0 ? k : null;
    const n = vue.q.k, z = zone;
    ecrire(cleAttente(), { k: n, rep: k });
    if (lecteur) try { lecteur.arreter(); } catch (e) {}
    cancelAnimationFrame(raf);
    z.querySelectorAll(".bt-opt").forEach(b => { b.disabled = true; b.classList.toggle("pris", +b.dataset.k === k); });
    const msg = z.querySelector(".bt-note");
    if (k >= 0) vibre("ok");
    for (let essaiN = 0; ; essaiN++) {
      let r = null; try { r = await appel({ rep: k }); } catch (e) { r = null; }
      if (r && r.j && r.j.blind) {
        ecrire(cleAttente(), null); envoi = false;
        dernier = { vide: k < 0 || r.j.error === "delai" }; note = r.j.error === "delai" ? "Réponse arrivée après le chrono : air scellé sans réponse." : "";
        recoit(r.j.blind); choisi = null;
        if (jugee() && vue.detail.length) vibre(vue.detail[vue.detail.length - 1].juste ? "bravo" : "rate");
        if (z === zone) peindre();
        return;
      }
      if (r && r.status === 401) { envoi = false; note = "Code inconnu : reconnectez-vous aux Pharmacogames."; if (msg) msg.textContent = note; return; }
      if (msg) msg.textContent = "Connexion perdue : votre réponse est gardée, nouvel envoi…";
      await new Promise(ok => setTimeout(ok, Math.min(6000, 1200 + essaiN * 600)));
      if (z !== zone || !z.isConnected) { envoi = false; return; } // goutte refermée : la réponse reste en attente sur l'appareil
    }
  }

  /* ---------- La pose dans la goutte ---------- */
  const jourDe = panneau => { const t = panneau.querySelector(".ap-h h3"), m = t && /^Dose du (\d+)/.exec(t.textContent.trim()); return m ? +m[1] : 0; };
  const quitter = () => { libere(); son(false); zone = null; envoi = false; geste = false; };
  async function poser(panneau) {
    if (enCours || panneau.querySelector(".bt-sapin")) return;
    enCours = true;
    try {
      const mem = memoire();
      styles();
      if (!mem.code || !mem.prenom) { // sans joueur identifié : une invitation, rien d'autre
        const z = mk("section", "bt-sapin"); z.setAttribute("aria-label", "Blind test au xylophone");
        z.append(mk("h3", "bt-h", "Blind test au xylophone"), mk("p", "bt-p", "Dix airs à reconnaître au xylophone. Connectez-vous aux Pharmacogames avec votre fiche pour jouer."));
        panneau.appendChild(z); zone = z; vue = null; return;
      }
      let r = null; try { r = await appel({}); } catch (e) { r = null; }
      if (!r || r.status !== 200 || !r.j || !r.j.blind || r.j.blind.etat === "avenir") return; // serveur muet : la goutte reste telle quelle
      try { await charger(); } catch (e) { return; }
      if (!panneau.isConnected || jourDe(panneau) !== JOUR || panneau.querySelector(".bt-sapin")) return;
      const z = mk("section", "bt-sapin"); z.dataset.jour = JOUR; z.setAttribute("aria-label", "Blind test au xylophone du " + JOUR + " décembre");
      panneau.appendChild(z); zone = z; confirme = false; choisi = null; dernier = null; note = ""; geste = false; envoi = false;
      recoit(r.j.blind);
      peindre();
      // Page rechargée pendant un air : une réponse restée en attente sur l'appareil repart aussitôt.
      const att = lire(cleAttente());
      if (att && vue.q && att.k === vue.q.k) repondre(att.rep); else if (att) ecrire(cleAttente(), null);
    } finally { enCours = false; }
  }
  const regarder = () => {
    const panneau = document.getElementById("avPanel"); if (!panneau) return false;
    const voir = () => {
      if (zone && !zone.isConnected) quitter();
      if (jourDe(panneau) === JOUR && !panneau.querySelector(".bt-sapin")) poser(panneau);
    };
    new MutationObserver(voir).observe(panneau, { childList: true });
    voir();
    return true;
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden && zone && zone.isConnected && vue && vue.q && !envoi) appel({}).then(r => { if (r && r.j && r.j.blind && zone && !envoi) { const k = vue.q && vue.q.k; recoit(r.j.blind); if (!vue.q || vue.q.k !== k) peindre(); } }, () => {}); });
  if (!regarder()) document.addEventListener("DOMContentLoaded", regarder, { once: true });
})();
