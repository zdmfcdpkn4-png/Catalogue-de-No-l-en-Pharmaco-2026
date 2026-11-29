/* Tableau de bord de fréquentation, chargé à la demande par stats.js. Réservé à l'administration : le code d'administration
   est demandé à chaque ouverture de la page et n'est gardé qu'en mémoire, le temps de la page ; le serveur (api/stats.js) le
   vérifie à chaque demande. Une fois le code validé, l'appareil garde seulement un témoin (pm-tdb) qui fait apparaître le bouton.
   Fenêtre posée par-dessus le site, styles préfixés .tdb-, rien d'autre n'est touché. */
(() => {
  if (window.PharmacoTableau) return;
  const API = "/api/stats", TEMOIN = "pm-tdb";
  const h = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  const date = d => { const [, m, j] = d.split("-").map(Number); return j + " " + MOIS[m - 1]; };
  const court = d => { const [, m, j] = d.split("-").map(Number); return j + "/" + m; };
  const fmt = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const quand = t => (t ? fmt.format(new Date(t)) : "jamais");
  const pc = (a, b) => (b ? Math.round(100 * a / b) : 0);
  const pl = (n, un, des) => n + " " + (n > 1 ? des : un);
  const TYPES = { jeu: "jeu", duo: "finale", quiz: "5 questions", question: "question" };
  const MODULES = { catalogue: "Catalogue", sapin: "Sapin", pharmacogames: "Pharmacogames", enquete: "Enquête", palmares: "Palmarès", podcast: "Podcast" };

  let code = "", donnees = null, tri = "joursActifs", racine = null, avant = null;

  const CSS = `
.tdb{--tdb-fond:#FFFBF2;--tdb-carte:#fff;--tdb-encre:#26076D;--tdb-doux:#5F5478;--tdb-trait:#E4DDF0;--tdb-serie:#5B3CC4;--tdb-serie2:#EC7739;
  position:fixed;inset:0;z-index:1000;background:rgba(38,7,109,.45);display:flex;justify-content:center;align-items:flex-start;overflow-y:auto;overscroll-behavior:contain;
  font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--tdb-encre)}
.tdb *{box-sizing:border-box}
.tdb-boite{background:var(--tdb-fond);width:min(1100px,100%);min-height:100%;padding:18px 16px 40px}
@media(min-width:760px){.tdb{padding:24px}.tdb-boite{min-height:0;border-radius:18px;border:3px solid var(--tdb-encre);padding:24px 28px 36px}}
.tdb-tete{display:flex;align-items:center;gap:12px;margin-bottom:6px}
.tdb-tete h2{font-size:22px;margin:0;flex:1}
.tdb-x{border:2px solid var(--tdb-encre);background:var(--tdb-carte);color:var(--tdb-encre);border-radius:999px;width:38px;height:38px;font-size:20px;line-height:1;cursor:pointer}
.tdb-sous{color:var(--tdb-doux);margin:0 0 16px;font-size:13.5px}
.tdb-btn{border:2px solid var(--tdb-encre);background:#ECD567;color:var(--tdb-encre);border-radius:999px;padding:7px 14px;font:inherit;font-weight:600;cursor:pointer}
.tdb-btn.disc{background:var(--tdb-carte)}
.tdb-x:focus-visible,.tdb-btn:focus-visible,.tdb input:focus-visible,.tdb select:focus-visible{outline:3px solid var(--tdb-serie2);outline-offset:2px}
.tdb-porte{max-width:420px;margin:30px auto;display:grid;gap:10px}
.tdb input,.tdb select{font:inherit;border:2px solid var(--tdb-encre);border-radius:10px;padding:8px 10px;background:var(--tdb-carte);color:var(--tdb-encre)}
.tdb-msg{min-height:1.4em;margin:0;font-size:14px}.tdb-msg.err{color:#A3260B}
.tdb-tuiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:0 0 18px}
.tdb-tuile{background:var(--tdb-carte);border:1px solid var(--tdb-trait);border-radius:14px;padding:12px 14px}
.tdb-tuile b{display:block;font-size:28px;line-height:1.1;font-variant-numeric:tabular-nums}
.tdb-tuile span{color:var(--tdb-doux);font-size:13px}
.tdb-sec{background:var(--tdb-carte);border:1px solid var(--tdb-trait);border-radius:14px;padding:14px 14px 12px;margin:0 0 14px;min-width:0}
.tdb-sec h3{margin:0 0 2px;font-size:16.5px}
.tdb-sec .tdb-note{color:var(--tdb-doux);font-size:13px;margin:0 0 10px}
.tdb-grille{display:grid;gap:14px}@media(min-width:900px){.tdb-grille.deux{grid-template-columns:1fr 1fr}.tdb-grille.deux>.tdb-sec{margin:0}}
.tdb-barres{display:flex;align-items:flex-end;gap:2px;height:150px;border-bottom:1px solid var(--tdb-trait);padding-top:18px;position:relative}
.tdb-barres>div{flex:1;min-width:0;height:100%;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;position:relative;cursor:default}
.tdb-barres i{display:block;width:100%;max-width:26px;background:var(--tdb-serie);border-radius:4px 4px 0 0;min-height:0}
.tdb-barres>div:hover i,.tdb-barres>div:focus i{background:var(--tdb-encre)}
.tdb-barres>div:focus{outline:none}.tdb-barres>div:focus-visible{outline:2px solid var(--tdb-serie2)}
.tdb-barres em{position:absolute;bottom:calc(var(--v) + 2px);font-style:normal;font-size:11px;color:var(--tdb-doux);font-variant-numeric:tabular-nums}
.tdb-axe{display:flex;gap:2px;font-size:10.5px;color:var(--tdb-doux);margin-top:3px}
.tdb-axe span{flex:1;min-width:0;text-align:center;white-space:nowrap;overflow:hidden}
.tdb-h{display:grid;grid-template-columns:minmax(92px,auto) 1fr auto;gap:4px 10px;align-items:center;font-size:13.5px}
.tdb-h .l{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tdb-h .p{height:14px;background:#F1ECFA;border-radius:0 4px 4px 0;overflow:hidden}
.tdb-h .p i{display:block;height:100%;background:var(--tdb-serie);border-radius:0 4px 4px 0}
.tdb-h .v{font-variant-numeric:tabular-nums;color:var(--tdb-doux);white-space:nowrap}
.tdb-table{overflow-x:auto;-webkit-overflow-scrolling:touch}
.tdb table{border-collapse:collapse;width:100%;font-size:13.5px;font-variant-numeric:tabular-nums}
.tdb th,.tdb td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--tdb-trait);white-space:nowrap}
.tdb th{font-size:12px;color:var(--tdb-doux);font-weight:600}
.tdb td.n,.tdb th.n{text-align:right}
.tdb-pied{display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-top:8px}
.tdb details summary{cursor:pointer;color:var(--tdb-doux);font-size:13px;margin-top:8px}
.tdb-bulle{position:fixed;z-index:1001;pointer-events:none;background:var(--tdb-encre);color:#fff;font-size:12.5px;padding:6px 9px;border-radius:8px;max-width:240px;box-shadow:0 2px 8px rgba(0,0,0,.25)}
.tdb-noms{columns:2 160px;margin:0;padding-left:18px;font-size:13.5px}
.tdb-off{background:#FFF4D6;border:1px dashed #C9A24B;border-radius:12px;padding:10px 12px;font-size:13.5px;margin:0}
.tdb-outils{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 8px;font-size:13.5px}
`;

  // Bulle commune aux barres : survol à la souris, focus au clavier.
  let bulle = null;
  const montrer = (el, x, y) => {
    if (!bulle) { bulle = document.createElement("div"); bulle.className = "tdb-bulle"; bulle.setAttribute("role", "status"); racine.appendChild(bulle); }
    bulle.innerHTML = el.dataset.tip; bulle.hidden = false;
    const r = bulle.getBoundingClientRect();
    bulle.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + "px";
    bulle.style.top = Math.max(8, y - r.height - 12) + "px";
  };
  const cacher = () => { if (bulle) bulle.hidden = true; };

  // Barres verticales : une série, valeurs en tête des barres choisies (maximum et dernière), bulle au survol.
  function barres(L, val, etiq, tip, lisible) {
    if (!L.length) return '<p class="tdb-note">Rien à montrer pour l\'instant.</p>';
    const max = Math.max(1, ...L.map(val)), pas = Math.ceil(L.length / 12);
    const iMax = L.findIndex(x => val(x) === max);
    return '<div class="tdb-barres">' + L.map((x, i) => {
      const v = val(x), haut = v / max * 100;
      const montre = v > 0 && (i === iMax || i === L.length - 1);
      return '<div tabindex="0" data-tip="' + h(tip(x)) + '" aria-label="' + h(lisible(x)) + '"><i style="height:' + haut + '%"></i>' + (montre ? '<em style="--v:' + haut + '%">' + v + "</em>" : "") + "</div>";
    }).join("") + '</div><div class="tdb-axe" aria-hidden="true">' + L.map((x, i) => "<span>" + (i % pas === 0 ? h(etiq(x)) : "") + "</span>").join("") + "</div>";
  }
  // Barres horizontales : une ligne par élément, valeur écrite à droite.
  const lignes = L => '<div class="tdb-h">' + L.map(x => '<span class="l" title="' + h(x.l) + '">' + h(x.l) + '</span><span class="p" aria-hidden="true"><i style="width:' + Math.max(0, Math.min(100, x.p)) + '%"></i></span><span class="v">' + h(x.v) + "</span>").join("") + "</div>";
  const sec = (titre, note, corps, cls) => '<section class="tdb-sec' + (cls ? " " + cls : "") + '"><h3>' + h(titre) + "</h3>" + (note ? '<p class="tdb-note">' + note + "</p>" : "") + corps + "</section>";

  function rendu() {
    const D = donnees, R = D.resume, ins = R.inscrits;
    const nomB = b => (b === null || b === undefined ? "?" : "Brigade " + (b + 1));
    let s = '<div class="tdb-tuiles">'
      + '<div class="tdb-tuile"><b>' + R.inscritsListe + (R.liste ? " / " + R.liste : "") + "</b><span>inscrits sur la liste" + (R.liste ? " (" + pc(R.inscritsListe, R.liste) + "\u00A0%)" : "") + (ins > R.inscritsListe ? ", plus " + pl(ins - R.inscritsListe, "fiche hors liste", "fiches hors liste") : "") + "</span></div>"
      + '<div class="tdb-tuile"><b>' + R.actifsAuj + "</b><span>joueurs actifs aujourd'hui</span></div>"
      + '<div class="tdb-tuile"><b>' + R.actifs7 + "</b><span>actifs sur 7 jours</span></div>"
      + '<div class="tdb-tuile"><b>' + R.gouttes + "</b><span>gouttes du sapin déclarées</span></div>"
      + '<div class="tdb-tuile"><b>' + R.votes + "</b><span>votes au palmarès</span></div></div>";

    // Journal des connexions.
    const JJ = D.journal && D.journal.jours;
    if (D.journal && D.journal.allume && JJ && JJ.length) {
      const tot = JJ.reduce((a, x) => a + x.connexions, 0), M = {}, A = { t: 0, o: 0 }, HS = new Array(24).fill(0);
      JJ.forEach(x => { for (const k in x.modules) M[k] = (M[k] || 0) + x.modules[k]; A.t += x.appareils.t; A.o += x.appareils.o; x.heures.forEach((v, i) => { HS[i] += v; }); });
      const mm = Math.max(1, ...Object.values(M));
      s += '<div class="tdb-grille deux">'
        + sec("Connexions par jour", pl(tot, "connexion", "connexions") + " depuis l'allumage du journal. Le détail d'une journée arrive avec la première visite du lendemain.",
          barres(JJ, x => x.connexions, x => court(x.d), x => "<b>" + date(x.d) + "</b><br>" + pl(x.connexions, "connexion", "connexions") + "<br>" + pl(x.joueurs, "joueur identifié", "joueurs identifiés") + (x.anonymes ? "<br>" + x.anonymes + " sans joueur identifié" : ""), x => date(x.d) + " : " + x.connexions + " connexions, " + x.joueurs + " joueurs"))
        + sec("Modules les plus utilisés", "Joueurs-jours ayant ouvert chaque module.",
          lignes(Object.keys(MODULES).map(k => ({ k, n: M[k] || 0 })).sort((a, b) => b.n - a.n).map(x => ({ l: MODULES[x.k], p: x.n / mm * 100, v: x.n })))
          + '<p class="tdb-note" style="margin-top:10px">Appareils : ' + pc(A.t, A.t + A.o) + "\u00A0% téléphone, " + pc(A.o, A.t + A.o) + "\u00A0% ordinateur (" + (A.t + A.o) + " joueurs-jours).</p>")
        + "</div>"
        + sec("Heures de connexion", "Sans nom, heure de Paris.", barres(HS.map((v, i) => ({ i, v })), x => x.v, x => x.i + "h", x => "<b>" + x.i + " h</b><br>" + pl(x.v, "connexion", "connexions"), x => x.i + " heures : " + x.v));
    } else {
      s += sec("Connexions et modules", "", '<p class="tdb-off">' + (D.journal && D.journal.allume
        ? "Journal allumé, aucune journée reçue pour l'instant : le détail d'une journée arrive avec la première visite du lendemain."
        : "Journal des connexions éteint : l'offre gratuite de Vercel Blob limite les écritures. Pour l'allumer (offre payante conseillée), ajouter la variable STATS_JOURNAL=1 au projet Vercel. Il ne compte qu'à partir de son allumage.") + "</p>");
    }

    // Activité du concours, calculée sur ce que le serveur garde déjà.
    const J = D.jours.filter(x => x.joueurs || x.inscriptions || x.votes);
    s += '<div class="tdb-grille deux">'
      + sec("Joueurs actifs par jour", "Joueurs ayant fait au moins une action datée dans le concours (lancement, réponse, tentative, enquête).",
        barres(J, x => x.joueurs, x => court(x.d), x => "<b>" + date(x.d) + "</b><br>" + pl(x.joueurs, "joueur actif", "joueurs actifs") + "<br>" + pl(x.actions, "action", "actions") + (x.inscriptions ? "<br>" + pl(x.inscriptions, "inscription", "inscriptions") : "") + (x.votes ? "<br>" + pl(x.votes, "vote", "votes") : ""), x => date(x.d) + " : " + x.joueurs + " joueurs actifs")
        + "<details><summary>Voir en tableau</summary><div class=\"tdb-table\"><table><thead><tr><th>Jour</th><th class=\"n\">Joueurs actifs</th><th class=\"n\">Actions</th><th class=\"n\">Inscriptions</th><th class=\"n\">Votes</th></tr></thead><tbody>"
        + J.slice().reverse().map(x => "<tr><td>" + date(x.d) + '</td><td class="n">' + x.joueurs + '</td><td class="n">' + x.actions + '</td><td class="n">' + x.inscriptions + '</td><td class="n">' + x.votes + "</td></tr>").join("") + "</tbody></table></div></details>")
      + sec("Heures d'activité du concours", "Toutes les actions datées, sans nom, heure de Paris.", barres(D.heures.map((v, i) => ({ i, v })), x => x.v, x => x.i + "h", x => "<b>" + x.i + " h</b><br>" + pl(x.v, "action", "actions"), x => x.i + " heures : " + x.v + " actions"))
      + "</div>";

    // Portes et gouttes.
    const P = D.portes.filter(p => p.lances || p.libres || p.n <= Math.max(0, ...D.portes.filter(x => x.lances).map(x => x.n)));
    s += '<div class="tdb-grille deux">'
      + sec("Participation par porte", "Joueurs ayant lancé la porte, sur " + pl(ins, "inscrit", "inscrits") + ", et essais libres joués.",
        P.length ? lignes(P.map(p => ({ l: "Porte " + p.n + (p.type ? " · " + TYPES[p.type] : ""), p: pc(p.lances, ins), v: p.lances + " · " + pc(p.lances, ins) + "\u00A0%" + (p.libres ? " · " + pl(p.libres, "libre", "libres") : "") }))) : '<p class="tdb-note">Aucune porte lancée pour l\'instant.</p>')
      + sec("Gouttes du sapin", "Joueurs ayant déclaré la goutte de chaque jour au serveur.",
        D.gouttes.some(x => x) ? barres(D.gouttes.map((v, i) => ({ n: i + 1, v })).filter(x => x.n <= Math.max(...D.gouttes.map((v, i) => (v ? i + 1 : 0)))), x => x.v, x => x.n, x => "<b>Goutte du " + x.n + "</b><br>" + pl(x.v, "joueur", "joueurs"), x => "Goutte " + x.n + " : " + x.v + " joueurs") : '<p class="tdb-note">Aucune goutte déclarée pour l\'instant.</p>')
      + "</div>";

    // Brigades.
    s += sec("Brigades", "Actifs : au moins une action dans les 7 derniers jours.", '<div class="tdb-table"><table><thead><tr><th>Brigade</th><th class="n">Membres</th><th class="n">Actifs 7 j</th><th class="n">Portes jouées par membre</th></tr></thead><tbody>'
      + D.brigades.map(b => "<tr><td>" + nomB(b.b) + '</td><td class="n">' + b.membres + '</td><td class="n">' + b.actifs + '</td><td class="n">' + (b.membres ? (b.portes / b.membres).toFixed(1).replace(".", ",") : "0") + "</td></tr>").join("") + "</tbody></table></div>");

    // Joueurs (nominatif).
    const avecC = D.joueurs.some(j => j.connexions);
    const cles = { joursActifs: "jours actifs", portes: "portes jouées", derniere: "dernière activité", connexions: "connexions", nom: "nom" };
    if (!avecC && tri === "connexions") tri = "joursActifs";
    const val = (j, k) => (k === "connexions" ? (j.connexions ? j.connexions.connexions : 0) : k === "nom" ? j.nom : j[k] || 0);
    const L = D.joueurs.slice().sort((a, b) => (tri === "nom" ? a.nom.localeCompare(b.nom, "fr") : val(b, tri) - val(a, tri) || a.nom.localeCompare(b.nom, "fr")));
    s += sec("Joueurs", "Classement par " + cles[tri] + ". Données nominatives : à ne pas diffuser.",
      '<div class="tdb-outils"><label for="tdbTri">Trier par</label><select id="tdbTri">' + Object.keys(cles).filter(k => avecC || k !== "connexions").map(k => '<option value="' + k + '"' + (k === tri ? " selected" : "") + ">" + cles[k] + "</option>").join("") + "</select></div>"
      + '<div class="tdb-table"><table><thead><tr><th>#</th><th>Nom</th><th>Pseudo</th><th>Brigade</th><th>Inscrit le</th>' + (avecC ? '<th class="n">Connexions</th><th class="n">Jours connectés</th>' : "") + '<th class="n">Jours actifs</th><th class="n">Portes</th><th class="n">Gouttes</th><th class="n">Essais libres</th><th class="n">Enquête</th><th>Dernière activité</th></tr></thead><tbody>'
      + L.map((j, i) => "<tr><td>" + (i + 1) + "</td><td>" + h(j.nom) + (j.liste ? "" : ' <small title="Fiche hors liste">(hors liste)</small>') + "</td><td>" + h(j.pseudo) + "</td><td>" + nomB(j.b) + "</td><td>" + (j.inscrit ? quand(j.inscrit) : "") + "</td>"
        + (avecC ? '<td class="n">' + (j.connexions ? j.connexions.connexions : 0) + '</td><td class="n">' + (j.connexions ? j.connexions.jours : 0) + "</td>" : "")
        + '<td class="n">' + j.joursActifs + '</td><td class="n">' + j.portes + '</td><td class="n">' + j.gouttes + '</td><td class="n">' + j.libres + '</td><td class="n">' + j.enquete + "</td><td>" + quand(j.derniere) + "</td></tr>").join("")
      + "</tbody></table></div>");

    if (D.nonInscrits.length) s += sec("Pas encore inscrits", pl(D.nonInscrits.length, "nom de la liste", "noms de la liste") + " sans fiche.", '<ul class="tdb-noms">' + D.nonInscrits.map(n => "<li>" + h(n) + "</li>").join("") + "</ul>");

    corps().innerHTML = s;
    const sel = racine.querySelector("#tdbTri");
    if (sel) sel.addEventListener("change", () => { tri = sel.value; const y = racine.scrollTop; rendu(); racine.scrollTop = y; });
    racine.querySelector(".tdb-sous").textContent = "Données du " + date(D.auj) + ", calculées à l'ouverture. Réservé à l'administration.";
  }

  const corps = () => racine.querySelector(".tdb-corps");
  function porte(msg, err) {
    corps().innerHTML = '<form class="tdb-porte" autocomplete="off"><label for="tdbCode"><b>Code d\'administration</b></label>'
      + '<input id="tdbCode" type="password" autocomplete="off" required maxlength="64" spellcheck="false">'
      + '<button class="tdb-btn" type="submit">Ouvrir le tableau</button><p class="tdb-msg' + (err ? " err" : "") + '" role="status">' + h(msg || "") + "</p></form>";
    const f = corps().querySelector("form"), i = f.querySelector("input");
    f.addEventListener("submit", e => { e.preventDefault(); charger(i.value); });
    setTimeout(() => i.focus(), 30);
  }
  async function charger(c) {
    const m = racine.querySelector(".tdb-msg");
    if (m) { m.textContent = "Ouverture…"; m.className = "tdb-msg"; }
    let r;
    try { r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ admin: c, action: "stats" }) }); } catch (e) { r = null; }
    if (r && r.status === 401) { code = ""; return porte("Code inconnu.", true); }
    if (!r || !r.ok) return porte(r && r.status === 503 ? "Le serveur du tableau n'est pas configuré." : "Le serveur ne répond pas. Réessayez dans un instant.", true);
    let j;
    try { j = await r.json(); } catch (e) { return porte("Réponse illisible du serveur.", true); }
    code = c; donnees = j;
    try { localStorage.setItem(TEMOIN, "1"); } catch (e) {}
    window.dispatchEvent(new Event("pm-tdb"));
    rendu();
  }

  function fermer() {
    if (!racine) return;
    racine.remove(); racine = null; bulle = null;
    document.documentElement.style.overflow = avant || "";
    document.removeEventListener("keydown", clavier);
    if (location.hash === "#tableau-de-bord") { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} }
  }
  const clavier = e => { if (e.key === "Escape") fermer(); };

  function ouvrir() {
    if (racine) return;
    if (!document.getElementById("tdbStyle")) { const st = document.createElement("style"); st.id = "tdbStyle"; st.textContent = CSS; document.head.appendChild(st); }
    racine = document.createElement("div");
    racine.className = "tdb"; racine.setAttribute("role", "dialog"); racine.setAttribute("aria-modal", "true"); racine.setAttribute("aria-label", "Tableau de bord de fréquentation");
    racine.innerHTML = '<div class="tdb-boite"><div class="tdb-tete"><h2>Tableau de bord</h2><button class="tdb-x" type="button" aria-label="Fermer">×</button></div>'
      + '<p class="tdb-sous">Fréquentation du site. Réservé à l\'administration.</p><div class="tdb-corps"></div>'
      + '<div class="tdb-pied"><button class="tdb-btn disc" type="button" data-a="oublier">Retirer le bouton de cet appareil</button><button class="tdb-btn" type="button" data-a="maj">Actualiser</button></div></div>';
    racine.addEventListener("click", e => {
      if (e.target === racine || e.target.closest(".tdb-x")) return fermer();
      const a = e.target.closest("[data-a]");
      if (!a) return;
      if (a.dataset.a === "maj") { if (code) charger(code); else porte(); }
      if (a.dataset.a === "oublier") { try { localStorage.removeItem(TEMOIN); } catch (x) {} window.dispatchEvent(new Event("pm-tdb")); fermer(); }
    });
    const pointe = e => { const b = e.target.closest && e.target.closest("[data-tip]"); if (b) montrer(b, e.clientX, e.clientY); else cacher(); };
    racine.addEventListener("pointermove", pointe);
    racine.addEventListener("pointerdown", pointe);
    racine.addEventListener("focusin", e => { const b = e.target.closest && e.target.closest("[data-tip]"); if (b) { const r = b.getBoundingClientRect(); montrer(b, r.left + r.width / 2, r.top); } else cacher(); });
    racine.addEventListener("scroll", cacher, { passive: true });
    document.body.appendChild(racine);
    avant = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden";
    document.addEventListener("keydown", clavier);
    racine.querySelector(".tdb-x").focus();
    if (code) charger(code); else porte();
  }

  window.PharmacoTableau = { ouvrir, fermer };
})();
