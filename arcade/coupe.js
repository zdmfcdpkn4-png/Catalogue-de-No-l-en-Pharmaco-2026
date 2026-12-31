/* Coupes et championnat de la salle d'arcade (demande du pharmacien, 24 décembre) : des épreuves reliées, un classement qui se tient.
   - Une coupe : des bornes d'une même famille, au même niveau, d'affilée. Champ e : ses trois bornes propres, chacune dans une seule coupe (treize coupes,
     trente-neuf bornes). Champ plus : les invitées, bornes d'une famille voisine ou sports réservés aux circuits supérieurs, une de plus en Pro, deux en Élite (demande du pharmacien, 24 décembre).
   - Trois circuits : Espoirs (niveau 1, 3 épreuves), Pro (niveau 3, 4 épreuves), Élite (niveau 6, 5 épreuves). Le podium d'une coupe ouvre son circuit suivant.
   - Toutes les épreuves sont notées sur la même échelle (score du niveau, 0 à 3 000 x le coefficient, contrat outils/arcade/CONTRAT.md), face aux
     sept mêmes rivaux d'un bout à l'autre. Leurs scores sont tirés une fois pour toutes : rejouer, c'est affronter les mêmes marques.
   - À chaque épreuve, 25, 18, 15, 12, 10, 8, 6 et 4 points selon la place ; la coupe les additionne, puis le total des scores départage.
   - Le championnat d'un circuit additionne les coupes déjà courues, avec le meilleur passage du joueur dans chacune.
   Le module ne connaît ni la salle ni le serveur : l'hôte H les lui prête (salle.js, ou la page d'essai). */
window.PharmacoCoupes = (() => {
  const COUPES = [
    { id: "neiges", nom: "Coupe des neiges", e: ["ski", "bobsleigh", "sautski"], plus: ["hockey", "patinage"] },
    { id: "eaux", nom: "Coupe des eaux", e: ["natation", "kayak", "surf"], plus: ["aviron", "voile"] },
    { id: "stade", nom: "Coupe du stade", e: ["haies", "halterophilie", "athletisme"], plus: ["velo", "gym"] },
    { id: "acrobates", nom: "Coupe des acrobates", e: ["twirling", "plongeon", "gym"], plus: ["escalade", "seringue"] },
    { id: "endurance", nom: "Coupe de l'endurance", e: ["velo", "escalade", "biathlon"], plus: ["natation", "athletisme"] },
    { id: "buteurs", nom: "Coupe des buteurs", e: ["basket", "handball", "penalty"], plus: ["volley", "rugby"] },
    { id: "filet", nom: "Coupe du filet", e: ["volley", "badminton", "tennis"], plus: ["handball", "basket"] },
    { id: "duels", nom: "Coupe des duels", e: ["tir", "boxe", "duel"], plus: ["escrime", "judo"] },
    { id: "precision", nom: "Coupe de la précision", e: ["arc", "minigolf", "curling"], plus: ["penalty", "bowling"] },
    { id: "paillasse", nom: "Coupe de la paillasse", e: ["labyrinthe", "pastilles", "gelule"], plus: ["blisters", "minigolf"] },
    { id: "reserve", nom: "Coupe de la réserve", e: ["etageres", "tour", "chariots"], plus: ["caisses", "labyrinthe"] },
    { id: "bornes", nom: "Coupe des bornes", e: ["blisters", "bowling", "flipper"], plus: ["pastilles", "serpent"] },
    { id: "meninges", nom: "Coupe des méninges", e: ["caisses", "serpent", "pharmadoku"], plus: ["tour", "etageres"] },
  ];
  const CIRCUITS = [{ nom: "Espoirs", n: 0, base: 930, pas: 125 }, { nom: "Pro", n: 2, base: 1080, pas: 135 }, { nom: "Élite", n: 5, base: 1160, pas: 160 }];
  const serie = (C, c) => C.e.concat(C.plus.slice(0, c));
  const RIVAUX = ["Gros Bécher", "La Compresse", "Tonton Mortier", "Nora Veilleuse", "Gaspard Gélule", "Micro-Pipette", "Dame Burette"], POINTS = [25, 18, 15, 12, 10, 8, 6, 4];
  const TEINTES = ["#7FC8E8", "#E5B4D9", "#C98B52", "#B9A6F0", "#EC7739", "#8FE0B0", "#D8402B"];
  // Tirage fixe : mulberry32 semé par le nom de l'épreuve, du circuit et du rival.
  const hasard = t => { let a = 2166136261; for (const c of t) a = Math.imul(a ^ c.charCodeAt(0), 16777619); a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const cloche = t => (hasard(t + "a") + hasard(t + "b") + hasard(t + "c")) / 1.5 - 1;
  // Marque d'un rival, ramenée au coefficient 1 : sa force, sa forme du jour, et une famille où il excelle.
  const marque = (C, c, k, r) => { const K = CIRCUITS[c], fort = hasard(C.id + "f" + r) > .8 ? 220 : 0; return Math.round(Math.max(300, Math.min(2480, K.base + K.pas * r + fort + 420 * cloche(C.id + c + serie(C, c)[k] + r))) / 10) * 10; };
  const coef = c => 1 + CIRCUITS[c].n / 2, arrondi = v => Math.round(v / 10) * 10;
  // Classement d'une épreuve : le joueur (r = -1) passe devant à égalité. S : ses scores déjà faits, en points d'arcade.
  const epreuve = (C, c, k, s) => RIVAUX.map((nom, r) => ({ r, nom, s: arrondi(marque(C, c, k, r) * coef(c)) })).concat({ r: -1, nom: "Vous", s }).sort((a, b) => b.s - a.s || a.r - b.r).map((x, i) => Object.assign(x, { p: POINTS[i], pl: i + 1 }));
  const cumul = L => { const M = new Map(); L.flat().forEach(x => { const y = M.get(x.r) || { r: x.r, nom: x.nom, s: 0, p: 0, v: 0, k: 0 }; y.k++; y.s += x.s; y.p += x.p; y.v += x.pl === 1 ? 1 : 0; M.set(x.r, y); }); return [...M.values()].sort((a, b) => b.p - a.p || b.s - a.s || a.r - b.r).map((x, i) => Object.assign(x, { pl: i + 1 })); };
  const coupe = (C, c, S) => cumul(S.map((s, k) => epreuve(C, c, k, s))), moi = T => T.find(x => x.r < 0);
  // Médaille d'une coupe : 4 platine (toutes les épreuves gagnées), 3 or, 2 argent, 1 bronze, 0 aucune.
  const medaille = x => (x.v === x.k ? 4 : x.pl < 4 ? 4 - x.pl : 0);
  // Meilleur passage : les points de la coupe d'abord, puis le total des scores.
  const mieux = (C, c, A, B) => { if (!B) return true; const a = moi(coupe(C, c, A)), b = moi(coupe(C, c, B)); return a.p > b.p || (a.p === b.p && a.s > b.s); };
  const championnat = (P, c, L) => { const F = L.filter(C => P[C.id] && P[C.id][c]); return { n: F.length, t: F.length ? cumul(F.map(C => coupe(C, c, P[C.id][c]))) : [] }; };

  function ouvrir(H) {
    const L = COUPES.filter(C => serie(C, 2).every(n => H.jeux.some(g => g.n === n))), jeu = n => H.jeux.find(g => g.n === n), z = H.z, $ = s => z.querySelector(s), fr = v => Number(v).toLocaleString("fr-FR"), h = H.h;
    const D = Object.assign({ p: {}, cours: null, c: 0 }, H.lire()), garder = () => H.garder(D), ordinal = n => (n === 1 ? "1er" : n + "e");
    if (D.cours && !L.some(C => C.id === D.cours.id)) D.cours = null;
    const ouvert = (C, c) => H.libre || c === 0 || (D.p[C.id] && D.p[C.id][c - 1] && moi(coupe(C, c - 1, D.p[C.id][c - 1])).pl < 4);
    // Libération par lots : un circuit ouvre quand toutes ses épreuves sont libérées ; avant, ses épreuves restent sous scellés.
    const fermee = n => (H.ouvre ? H.ouvre(n) : ""), quand = (C, c) => serie(C, c).map(fermee).sort().pop() || "", leJour = d => "Ouvre le " + Number(d.slice(8)) + "/" + Number(d.slice(5, 7));
    const ecran = (html, large) => { z.classList.add("vu"); document.documentElement.style.overflow = "hidden"; z.innerHTML = '<div id="cp" class="cp' + (large ? " cp-l" : "") + '">' + html + "</div>"; z.scrollTop = 0; };
    const sortir = () => { H.clavier(null); H.fermer(); }, echap = f => H.clavier(e => { if (e.key === "Escape") f(); });
    const pastille = r => '<i class="cp-r" style="--t:' + (r < 0 ? "#ECD567" : TEINTES[r]) + '"></i>';
    const table = (T, col, gain) => '<ol class="cp-t">' + T.map((x, i) => '<li class="' + (x.r < 0 ? "cp-moi" : "") + '" style="--q:' + i + '"><span>' + x.pl + "</span><span>" + pastille(x.r) + h(x.nom) + "</span><span>" + (col === "s" ? fr(x.s) + "<small>+" + x.p + "</small>" : x.p + "<small>" + (x.p > 1 ? "points" : "point") + "</small>") + "</span></li>").join("") + "</ol>";
    const epreuves = (C, c, k) => '<ol class="cp-e">' + serie(C, c).map((n, i) => '<li class="' + (i < k ? "cp-ok" : i === k ? "cp-ici" : "") + '">' + H.sym(jeu(n)) + "<b>" + h(jeu(n).t) + "</b></li>").join("") + "</ol>";

    function menu(c) {
      c = c === undefined ? D.c : c; D.c = c; const K = championnat(D.p, c, L), m = K.n && moi(K.t);
      ecran('<h2>Coupes et championnat</h2><p class="cp-p">Des épreuves d\'une même famille, au même niveau, contre les sept mêmes rivaux.</p><div class="cp-c" role="group" aria-label="Circuit">' + CIRCUITS.map((x, i) => '<button type="button" data-c="' + i + '" aria-pressed="' + (i === c) + '">' + x.nom + "<small>niveau " + (x.n + 1) + "<br>" + (3 + i) + " épreuves</small></button>").join("") + "</div>" +
        (D.cours ? '<button type="button" class="cp-g" id="cp-rep">Reprendre : ' + h(L.find(C => C.id === D.cours.id).nom) + ", épreuve " + (D.cours.s.length + 1) + "</button>" : "") +
        '<button type="button" class="cp-ch" id="cp-ch"' + (K.n ? "" : " disabled") + "><b>Championnat " + CIRCUITS[c].nom + "</b><span>" + (K.n ? "Vous êtes " + ordinal(m.pl) + " après " + K.n + (K.n > 1 ? " coupes" : " coupe") + " sur " + L.length : "Courez une première coupe pour entrer au classement") + '</span></button><ul class="cp-m">' +
        L.slice().sort((a, b) => quand(a, c).localeCompare(quand(b, c))).map(C => { const S = D.p[C.id] && D.p[C.id][c], o = ouvert(C, c), T = S && moi(coupe(C, c, S)), md = T ? medaille(T) : 0, fe = quand(C, c); return '<li><button type="button" data-id="' + C.id + '"' + (o && !fe ? "" : " disabled") + "><b>" + C.nom + "</b><span>" + serie(C, c).map(n => H.sym(fermee(n) ? {} : jeu(n))).join("") + "</span><em>" + (fe ? leJour(fe) : T ? (md ? H.disque(md) : "") + ordinal(T.pl) + ", " + T.p + " points" : o ? "À courir" : "Podium " + CIRCUITS[c - 1].nom + " d'abord") + "</em></button></li>"; }).join("") + '</ul><div class="jgo"><button type="button" class="ha" id="cp-f">Retour à la salle</button></div>', true);
      z.querySelectorAll("[data-c]").forEach(b => (b.onclick = () => menu(+b.dataset.c))); z.querySelectorAll("[data-id]").forEach(b => (b.onclick = () => fiche(L.find(C => C.id === b.dataset.id), c)));
      if ($("#cp-rep")) $("#cp-rep").onclick = () => { const x = D.cours; avant(L.find(C => C.id === x.id), x.c); }; $("#cp-ch").onclick = () => champ(c); $("#cp-f").onclick = sortir; echap(sortir); (z.querySelector('[aria-pressed="true"]')).focus({ preventScroll: true });
    }
    function fiche(C, c) {
      const S = D.p[C.id] && D.p[C.id][c];
      ecran("<h2>" + C.nom + '</h2><p class="cp-p">Circuit ' + CIRCUITS[c].nom + " : " + (3 + c) + " épreuves, toutes au niveau " + (CIRCUITS[c].n + 1) + ".</p>" + epreuves(C, c, -1) + '<p class="cp-p">Chaque épreuve rapporte de 25 points au premier à 4 au dernier. Une épreuve manquée garde ses points et la coupe continue. Après une médaille d\'or, la suivante part avec de l\'élan.</p>' + (S ? '<p class="cp-b">Votre meilleur passage : ' + ordinal(moi(coupe(C, c, S)).pl) + ", " + fr(S.reduce((a, b) => a + b, 0)) + " au total</p>" : "") + '<div class="jgo"><button type="button" id="cp-go">C\'est parti</button><button type="button" class="ha" id="cp-m">Les coupes</button></div>');
      H.prudent($("#cp-go"), () => { D.cours = { id: C.id, c, s: [], elan: false }; garder(); avant(C, c); }); $("#cp-m").onclick = () => menu(); echap(() => menu()); $("#cp-go").focus({ preventScroll: true });
    }
    async function avant(C, c) {
      const x = D.cours, k = x.s.length, N = 3 + c, g = jeu(serie(C, c)[k]), n = CIRCUITS[c].n; ecran("<h2>" + C.nom + '</h2><p class="cp-p">Mise sous tension…</p>'); H.clavier(null); const page = z.firstChild;
      let ok = true; try { await H.charger(g); } catch (e) { ok = false; } if (z.firstChild !== page) return;
      if (!ok) { ecran("<h2>" + C.nom + '</h2><p class="cp-p">L\'épreuve n\'a pas pu se charger.</p><div class="jgo"><button type="button" id="cp-go">Réessayer</button><button type="button" class="ha" id="cp-m">Les coupes</button></div>'); $("#cp-go").onclick = () => avant(C, c); $("#cp-m").onclick = () => menu(); echap(() => menu()); return; }
      const A = H.moteur(g), V = A.niveau(n, { court: true }), T = k ? coupe(C, c, x.s) : null, m = T && moi(T), dev = T && m.pl > 1 ? T[m.pl - 2] : null, B = A.regles && n && H.atteint(g.n) <= n ? A.regles(0, { court: true }) : [], R = A.regles ? B.concat(A.regles(n, { court: true })) : null;
      ecran('<p class="cp-n">Épreuve ' + (k + 1) + " sur " + N + "</p><h2>" + h(g.t) + "</h2>" + epreuves(C, c, k) + '<p class="cp-b">' + h(V.titre) + ". " + h(V.objectif) + "</p>" + (T ? '<p class="cp-p">' + (dev ? ordinal(m.pl) + " de la coupe, à " + (dev.p - m.p) + (dev.p - m.p > 1 ? " points" : " point") + " de " + h(dev.nom) : "Vous menez la coupe") + (x.elan ? ". Élan : départ à x1,5" : "") + "</p>" : "") + (R ? PharmacoRegles.html(R, B.length > 0 || n === 0) : "") + '<div class="jgo"><button type="button" id="cp-go">Jouer</button><button type="button" class="ha" id="cp-m">Les coupes</button></div>', true);
      if (R) PharmacoRegles.animer(z, R, H.calme); $("#cp-m").onclick = () => menu(); echap(() => menu()); $("#cp-go").focus({ preventScroll: true });
      H.prudent($("#cp-go"), () => { H.clavier(null); z.classList.remove("vu"); z.innerHTML = ""; document.documentElement.style.overflow = ""; const E = epreuve(C, c, k, 0).filter(y => y.r >= 0);
        H.lancer(g, n, { elan: x.elan, titre: "Épreuve " + (k + 1) + " sur " + N, dire: v => { const y = E.filter(u => u.s > v).pop(); return y ? "Encore " + fr(y.s - v) + " pour rejoindre " + h(y.nom) : "En tête de l'épreuve"; } }, r => apres(C, c, k, r)); });
    }
    function apres(C, c, k, r) {
      const x = D.cours, der = k === 2 + c; x.s.push(r.pts); x.elan = r.reussi && r.pts >= 2000 * coef(c); const E = epreuve(C, c, k, r.pts), T = coupe(C, c, x.s), e = moi(E), m = moi(T); let neuf = false, S = null; const et = r.reussi && window.PharmacoBilan ? Math.max(1, PharmacoBilan.rang(r.pts, coef(c))) : 0;
      if (der) { S = x.s; D.cours = null; const P = D.p[C.id] || (D.p[C.id] = [null, null, null]); neuf = mieux(C, c, S, P[c]); if (neuf) P[c] = S; } garder();
      ecran('<p class="cp-n">Épreuve ' + (k + 1) + " sur " + (3 + c) + ", " + h(jeu(serie(C, c)[k]).t) + "</p><h2>" + ordinal(e.pl) + (e.pl === 1 ? " de l'épreuve !" : " de l'épreuve") + '</h2><p class="gr">' + fr(r.pts) + '</p>' + (window.PharmacoBilan ? PharmacoBilan.etoiles(et) : "") + '<p class="cp-p">' + (r.detail || "") + "</p>" + table(E, "s") + "<h3>" + (!der ? "La coupe après " + (k + 1) + (k ? " épreuves" : " épreuve") : "Classement final de la coupe") + "</h3>" + table(T, "p") + '<div class="jgo"><button type="button" id="cp-go">' + (!der ? "Épreuve " + (k + 2) : "Le podium") + "</button></div>");
      if (window.PharmacoBilan) { if (PharmacoBilan.jingle) PharmacoBilan.jingle(r.reussi ? "epreuve" : "fini"); PharmacoBilan.allumer(z, et, 300); } const suite = () => (!der ? avant(C, c) : podium(C, c, S, neuf)); H.prudent($("#cp-go"), suite); echap(suite); $("#cp-go").focus({ preventScroll: true });
    }
    function podium(C, c, S, neuf) {
      const T = coupe(C, c, S), m = moi(T), md = medaille(m), total = S.reduce((a, b) => a + b, 0), K = championnat(D.p, c, L), ch = moi(K.t), MOT = ["", "Médaille de bronze", "Médaille d'argent", "Médaille d'or", "Platine : toutes les épreuves gagnées"];
      const marche = x => '<div class="cp-po cp-po' + x.pl + (x.r < 0 ? " cp-moi" : "") + '" style="--t:' + (x.r < 0 ? "#ECD567" : TEINTES[x.r]) + '"><b>' + h(x.nom) + "</b><i>" + x.pl + "</i></div>";
      ecran('<p class="cp-n">Circuit ' + CIRCUITS[c].nom + "</p><h2>" + C.nom + '</h2><div class="cp-pod">' + [T[1], T[0], T[2]].map(marche).join("") + "</div>" + (md ? '<p class="cp-md">' + H.disque(md) + MOT[md] + "</p>" : '<p class="cp-md">' + ordinal(m.pl) + " de la coupe</p>") + '<p class="gr">' + fr(total) + '</p><p class="cp-p">' + m.p + " points de classement. " + (neuf ? "C'est votre meilleur passage dans cette coupe." : "Votre meilleur passage reste devant.") + '</p><p class="cp-b">Championnat ' + CIRCUITS[c].nom + " : " + ordinal(ch.pl) + " après " + K.n + (K.n > 1 ? " coupes" : " coupe") + " sur " + L.length + "</p>" + (c < 2 && m.pl < 4 ? '<p class="cp-p">Le circuit ' + CIRCUITS[c + 1].nom + " de cette coupe est ouvert.</p>" : "") + '<div class="jgo">' + (H.inscrire && total ? '<button type="button" id="cp-i">Palmarès de la coupe</button>' : "") + '<button type="button" id="cp-ch">Championnat</button><button type="button" class="ha" id="cp-m">Les coupes</button></div>');
      if (window.PharmacoBilan && PharmacoBilan.jingle) PharmacoBilan.jingle(md ? "podium" : "bien");
      if ($("#cp-i")) H.prudent($("#cp-i"), () => { H.clavier(null); H.inscrire({ n: "coupe-" + C.id, t: C.nom, c: CIRCUITS[c].nom }, total, c + 1, md); }); $("#cp-ch").onclick = () => champ(c); $("#cp-m").onclick = () => menu(c); echap(() => menu(c)); $("#cp-m").focus({ preventScroll: true });
    }
    function champ(c) {
      const K = championnat(D.p, c, L), m = moi(K.t), Q = H.equipe ? H.equipe() : null, reste = L.length - K.n;
      ecran('<p class="cp-n">Circuit ' + CIRCUITS[c].nom + "</p><h2>Championnat</h2><p class=\"cp-p\">" + (reste ? "Après " + K.n + (K.n > 1 ? " coupes" : " coupe") + " sur " + L.length + ". Chaque coupe compte une fois, avec votre meilleur passage." : m.pl === 1 ? "Toutes les coupes sont courues : vous êtes champion du circuit !" : "Toutes les coupes sont courues. Rejouez-en une pour gagner des places.") + "</p>" + table(K.t, "p") +
        (Q ? "<h3>Le championnat de l'équipe</h3>" + (Q.length ? '<ol class="cp-t">' + Q.slice(0, 10).map((x, i) => "<li><span>" + (i + 1) + "</span><span>" + h(x[0]) + "</span><span>" + fr(x[1]) + "<small>" + Number(x[2]) + (x[2] > 1 ? " coupes" : " coupe") + "</small></span></li>").join("") + "</ol>" : '<p class="cp-p">Personne au classement pour l\'instant.</p>') : "") + '<div class="jgo"><button type="button" class="ha" id="cp-m">Les coupes</button></div>');
      $("#cp-m").onclick = () => menu(c); echap(() => menu(c)); $("#cp-m").focus({ preventScroll: true });
    }
    menu(H.circuit === null ? undefined : H.circuit);
  }
  return { serie, COUPES, CIRCUITS, RIVAUX, POINTS, marque, epreuve, coupe, moi, medaille, championnat, mieux, coef, ouvrir };
})();
