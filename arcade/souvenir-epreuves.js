/* La borne souvenir : neuf bassins pour la natation, neuf concours pour l'haltérophilie, niveaux 2 à 10 (demande du pharmacien, 31 décembre : « donner du vrai
   contenu neuf à la natation et à l'haltérophilie »). Le niveau 1 reste le jeu du concours. Les deux jeux sont des copies à terrain variable de jeux.js
   (souvenir-natation.js, souvenir-halterophilie.js, produites par outils/arcade/souvenir-extraire.js) ; les réglages montent toujours avec le niveau (souvenir.js).
   Natation : l'automate du décor nage dans le couloir voisin, à son allure à lui (départ canon, finisseur, régulier) ; battu, il revient au niveau suivant derrière
   le nouveau. Une idée de bassin neuve à chaque niveau : eau glacée, courant, nénuphars, bulles d'air, relais, lumière d'allure, jets, longue glisse, puis presque tout.
   Haltérophilie : l'automate du décor annonce sa barre à chaque manche ; la dépasser gagne la manche, dépasser son total gagne le duel. Deux mouvements neufs
   (arraché, épaulé-jeté), des séries en pyramide, une quatrième puis une cinquième manche, et ce que le lieu fait à la barre (houle, chaleur, vent, apesanteur).
   Rien n'est tiré au sort d'une partie à l'autre dans ce fichier, rien ne s'adapte au joueur.
   Étalon : node outils/arcade/souvenir-epreuves-etalon.js natation|halterophilie. */
(() => {
  const T = window.PharmacoSouvenirTerrains, { EQUIPE, coiffe, nom } = window.PharmacoSouvenirEquipe, TAU = 2 * Math.PI, borne = (v, a, b) => Math.max(a, Math.min(b, v));
  const N = "#26076D", C = "#FFFBF2", Y = "#ECD567", O = "#EC7739", V = "#B9A6F0", R = "#D8402B", G = "#3E9B76", B = "#8FC7E8", VERT = "#5FE0A8";
  const police = (c, px) => { c.font = "800 " + px + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; };
  const mot = (c, m, x, y, px, fond, coul) => { police(c, px); const l = c.measureText(m).width + 12, h = px + 6; c.fillStyle = fond; c.beginPath(); c.roundRect(x - l / 2, y - h / 2, l, h, h / 2); c.fill(); c.fillStyle = coul; c.fillText(m, x, y + 0.5); return l; };
  const virgule = (v, n) => v.toFixed(n).replace(".", ",");

  /* ================= La natation ================= */
  // t : temps du champion sur 100 m, en s ; allure : positif, il part fort puis faiblit ; négatif, il garde tout pour la fin ; 0, régulier.
  // L : longueurs de 25 m. zones [sorte, de, à] en mètres depuis le mur du départ, les mêmes à l'aller et au retour :
  //  froid : l'air part deux fois plus vite ; feuille : on ne peut pas respirer dessous ; bulle : un souffle y vaut le double ; jet : un coup parfait y est
  //  bien plus fort, un coup manqué vaut moitié. courant : m/s vers la droite, donc avec le nageur à l'aller, contre lui au retour ; sous l'eau, on ne le sent pas.
  // relais : longueurs au bout desquelles un équipier attend ; lumiere : s par longueur, l'allure de la lumière au fond du bassin ; o2 : multiplie ce que nager coûte d'air ;
  // glisse : multiplie le frein de l'eau en coulée ; froidNom : ce que dit le panneau.
  const BASSINS = [
    { style: "Il part comme un canon, puis faiblit.", dit: "Eau glacée : l'air file deux fois plus vite. Respirez juste avant.", t: 58.5, allure: 0.26, L: 4, zones: [["froid", 10.5, 15.5]] },
    { style: "Il flâne, puis finit très fort.", dit: "Le courant freine au retour, pas sous l'eau : prolongez la coulée.", t: 58, allure: -0.26, L: 4, courant: 0.2 },
    { style: "Toujours la même allure, du début à la fin.", dit: "Impossible de respirer sous les nénuphars. Prenez l'air avant.", t: 56.5, allure: 0, L: 4, zones: [["feuille", 8.5, 12], ["feuille", 14.5, 18]] },
    { style: "Il part vite, à l'aise en eau profonde.", dit: "Cinq longueurs. Respirez dans les bulles : l'air y vaut double.", t: 56.8, allure: 0.16, L: 5, o2: 1.3, zones: [["bulle", 8.5, 11], ["bulle", 15, 17.5]] },
    { style: "Sa caravane accélère à chaque passage.", dit: "Relais à trois : touchez la plaque dans le vert, l'équipier plonge.", t: 54.8, allure: -0.18, L: 6, relais: [1, 3], courant: 0.15 },
    { style: "Réglé sur la lumière, il ne lâche rien.", dit: "Une lumière file au fond. Un mur touché devant elle : une prime.", t: 55.8, allure: 0, L: 5, zones: [["feuille", 11, 14.5]], lumiere: 14.1 },
    { style: "Il explose au départ, puis se consume.", dit: "Un coup parfait dans un jet vous propulse, un coup raté vaut moitié.", t: 54.9, allure: 0.3, L: 5, zones: [["jet", 8, 10.5], ["froid", 11.5, 14.5], ["jet", 15.5, 18]], froidNom: "EAU BRÛLANTE" },
    { style: "Il plane loin, et revient sur la fin.", dit: "En apesanteur, la coulée dure. Attendez le vert, gardez de l'air.", t: 53.2, allure: -0.2, L: 5, glisse: 0.62, o2: 1.1, zones: [["bulle", 11.5, 14]], lumiere: 13.5 },
    { style: "Rapide et régulier. Il ne fait aucune faute.", dit: "Grand relais : courant, eau glacée, jets et lumière, tout à la fois.", t: 53.3, allure: 0, L: 6, relais: [1, 3], courant: 0.15, zones: [["jet", 8, 10.5], ["froid", 12, 16]], lumiere: 13.5 },
  ];
  const ANCIENS = [{ nom: "Comprimé", c: "#8FD6AE", allure: 0 }, { nom: "Sirop", c: "#D9A6E0", allure: 0.1 }];
  function bassin(n) {
    const Q = BASSINS[n - 1], LG = Q.L * 25, k = LG / 100, Z = Q.zones || [], passe = m => (m >= 1 ? { nom: nom(m), c: EQUIPE[m - 1][1], allure: BASSINS[m - 1].allure } : ANCIENS[-m]), wx = s => (s.L % 2 ? 25 - s.d : s.d);
    // Le champion, puis les deux précédents, un peu plus lents que lui.
    const rivaux = [Object.assign(passe(n), { t: Q.t * k }), Object.assign(passe(n - 1), { t: (Q.t + 3) * k }), Object.assign(passe(n - 2), { t: (Q.t + 7) * k })];
    const dans = (s, sorte) => { const x = wx(s); return Z.find(z => z[0] === sorte && x >= z[1] && x <= z[2]); }, neuf = (s, z) => { const c = s.L + ":" + z[1]; if (s.vus[c]) return false; s.vus[c] = 1; return true; };
    // La zone que le nageur va rencontrer dans les prochains mètres (ou celle où il est).
    const devant = (s, m) => { const x = wx(s), sj = s.L % 2 ? -1 : 1; return Z.find(z => { const e = sj > 0 ? z[1] - x : x - z[2], f = sj > 0 ? z[2] - x : x - z[1]; return e < m && f > 0; }); };
    const dedans = (s, z) => wx(s) >= z[1] && wx(s) <= z[2];
    return { longueurs: Q.L, temps: k, rivaux, plaque: !Z.some(z => z[1] < 16.5 && z[2] > 8.5), regl: K => Object.assign({ longueurs: Q.L, ref: K.ref * k, kT: K.kT / k, plafond: 6000 }, Q.glisse && { traineeSous: K.traineeSous * Q.glisse }), entete: Q.relais ? "RELAIS À TROIS" : (Q.L - 1) + " VIRAGES",
      // allure a : vitesse 1 + a au départ, 1 - a à l'arrivée ; la distance est nulle au départ et entière au temps t.
      rival: (i, tc, D) => { const q = rivaux[i], u = Math.min(1, tc / q.t); return D * (u + (q.allure * Math.sin(Math.PI * u)) / Math.PI); },
      relais: L => !!Q.relais && Q.relais.includes(L), courant: () => 0, air: s => (Q.o2 || 1) * (dans(s, "froid") ? 2.1 : 1), couvert: s => (dans(s, "feuille") ? "sous les feuilles, pas d'air" : ""),
      souffle: (s, geste) => { const z = dans(s, "bulle"); if (!z) return 1; if (neuf(s, z)) geste(s, "Bulle d'air", 6); return 2; },
      jet: (s, parfait, geste) => { const z = dans(s, "jet"); if (!z) return 1; if (!parfait) return 0.5; if (neuf(s, z)) geste(s, "Jet pris", 6); return 1.6; },
      passer: (s, geste) => { if (Q.lumiere && s.tc + s.penal < Q.lumiere * s.L) geste(s, "Devant la lumière", 10); },
      arriver: (s, geste) => { if (Q.lumiere && s.tA < Q.lumiere * Q.L) geste(s, "Devant la lumière", 10); if (s.tA < rivaux[0].t) geste(s, rivaux[0].nom + " battu", Math.min(25, Math.ceil((rivaux[0].t - s.tA) * 8))); },
      ...(Q.courant && { courant: s => (s.L % 2 ? -Q.courant : Q.courant) }),
      ecart: (s, dj, ou) => { if (s.arrivee) return ""; const e = ou(0) - dj; return " · " + rivaux[0].nom + (Math.abs(e) < 0.3 ? " à côté" : e > 0 ? " devant, " + virgule(e, 1) + " m" : " derrière, " + virgule(-e, 1) + " m"); },
      // Ce que dit le pupitre : [phrase, bonne nouvelle].
      consigne: s => { const z = devant(s, 3.2); if (!z) return null; const i = dedans(s, z); return z[0] === "froid" ? (i ? s.o2 < 45 ? ["Tenez bon : respirez encore une fois", 0] : null : s.o2 < 70 ? [(Q.froidNom ? "Eau brûlante" : "Eau glacée") + " devant : respirez maintenant", 0] : null) : z[0] === "feuille" ? (i ? ["Sous les feuilles : pas de souffle ici", 0] : s.o2 < 75 ? ["Feuilles devant : respirez maintenant", 0] : null) : z[0] === "bulle" ? (s.o2 < 85 ? ["Bulles d'air : gardez l'appui ici", 1] : null) : ["Jet : placez un coup parfait", 1]; },
      // Au-dessus d'un concurrent : son nom, et sa coiffe pour le champion.
      nom: (c, i, x, y, k, q, parti) => { if (!i && parti && !q.fini) { c.save(); if (q.L % 2) { c.translate(2 * x, 0); c.scale(-1, 1); } coiffe(n)(c, x, y, 6.4 * k); c.restore(); } mot(c, rivaux[i].nom, x, y - (i ? 15 : 21) * k - 3, i ? 7.4 : 8.6, i ? "rgba(255,251,242,.82)" : rivaux[i].c, N); },
      // Vu de haut : les zones et la lumière.
      haut: (c, s, px, y, h) => { for (const z of Z) { c.fillStyle = { froid: Q.froidNom ? "rgba(255,138,60,.6)" : "rgba(214,240,255,.6)", feuille: "rgba(95,190,110,.6)", bulle: "rgba(150,230,255,.42)", jet: "rgba(236,213,103,.55)" }[z[0]]; c.fillRect(px(z[1]), y + h * 0.75, px(z[2]) - px(z[1]), h * 0.25); }
        if (Q.lumiere && s.parti && !s.arrivee) { const x = lueur(s); if (x !== null) { c.fillStyle = VERT; c.fillRect(px(x) - 1.2, y, 2.4, h); } } },
      eau: (c, o) => dessinerEau(c, o) };
    function lueur(s) { const D = s.tc / Q.lumiere * 25; if (D >= LG) return null; const L = Math.floor(D / 25), d = D - 25 * L; return L % 2 ? 25 - d : d; }
    function dessinerEau(c, o) {
      const { ex, s, tv, calme, YS, YF, W } = o, t = calme ? 0 : tv, gauche = z => ex(z[1]), droite = z => ex(z[2]);
      if (Q.courant) { // le courant : de longs filets clairs, qui filent dans son sens
        const sens = 1, L2 = 150; c.save(); c.lineCap = c.lineJoin = "round"; for (let i = 0; i < 9; i++) { const x = (((i * 61 + t * 46 * sens - o.xv * 36) % (W + L2)) + W + L2) % (W + L2) - L2 / 2, y = YS + 20 + (i * 37) % 78, a = 0.2 + 0.16 * (i % 3); c.strokeStyle = "rgba(255,255,255," + a + ")"; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 24, y); c.quadraticCurveTo(x - 8, y - 3, x + 10, y); c.moveTo(x + 4, y - 4); c.lineTo(x + 10, y); c.lineTo(x + 4, y + 4); c.stroke(); } c.restore(); }
      for (const z of Z) {
        const a = gauche(z), b = droite(z); if (b < -10 || a > W + 10) continue; const l = b - a, m = (a + b) / 2;
        if (z[0] === "froid") { const chaud = Q.froidNom; c.fillStyle = chaud ? "rgba(255,110,40,.34)" : "rgba(226,246,255,.4)"; c.fillRect(a, YS, l, YF - YS); c.fillStyle = chaud ? "rgba(255,196,90,.9)" : "rgba(255,255,255,.95)";
          for (let i = 0; i < 9; i++) { const x = a + 8 + (i * 0.618 % 1) * (l - 16), y = chaud ? YF - 6 - ((i * 23 + t * 26) % (YF - YS - 12)) : YS + 6 + (i * 29) % 40; c.beginPath(); if (chaud) c.arc(x, y, 1.6 + i % 3, 0, TAU); else { c.moveTo(x, y - 6); c.lineTo(x + 5, y); c.lineTo(x, y + 6); c.lineTo(x - 5, y); c.closePath(); } c.fill(); }
          if (!chaud) for (let x = a + 6; x < b - 6; x += 24) { c.fillStyle = "#F4FBFF"; c.strokeStyle = "rgba(38,7,109,.55)"; c.lineWidth = 1; c.beginPath(); c.moveTo(x, YS + 2); c.lineTo(x + 3, YS - 5); c.lineTo(x + 13, YS - 6); c.lineTo(x + 18, YS + 1); c.closePath(); c.fill(); c.stroke(); } }
        else if (z[0] === "feuille") { c.fillStyle = "rgba(10,50,40,.3)"; c.beginPath(); c.moveTo(a, YS); c.lineTo(b, YS); c.lineTo(b - 14, YF); c.lineTo(a - 14, YF); c.fill(); for (let x = a + 11, i = 0; x < b; x += 20, i++) { const y = YS - 1 + Math.sin(t * 1.8 + i) * 0.8; c.strokeStyle = "rgba(47,125,74,.75)"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 6, y + 34, x - 3, YF - 14 - (i % 3) * 14); c.stroke(); c.fillStyle = "#4FA35C"; c.strokeStyle = N; c.lineWidth = 1.4; c.beginPath(); c.ellipse(x, y, 12, 4.2, 0, 0.25, TAU - 0.12); c.lineTo(x, y); c.closePath(); c.fill(); c.stroke(); if (i % 2) { c.fillStyle = "#F7B6D2"; c.beginPath(); c.ellipse(x - 2, y - 5, 4.6, 3.6, 0, 0, TAU); c.fill(); c.stroke(); } } }
        else if (z[0] === "bulle") { c.fillStyle = "rgba(210,248,255,.26)"; c.fillRect(a, YS, l, YF - YS); c.strokeStyle = "rgba(255,255,255,.95)"; c.fillStyle = "rgba(255,255,255,.34)"; c.lineWidth = 1.2; for (let i = 0; i < 16; i++) { const y = YF - 4 - ((i * 31 + t * 44) % (YF - YS - 6)), x = a + 6 + (i * 0.618 % 1) * (l - 12) + Math.sin(t * 3 + i) * 3; c.beginPath(); c.arc(x, y, 2 + i % 4, 0, TAU); c.fill(); c.stroke(); } }
        else { c.fillStyle = "rgba(255,214,110,.3)"; c.beginPath(); c.moveTo(a, YS); c.lineTo(b, YS); c.lineTo(m + l * 0.22, YF); c.lineTo(m - l * 0.22, YF); c.fill(); c.strokeStyle = "rgba(255,240,180,.9)"; c.lineWidth = 2.4; c.lineCap = "round"; c.beginPath(); for (let i = 0; i < 7; i++) { const u = ((i / 7 + t * 0.9) % 1), y = YF - 8 - u * (YF - YS - 24), x = m + ((i * 0.618) % 1 - 0.5) * l * (0.4 + 0.5 * u); c.moveTo(x, y); c.lineTo(x, y - 12); } c.stroke(); c.fillStyle = "#6E6A8C"; c.strokeStyle = N; c.lineWidth = 1.6; c.beginPath(); c.roundRect(m - l * 0.26, YF - 7, l * 0.52, 7, 3); c.fill(); c.stroke(); }
      }
      // La lumière d'allure, au fond du bassin.
      if (Q.lumiere && s.parti && !o.clos) { const x = lueur(s); if (x !== null) { const X = ex(x); if (X > -30 && X < W + 30) { const g = c.createLinearGradient(X - 26, 0, X + 26, 0); g.addColorStop(0, "rgba(95,224,168,0)"); g.addColorStop(0.5, "rgba(95,224,168,.6)"); g.addColorStop(1, "rgba(95,224,168,0)"); c.fillStyle = g; c.fillRect(X - 26, YS + 40, 52, YF - YS - 40); c.fillStyle = "#EFFFF7"; c.beginPath(); c.roundRect(X - 7, YF - 6, 14, 5, 2.5); c.fill(); } } }
      // Les panneaux, sur le socle de la vitre.
      const NOMS = { froid: Q.froidNom || "EAU GLACÉE", feuille: "PAS D'AIR", bulle: "BULLES D'AIR", jet: "JET" }, FOND = { froid: Q.froidNom ? O : "#D6F0FF", feuille: "#8CD08F", bulle: "#A9E8FF", jet: Y };
      for (const z of Z) { const x = (gauche(z) + droite(z)) / 2; if (x > -50 && x < W + 50) mot(c, NOMS[z[0]], x, YF + 9, 8.4, FOND[z[0]], N); }
    }
  }

  /* ================= L'haltérophilie ================= */
  // Les mouvements. depart, plein, pas : première barre, barre pleine, plus petit ajout (kg). Un tableau de répétitions : une valeur par barre de la manche (pyramide).
  // Arraché : du sol au bout des bras, d'un trait. Épaulé-jeté : du sol aux épaules, puis des épaules au bout des bras, deux gestes.
  const BASE = {
    D: { id: "developpe", nom: "Développé strict", court: "DÉVELOPPÉ", reps: 1, bas: 1.4, haut: 1.95, depart: 30, plein: 90, pas: 5, allege: 5, creux: 0.22, uc: 0.45, stab: 1, tenue: 1 },
    S: { id: "squat", nom: "Squat", court: "SQUAT", reps: 2, bas: 0.8, fond: 0.8, par: 0.95, haut: 1.42, depart: 60, plein: 210, pas: 10, allege: 10, creux: 0.2, uc: 0.2, stab: 0.9, tenue: 0.7 },
    T: { id: "terre", nom: "Soulevé de terre", court: "SOULEVÉ", reps: 3, bas: 0.225, haut: 0.78, depart: 80, plein: 230, pas: 10, allege: 10, creux: 0.18, uc: 0.4, stab: 0.8, tenue: 0.7 },
    A: { id: "terre", nom: "Arraché", court: "ARRACHÉ", reps: 1, bas: 0.225, haut: 1.95, depart: 40, plein: 120, pas: 5, allege: 5, creux: 0.2, uc: 0.42, stab: 1, tenue: 1 },
    E: { id: "terre", nom: "Épaulé-jeté", court: "JETÉ", reps: 2, etages: [[0.225, 1.42], [1.36, 1.95]], depart: 50, plein: 150, pas: 5, allege: 5, creux: 0.2, uc: 0.4, stab: 1, tenue: 0.9 },
  };
  // mv : les manches, dans l'ordre : [mouvement, répétitions (facultatif)] ; kg : la barre du rival à chaque manche ; barres : par manche ; temps : part de la durée du concours.
  // pousse(t, essai) : ce qui bouscule la barre au maintien, t depuis le verrouillage ; charge : multiplie toutes les barres ; consigne : au maintien.
  const HOULE = 2.4;
  const CONCOURS = [
    { style: "Très fort au squat, il s'enrhume sur l'arraché.", dit: "L'arraché : du sol au bout des bras, d'un seul trait.", mv: ["A", "S", "T"], kg: [60, 130, 150] },
    { style: "Il lève léger, mais propre.", dit: "La houle pousse à gauche, puis à droite. Compensez en rythme.", mv: [["D", 2], "S", "T"], kg: [55, 120, 160], pousse: t => -1.05 * Math.sin(TAU * t / HOULE), effet: "houle", consigne: "Suivez la houle, barre immobile" },
    { style: "Solide partout, sans éclat.", dit: "L'épaulé-jeté : relâchez aux épaules, puis rappuyez pour jeter.", mv: ["E", "S", "T"], kg: [85, 140, 160] },
    { style: "Il s'économise au début et finit fort.", dit: "La pyramide : une répétition de plus à chaque barre.", mv: [["D", [1, 2, 3]], ["S", [1, 2, 3]], ["T", [2, 3, 4]]], barres: 3, kg: [50, 120, 150], temps: 1.05 },
    { style: "Il ne craint pas la chaleur. Vous, si.", dit: "Quatre manches, et la fatigue reste. Soignez chaque dose.", mv: ["D", "A", "S", "T"], barres: 3, kg: [50, 65, 120, 150], temps: 1.2, regl: { repos: 0.003, effort: 0.1, usure: 0.13 }, effet: "soleil" },
    { style: "Il brille aux deux mouvements techniques.", dit: "Le vent pousse d'un côté. Regardez la manche à air, poussez contre.", mv: ["A", "E", "S"], kg: [70, 90, 130], pousse: (t, k) => (k % 2 ? 1 : -1) * 0.6 * Math.min(1, t / 0.5), effet: "vent", consigne: "Poussez contre le vent, barre immobile" },
    { style: "Il lève vite, avant de se brûler.", dit: "Barre brûlante : relâchez dès le trait doré.", mv: ["E", ["S", 3], ["T", 2]], kg: [90, 140, 170], regl: { tient0: 0.62, repit: 1.15 }, effet: "braise" },
    { style: "Il déplace des planètes, lentement.", dit: "Des barres énormes, et tout flotte. Corrigez tôt, puis freinez.", mv: ["A", "S", "E"], charge: 2, kg: [160, 300, 200], regl: { g: 6, vmax: 1.35, w0: 0.6, w1: 1.7, main: 2.8, frein: 0.75, houle1: 0.5 }, effet: "flotte", consigne: "Tout flotte : corrigez tôt, freinez" },
    { style: "Il sait tout faire, et il ne tremble pas.", dit: "Les cinq mouvements, une manche chacun, et du vent.", mv: ["D", "A", "E", "S", "T"], barres: 3, kg: [50, 65, 75, 110, 150], temps: 1.35, pousse: (t, k) => (k % 2 ? 1 : -1) * 0.4 * Math.min(1, t / 0.5), effet: "vent", consigne: "Poussez contre le vent, barre immobile" },
  ];
  // Le duel paie au kilo d'avance (à charge ordinaire) : DUEL.manche points par kilo au-dessus de sa barre, DUEL.total par kilo au-dessus de son total, sans dépasser max.
  const DUEL = { manche: 2, maxManche: 80, total: 1.5, maxTotal: 150 };
  function concours(n) {
    const Q = CONCOURS[n - 1], F = Q.charge || 1, E = { s: null }, qui = nom(n);
    // La partie suivie dit quel étage de l'épaulé-jeté, quelle marche de la pyramide est en cours.
    const mv = Q.mv.map(e => { const [k, r] = Array.isArray(e) ? e : [e], m = Object.assign({}, BASE[k]); for (const c of ["depart", "plein", "pas", "allege"]) m[c] *= F;
      if (Array.isArray(r)) { m.pyramide = r; Object.defineProperty(m, "reps", { enumerable: true, get: () => r[E.s ? Math.min(E.s.faites, r.length - 1) : 0] }); } else if (r) m.reps = r;
      if (m.etages) for (const [i, c] of [[0, "bas"], [1, "haut"]]) Object.defineProperty(m, c, { enumerable: true, get: () => m.etages[E.s && E.s.rep >= 1 && (E.s.phase === "geste" || E.s.phase === "maintien" || c === "haut" && E.s.phase === "bon") ? 1 : 0][i] });
      return m; });
    const total = Q.kg.reduce((a, b) => a + b, 0), bat = (s, i) => s.records[i] > Q.kg[i];
    return { mv, temps: Q.temps || 1, regl: () => Object.assign({ plafond: 9000 }, Q.barres && { barres: Q.barres }, Q.regl), suivre: s => (E.s = s), pousse: s => (Q.pousse ? Q.pousse(s.sous, s.essai) : 0), consigne: Q.consigne || "Tenez la barre immobile",
      juger: (s, dernier) => { const gagne = (nom, p) => { s.points += p; s.primeDuel += p; s.journal.push({ mv: "duel", bon: true, charge: 0, gain: p, nom }); s.duelT = s.t; s.duel = nom + " +" + p; }; if (bat(s, s.mv)) { s.duels++; gagne("Manche gagnée", Math.min(DUEL.maxManche, Math.round(DUEL.manche * (s.records[s.mv] - Q.kg[s.mv]) / F))); } const plus = s.records.reduce((a, b) => a + b, 0) - total; if (dernier && plus > 0) gagne("Total battu", Math.min(DUEL.maxTotal, Math.round(DUEL.total * plus / F))); },
      ligne: s => { const p = mv[s.mv].pyramide; return (p ? " · " + p[0] + ", " + p[1] + ", puis " + p[2] + " fois · " + qui + " : " : " · " + qui + " a levé ") + Q.kg[s.mv] + " kg"; },
      dessus: (c, s, tv, calme) => {
        const t = calme ? 0 : tv, i = s.mv, bien = bat(s, i), X = 304, y = 72, tx = 335;
        // Le rival, à droite du tableau : son portrait, la barre qu'il a levée, les manches déjà jouées (verte, gagnée ; rouge, perdue).
        c.lineJoin = c.lineCap = "round"; c.fillStyle = "rgba(13,2,40,.86)"; c.beginPath(); c.roundRect(290, 44, 67, 49, 9); c.fill(); c.strokeStyle = bien ? VERT : EQUIPE[n - 1][1]; c.lineWidth = 1.8; c.stroke();
        c.save(); c.beginPath(); c.rect(286, 46, 34, 46); c.clip(); c.strokeStyle = N; c.lineWidth = 1.6; c.fillStyle = EQUIPE[n - 1][1]; c.beginPath(); c.arc(X, y, 9.5, 0, TAU); c.fill(); c.stroke(); c.fillStyle = N; for (const k of [-1, 1]) { c.beginPath(); c.arc(X + k * 3.4, y - 0.6, 1.4, 0, TAU); c.fill(); } c.lineWidth = 1.4; c.beginPath(); if (bien) c.arc(X, y + 6.8, 2.8, 1.15 * Math.PI, 1.85 * Math.PI); else c.arc(X, y + 2.6, 3.2, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); coiffe(n)(c, X, y, 9.5); c.restore();
        police(c, 8); c.fillStyle = C; c.fillText(qui, tx, 54.5); police(c, bien ? 10.5 : 11.5); c.fillStyle = bien ? VERT : Y; c.fillText(bien ? "Battu !" : Q.kg[i] + " kg", tx, 69);
        for (let k = 0; k < mv.length; k++) { c.fillStyle = k < i || k === i && bien ? (bat(s, k) ? VERT : R) : "rgba(255,251,242,.28)"; c.beginPath(); c.arc(tx + (k - (mv.length - 1) / 2) * 8, 83, 2.7, 0, TAU); c.fill(); }
        if (Q.effet === "vent") { const p = Q.pousse(9, s.essai) > 0 ? 1 : -1; c.save(); c.translate(36, 62); c.strokeStyle = C; c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, 30); c.lineTo(0, -8); c.stroke(); c.scale(p, 1); for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? C : R; c.strokeStyle = N; c.lineWidth = 1.2; const h = 8 - k * 1.3, f = Math.sin(t * 5 - k) * 1.2 * k / 3; c.beginPath(); c.moveTo(k * 8.5, -4 - h + f); c.lineTo(k * 8.5 + 8.5, -4 - h + 1.3 + f); c.lineTo(k * 8.5 + 8.5, -4 + h - 1.3 + f); c.lineTo(k * 8.5, -4 + h + f); c.closePath(); c.fill(); c.stroke(); } c.restore(); mot(c, "VENT", 36, 82, 7.4, "rgba(13,2,40,.86)", C); }
        if (Q.effet === "houle" && s.phase === "maintien") { const l = Q.pousse(s.sous) * 46; c.fillStyle = "rgba(13,2,40,.82)"; c.beginPath(); c.roundRect(118, 122, 124, 32, 12); c.fill(); c.strokeStyle = B; c.lineWidth = 4; c.beginPath(); c.moveTo(180, 134); c.lineTo(180 + l, 134); if (Math.abs(l) > 7) { const p = Math.sign(l); c.moveTo(180 + l - p * 6, 129); c.lineTo(180 + l, 134); c.lineTo(180 + l - p * 6, 139); } c.stroke(); police(c, 8); c.fillStyle = B; c.fillText("LA HOULE POUSSE", 180, 147); }
        if (s.phase === "entree" && s.faites === 0 && s.duelT !== undefined && s.duelMv !== i) { s.duelVu = tv; s.duelMv = i; } if (s.duelVu !== undefined && tv - s.duelVu < 1.5) mot(c, s.duel, 180, 166, 13, G, C);
      },
      final: (c, s) => { const a = s.records.reduce((x, y) => x + y, 0) > total; mot(c, a ? "Duel gagné : " + qui + " a levé " + total + " kg" : qui + " garde le duel : " + total + " kg", 180, 318, 12, a ? G : "rgba(38,7,109,.92)", C); } };
  }

  // Un jeu peut être livré sans l'autre : l'ôter de LIVRES et de la liste des copies de salle.js. Sans sa copie, il garde le jeu du concours, réglages et décor du niveau.
  const LIVRES = ["natation", "halterophilie"], dire = (n, L) => [EQUIPE[n - 1][0] + ". " + L[n - 1].style, L[n - 1].dit];
  const M = { natation: ["REGL_NATATION", bassin, BASSINS, "Un bassin neuf et un rival plus rapide à chaque niveau, puis plus de longueurs et des relais"], halterophilie: ["REGL_HALTEROPHILIE", concours, CONCOURS, "Un concours neuf et un rival à battre à chaque niveau : mouvements, séries, manches"] };
  for (const j of LIVRES) { const [cle, faire, L, dur] = M[j]; T.COPIES[j] = [cle, faire, n => dire(n, L)]; T.DUR[j] = dur; T.SOUS[j] = n => ((window.PharmacoSouvenirCopies || {})[j] ? "contre " + EQUIPE[n - 1][0].replace(/^Le /, "le ") : ""); }
  window.PharmacoSouvenirEpreuves = { BASSINS, CONCOURS };
})();
