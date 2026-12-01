/* Palmarès regroupé : les brigades puis les joueurs, en tête de la page Palmarès (#vote), avant les jeux (vote.js).
   Chargé à la demande par vote.js, qui lui donne la zone, le code employé par la page et le dessin de la médaille :
   PharmacoPalmares.monter(el, { code, medaille }) rend { charger() }.
   Tout vient de /api/enigme, avec le code d'équipe : classement individuel (pts, pq questions, pj jeux d'adresse, pe enquête)
   et brigades (moy, mq, mj, enq, tot), déjà calculés par le serveur sur les seules portes closes. Rien n'est écrit, rien
   n'est demandé sans code. Groupe restreint : pas de brigade, le classement de ses joueurs seulement.
   Statistiques par épreuve : quatre tuiles par section (général, questions, jeux d'adresse, enquête) nomment le premier
   de chaque épreuve ; un toucher reclasse la liste sur cette épreuve. Avatars et emblèmes : participants.js. */
(() => {
  const API = "/api/enigme";
  const h = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'").toLowerCase();
  const un = n => Math.round(n * 10) / 10, dec = n => String(un(n)).replace(".", ",");
  const pts = n => dec(n) + " pts", pl = (n, s, p) => n + " " + (n > 1 ? p : s), ord = n => n + (n === 1 ? "er" : "e");
  const classer = (A, val) => { const S = A.map(x => ({ x, v: val(x) })).sort((a, b) => b.v - a.v); let r = 0; S.forEach((o, i) => { if (!i || o.v !== S[i - 1].v) r = i + 1; o.r = r; }); return S; };
  const EPREUVES = [["gen", "Général"], ["q", "Questions"], ["j", "Jeux d'adresse"], ["e", "Enquête"]];
  const LEGENDE = '<p class="pl-leg" aria-hidden="true"><span style="--c:var(--li)">questions</span><span style="--c:var(--or)">jeux d\'adresse</span><span style="--c:var(--pressed)">enquête</span></p>';

  const chargerW = () => new Promise((ok, ko) => {
    if (window.PharmacoParticipants) return ok();
    const sc = document.createElement("script");
    sc.src = "participants.js"; sc.onload = () => (window.PharmacoParticipants ? ok() : ko()); sc.onerror = ko;
    document.head.appendChild(sc);
  });

  const CSS = `
.pl [hidden]{display:none!important}
.pl-nav{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0 0}
.pl-nav a{display:flex;align-items:center;gap:8px;padding:6px 16px 6px 8px;border:2.5px solid var(--line);border-radius:999px;background:var(--surface);color:var(--on-surface);font:800 1rem var(--display);text-decoration:none;box-shadow:3px 3px 0 var(--shadow)}
.pl-nav .vt-med{width:30px;height:auto}
.pl-duo{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 28px;align-items:start;margin-top:18px}
.pl-duo.solo{grid-template-columns:minmax(0,640px)}
.pl-h{display:flex;align-items:center;gap:12px}.pl-h>.vt-med{width:46px;height:auto;flex:0 0 auto}
.pl-h3{margin:30px 0 -6px;scroll-margin-top:12px}.pl-h3 h3{margin:0;font:800 1.5rem/1.1 var(--display);color:#fff;text-shadow:3px 3px 0 var(--shadow)}
.pl-sec{scroll-margin-top:12px}
.pl-d{margin:12px 0 0}
.pl-mb summary{display:inline-flex;align-items:center;gap:6px;min-height:24px;margin-top:4px;cursor:pointer;font:600 .68rem var(--mono);color:var(--muted);text-decoration:underline;text-underline-offset:3px}
.pl-mb summary::-webkit-details-marker{display:none}
.pl-mb ul{list-style:none;display:grid;gap:4px;margin:6px 0 2px;padding:0}
.pl-mb li{display:flex;align-items:center;gap:8px;padding:3px 8px;border-radius:10px;background:var(--foil-a);min-width:0}.pl-mb li.me{background:var(--mu)}
.pl-mb li i{flex:0 0 2.6em;font:800 .8rem var(--display);font-style:normal;font-variant-numeric:tabular-nums}.pl-mb li b{flex:1 1 auto;min-width:0;font-weight:800;font-size:.86rem;overflow-wrap:anywhere}
.pl-mb li span{flex:0 0 auto;font:600 .74rem var(--mono);white-space:nowrap}.pl .pl-mb .pl-av{width:28px;height:28px}
.pl-dep{list-style:none;display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:10px 8px;margin:14px 0 0;padding:0}
.pl-dep li{display:grid;justify-items:center;gap:4px;padding:8px 4px;border:2.5px solid var(--line);border-radius:14px;background:#fff;text-align:center;min-width:0}
.pl-dep li.me{background:var(--mu)}.pl-dep b{max-width:100%;font-weight:800;font-size:.82rem;line-height:1.15;overflow-wrap:anywhere}
.pl .pl-av{display:block;width:44px;height:44px;flex:0 0 auto}.pl-av0{border-radius:50%;border:2.5px dashed var(--line);background:var(--foil-a)}
.pl .pl-emb{display:block;width:40px;height:40px;flex:0 0 auto;object-fit:contain}
.pl .pl-pod .gd{position:relative;z-index:2;width:84px;height:84px;filter:drop-shadow(0 9px 5px rgba(38,7,109,.5))}.pl .pl-pod .s1 .gd{width:104px;height:104px}
.pl-pod li:last-child .gd{top:11px}
.pl-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-top:6px}
.pl-tuile{display:grid;justify-items:center;align-content:start;gap:2px;min-width:0;padding:8px 4px;border:2.5px solid var(--line);border-radius:14px;background:#fff;color:var(--on-surface);font:inherit;cursor:pointer;box-shadow:0 6px 10px -6px rgba(38,7,109,.35)}
.pl-tuile[aria-pressed="true"]{background:var(--mu);box-shadow:3px 3px 0 var(--shadow)}
.pl-tuile small{font:600 .64rem var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--muted)}
.pl-tuile b{max-width:100%;font-weight:800;font-size:.84rem;line-height:1.1;overflow-wrap:anywhere;text-align:center}.pl-tuile i{font:600 .72rem var(--mono);font-style:normal}
.pl .pl-tuile .pl-av,.pl .pl-tuile .pl-emb{width:40px;height:40px}
.pl-leg{display:flex;gap:12px;flex-wrap:wrap;margin:12px 0 0;font:600 .68rem var(--mono);text-transform:uppercase;color:var(--muted)}
.pl-leg span::before{content:"";display:inline-block;width:10px;height:10px;margin-right:5px;border-radius:50%;background:var(--c);border:1.5px solid var(--line)}
.pl-list{display:grid;gap:8px;margin:8px 0 0;padding:0;list-style:none}
.pl-ln{display:flex;align-items:center;gap:10px;padding:7px 10px;background:#fff;border:2.5px solid var(--line);border-radius:14px;box-shadow:0 6px 10px -6px rgba(38,7,109,.35)}
.pl-ln.me{background:var(--mu)}.pl-ln>div{flex:1 1 auto;min-width:0}.pl-ln>.vt-med{width:34px;height:auto}
.pl-ln p{display:flex;align-items:baseline;gap:8px;margin:0;line-height:1.15}.pl-ln p b{min-width:0;font-weight:800;overflow-wrap:anywhere}.pl-ln p span{margin-left:auto;font:600 .8rem var(--mono);white-space:nowrap}
.pl-ln em{flex:0 0 auto;font:600 .64rem var(--mono);font-style:normal;text-transform:uppercase;padding:1px 6px;border-radius:6px;background:var(--pressed);color:var(--pressed-on)}
.pl-ln small{font:600 .68rem var(--mono);color:var(--muted)}.pl .pl-emb.pt{width:28px;height:28px}
.pl-rk{display:grid;place-items:center;flex:0 0 auto;width:34px;height:34px;border-radius:50%;border:2.5px solid var(--line);background:var(--foil-a);font:800 .95rem/1 var(--display);font-variant-numeric:tabular-nums}
.pl-bar{display:flex;height:9px;margin-top:5px;border-radius:999px;background:var(--foil-a);overflow:hidden;box-shadow:inset 0 2px 2px rgba(38,7,109,.25)}
.pl-bar u{display:block;height:100%}.pl-bar .q{background:var(--li)}.pl-bar .j{background:var(--or)}.pl-bar .e{background:var(--pressed)}
.pl-gap{text-align:center;font-weight:800;color:var(--muted)}
.pl-moi{display:flex;align-items:center;gap:12px;margin:12px 0;padding:10px 12px;border:2.5px solid var(--line);border-radius:14px;background:var(--mu);box-shadow:3px 3px 0 var(--shadow)}
.pl-moi b{display:block;font-weight:800}.pl-moi small{font-size:.84rem}
.pl-evo{display:flex;align-items:center;gap:8px;margin:5px 0 0;font-size:.84rem;font-weight:800}
.pl-ln p .vt-evo{margin-left:2px}.pl-mb li .vt-evo{flex:0 0 auto}
.pl-pod .vt-step li .vt-evo{order:-1}
.pl-more{margin:10px 0 0;text-align:center}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
@media(max-width:860px){.pl-duo{grid-template-columns:minmax(0,1fr)}}
@media(max-width:400px){.pl-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.pl .pl-pod .gd{width:62px;height:62px}.pl .pl-pod .s1 .gd{width:78px;height:78px}}`;

  function monter(zone, o) {
    const st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);
    zone.classList.add("pl");
    const med = o.medaille, evo = o.evolution || (() => "");
    let D = null, W = null, vue = { b: "gen", j: "gen" }, tout = false, tour = 0; const ouvertes = new Set();

    const barre = (P, max) => (max > 0 ? '<span class="pl-bar" aria-hidden="true">' + P.map(p => '<u class="' + p[0] + '" style="width:' + Math.max(0, p[1]) / max * 100 + '%"></u>').join("") + "</span>" : "");
    const insigne = (r, etabli) => (!etabli ? "" : r <= 3 ? med(r) : '<span class="pl-rk"><span class="sr">Rang </span>' + r + "</span>");
    const av = (x, c) => (x.a ? W.avatar(x.a, { brigade: x.b, cls: c || "pl-av" }) : '<span class="' + (c || "pl-av") + ' pl-av0" aria-hidden="true"></span>');
    const emb = (b, c) => (W.BRIGADES[b] ? W.embleme(b, c || "pl-emb") : "");
    const nomB = t => W.BRIGADES[t.b].nom;
    // Podium : les trois premiers rangs une fois des points distribués, les ex aequo sur la même marche.
    const podium = (S, sujet, nom, titre, ev) => {
      const tete = S.filter(s => s.r <= 3 && s.v > 0);
      if (!tete.length || tete.length > 6) return "";
      return '<ol class="vt-pod pl-pod" aria-label="' + titre + '">' + [1, 2, 3].map(n => {
        const T = tete.filter(s => s.r === n);
        return !T.length ? "" : '<li class="vt-step s' + n + '"><ul>' + T.map(s => "<li><b>" + h(nom(s.x)) + "</b>" + sujet(s.x) + (ev ? ev(s.x) : "") + "</li>").join("")
          + '</ul><div class="vt-socle">' + med(n) + "<span>" + pts(T[0].v) + (T.length > 1 ? '<span class="sr"> chacun, ex aequo</span>' : "") + "</span></div></li>";
      }).join("") + "</ol>";
    };
    const tuiles = (k, V, sujet, nom) => '<div class="pl-stats" role="group" aria-label="Statistiques par épreuve">' + EPREUVES.map(([e, t]) => {
      const S = classer(V.liste, V[e]), p = S.length && S[0].v > 0 ? S[0] : null, pairs = p ? S.filter(s => s.r === 1).length : 0;
      return '<button type="button" class="pl-tuile" data-sec="' + k + '" data-e="' + e + '" aria-pressed="' + (vue[k] === e) + '"><small>' + t + "</small>"
        + (p ? (pairs > 1 ? "<b>" + pairs + " à égalité</b>" : sujet(p.x) + "<b>" + h(nom(p.x)) + "</b>") + "<i>" + pts(p.v) + "</i>" : "<b>·</b><i>à venir</i>") + "</button>";
    }).join("") + "</div>";

    function rendre() {
      if (!D || !W) { zone.innerHTML = ""; return; }
      const L = D.classement || [], clos = (D.portes || []).filter(p => p.etat === "close").length;
      const moi = D.prenom ? norm(D.prenom) : "", me = moi ? L.find(x => norm(x.p) === moi) : null;
      const T = D.groupe ? [] : (D.brigades || []).filter(t => t.n > 0 && W.BRIGADES[t.b]), mienne = D.profil ? D.profil.b : undefined;
      const attente = !L.length ? "Personne n'a encore scellé de réponse. La première place est à prendre." : !clos ? "Les premiers points tomberont à la clôture de la porte 1." : "";
      const comptees = clos ? pl(clos, "porte comptée", "portes comptées") : "classement à venir";
      // Avant la première clôture : les joueurs sur la ligne de départ, par ordre alphabétique, sans rang ni point.
      const depart = () => '<ul class="pl-dep" aria-label="Sur la ligne de départ">' + L.slice().sort((a, b) => a.p.localeCompare(b.p, "fr")).map(x => '<li' + (x === me ? ' class="me"' : "") + ">" + av(x) + '<b title="' + h(x.p) + '">' + h(x.p) + "</b></li>").join("") + "</ul>";

      // Brigades : le total du serveur (moyenne des portes par membre actif, plus l'enquête) et ses parts par épreuve.
      const actifs = b => L.filter(x => x.b === b && x.cl > 0).length;
      const moy = (t, k, cle) => (t[cle] !== undefined ? t[cle] : actifs(t.b) ? un(L.filter(x => x.b === t.b).reduce((s, x) => s + (x[k] || 0), 0) / actifs(t.b)) : 0);
      const VB = { liste: T, gen: t => (t.tot !== undefined ? t.tot : t.moy) || 0, q: t => moy(t, "pq", "mq"), j: t => moy(t, "pj", "mj"), e: t => t.enq || 0 };
      const VJ = { liste: L, gen: x => x.pts || 0, q: x => x.pq || 0, j: x => x.pj || 0, e: x => x.pe || 0 };
      // Évolution depuis la veille (demande du pharmacien, 1er décembre) : le serveur rend `av`, le rang d'avant la dernière
      // clôture, le jour où une porte close. Sans `av` nulle part, pas de pastille ; sans `av` pour un seul, il est nouveau.
      // Seulement sur le classement général (pas quand une tuile reclasse la liste par épreuve).
      const suiviJ = clos > 0 && L.some(x => x.av !== undefined), suiviB = clos > 0 && T.some(t => t.av !== undefined);
      const evoJ = x => (!suiviJ ? "" : x.av === undefined ? evo(0, true) : evo(x.av - x.rang));
      const evoB = t => (!suiviB ? "" : t.av === undefined ? evo(0, true) : evo(t.av - t.rang));
      const liste = (k, V, ligne, plier, estMoi) => {
        const e = vue[k], S = classer(V.liste, V[e]), max = S.length ? S[0].v : 0, iMoi = S.findIndex(s => estMoi(s.x)), long = plier && S.length > 8;
        let trou = false;
        return '<ol class="pl-list">' + S.map((s, i) => {
          const cache = long && !tout && i >= 5 && Math.abs(i - iMoi) > 1, saut = cache && !trou;
          trou = cache;
          return (saut ? '<li class="pl-gap" aria-hidden="true">…</li>' : "") + (cache ? "" : '<li class="pl-ln' + (estMoi(s.x) ? " me" : "") + '">' + insigne(s.r, max > 0)
            + ligne(s.x, max > 0 ? pts(s.v) : "", barre(e === "gen" ? [["q", V.q(s.x)], ["j", V.j(s.x)], ["e", V.e(s.x)]] : [[e, s.v]], max)) + "</li>");
        }).join("") + "</ol>" + (long ? '<p class="pl-more"><button class="linkbtn" type="button" data-tout aria-expanded="' + tout + '">' + (tout ? "Replier le classement" : "Afficher les " + S.length + " joueurs") + "</button></p>" : "");
      };

      // Sous chaque brigade, ses membres avec leur rang au classement individuel (demande du pharmacien, 30 novembre) ; avant la première clôture, sans rang ni point.
      const membres = t => {
        const M = L.filter(x => x.b === t.b).sort((a, b) => (clos ? (a.rang || 999) - (b.rang || 999) : 0) || a.p.localeCompare(b.p, "fr"));
        if (!M.length) return "<small>" + pl(t.n, "membre", "membres") + "</small>";
        return '<details class="pl-mb" data-b="' + t.b + '"' + (ouvertes.has(t.b) ? " open" : "") + "><summary>" + pl(t.n, "membre", "membres") + "</summary><ul>" + M.map(x => '<li' + (x === me ? ' class="me"' : "") + ">"
          + (clos ? '<i><span class="sr">Rang </span>' + ord(x.rang) + "</i>" : "") + av(x) + '<b title="' + h(x.p) + '">' + h(x.p) + "</b>" + evoJ(x) + (clos ? "<span>" + pts(x.pts || 0) + "</span>" : "") + "</li>").join("") + "</ul></details>";
      };
      const brigs = !T.length ? "" : '<section class="vt-panel pl-sec" id="plB" aria-labelledby="plBT"><div class="pl-h">' + med(1) + '<div><h3 id="plBT">Les brigades</h3><p class="vt-sum">' + pl(T.length, "brigade", "brigades") + " · " + comptees + "</p></div></div>"
        + (attente ? '<p class="pl-d">' + attente + "</p>" : '<p class="vt-hint">Moyenne des portes par membre actif, plus les points de l\'enquête.</p>')
        + podium(classer(T, VB.gen), t => emb(t.b, "pl-emb gd"), nomB, "Podium des brigades", evoB)
        + (clos ? tuiles("b", VB, t => emb(t.b), nomB) + LEGENDE : "")
        + liste("b", VB, (t, v, bar) => emb(t.b) + "<div><p><b>" + h(nomB(t)) + "</b>" + (vue.b === "gen" ? evoB(t) : "") + (t.b === mienne ? "<em>la vôtre</em>" : "") + "<span>" + v + "</span></p>" + bar + membres(t) + "</div>", false, t => t.b === mienne)
        + "</section>";

      let fiche = "";
      if (me && clos) {
        const dessus = L.filter(x => x.pts > me.pts).pop(), pairs = L.filter(x => x.rang === me.rang).length - 1;
        fiche = '<div class="pl-moi">' + av(me) + "<div><b>" + h(me.p) + ", " + ord(me.rang) + " sur " + L.length + " · " + pl(me.pts, "point", "points") + "</b><small>"
          + (dessus ? "À " + pl(dessus.pts - me.pts, "point", "points") + " du " + ord(dessus.rang) + " rang." : !me.pts ? "Tout reste à jouer." : pairs ? "En tête, à égalité avec " + pl(pairs, "joueur", "joueurs") + "." : "En tête du classement.") + "</small>"
          + (suiviJ ? '<p class="pl-evo">' + evoJ(me) + "<span>" + (me.av === undefined ? "Nouveau au classement" : me.av > me.rang ? "Vous montez de " + pl(me.av - me.rang, "place", "places") + " depuis hier" : me.av < me.rang ? "Vous reculez de " + pl(me.rang - me.av, "place", "places") + " depuis hier" : "Même place qu'hier") + "</span></p>" : "") + "</div></div>";
      }
      const joueurs = '<section class="vt-panel pl-sec" id="plJ" aria-labelledby="plJT"><div class="pl-h">' + med(1) + '<div><h3 id="plJT">Les joueurs</h3><p class="vt-sum">' + pl(L.length, "joueur", "joueurs") + " · " + comptees + "</p></div></div>"
        + (attente ? '<p class="pl-d">' + attente + "</p>" : "")
        + podium(classer(L, VJ.gen), x => av(x, "pl-av gd"), x => x.p, "Podium des joueurs", evoJ) + fiche
        + (clos && L.length ? tuiles("j", VJ, x => av(x), x => x.p) + LEGENDE : "")
        + (clos ? liste("j", VJ, (x, v, bar) => av(x) + '<div><p><b title="' + h(x.p) + '">' + h(x.p) + "</b>" + (vue.j === "gen" ? evoJ(x) : "") + (x === me ? "<em>vous</em>" : "") + "<span>" + v + "</span></p>" + bar + "</div>" + (T.length && x.b !== undefined ? emb(x.b, "pl-emb pt") : ""), true, x => x === me) : L.length ? depart() : "")
        + "</section>";

      zone.innerHTML = '<nav class="pl-nav" aria-label="Sections du palmarès">' + (brigs ? '<a href="#plB" data-vers="plB">' + med(1) + "Brigades</a>" : "") + '<a href="#plJ" data-vers="plJ">' + med(brigs ? 2 : 1) + 'Joueurs</a><a href="#plG" data-vers="plG">' + med(brigs ? 3 : 2) + "Jeux</a></nav>"
        + '<div class="pl-duo' + (brigs ? "" : " solo") + '">' + brigs + joueurs + "</div>"
        + '<div class="pl-h pl-h3" id="plG">' + med(1) + "<div><h3>Les jeux : le vote de la Hype</h3></div></div>";
    }

    zone.addEventListener("toggle", e => { const d = e.target; if (d.matches && d.matches(".pl-mb")) ouvertes[d.open ? "add" : "delete"](+d.dataset.b); }, true);
    zone.addEventListener("click", e => {
      const t = e.target.closest(".pl-tuile"), a = e.target.closest("a[data-vers]");
      if (t) { vue[t.dataset.sec] = t.dataset.e; rendre(); const n = zone.querySelector('.pl-tuile[data-sec="' + t.dataset.sec + '"][data-e="' + t.dataset.e + '"]'); if (n) n.focus(); }
      else if (e.target.closest("[data-tout]")) { tout = !tout; rendre(); }
      else if (a) { e.preventDefault(); const c = document.getElementById(a.dataset.vers); if (c) c.scrollIntoView({ block: "start" }); } // l'adresse reste #vote
    });

    // Joueur identifié sur l'appareil : son rang et sa brigade sont surlignés. Sans lui, ou s'il est inconnu de ce groupe,
    // le classement se lit avec le seul code.
    async function charger() {
      const code = o.code(), n = ++tour;
      if (!code) { D = null; return rendre(); }
      const lire = async corps => { try { const r = await fetch(API, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }); return r.status === 200 ? await r.json() : null; } catch (e) { return null; } };
      let qui = null;
      try { qui = window.PharmacoAcces && window.PharmacoAcces.identite(); } catch (e) {}
      let j = qui && qui.pseudo ? await lire({ code, prenom: qui.pseudo }) : null;
      if (!j) j = await lire({ code });
      try { await chargerW(); } catch (e) { return; }
      if (n !== tour) return;
      if (!j || j.relecture || !Array.isArray(j.classement)) { D = null; return rendre(); }
      W = window.PharmacoParticipants;
      try { W.maj(j.brigades); } catch (e) {}
      D = j;
      rendre();
    }
    return { charger, vider() { tour++; D = null; rendre(); } };
  }

  window.PharmacoPalmares = { monter };
})();
