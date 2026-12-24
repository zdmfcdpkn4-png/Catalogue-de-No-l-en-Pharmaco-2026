/* La hotte en folie, version salle d'arcade : dix lieux, douze contaminants au comportement propre, cinq fioles, deux patrons. Contrat : outils/arcade/CONTRAT.md.
   Le concours garde sa propre version dans jeux.js, que ce fichier ne lit ni ne modifie.
   La seringue coulisse sur son rail et tire toute seule ; tout se joue sur le placement, l'anticipation, le choix de la cible et le moment du coup de flux.
   Cœur du jeu (vagues, comportements, points) séparé du dessin : l'étalon outils/arcade/tir-etalon.js le charge sous Node.
   Le terrain est un vrai plan (x de côté, z en profondeur, du rail au fond) projeté par une caméra : ce qui est loin est petit, et chaque chose porte son ombre au sol. */
(() => {
  /* ================= Le cœur ================= */
  const Z = 600, XM = 150, PAS = 1 / 120;
  const borne = (v, a, b) => Math.max(a, Math.min(b, v)), pl = (k, un, des) => k + " " + (k > 1 ? des : un);
  const graine = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // cadence : secondes entre deux gouttes ; vg : vitesse des gouttes ; vs : vitesse de la seringue ; pg : rayon d'une goutte ; duree : durée d'une fiole ;
  // volume : gouttes que contient la seringue ; aspire : gouttes récupérées par seconde ; rend : gouttes rendues par une touche utile. Arroser au hasard la vide ;
  // plein : touches pour remplir la jauge du flux ; recul : distance de recul infligée par le flux.
  const REG = { cadence: 0.27, vg: 470, vs: 560, pg: 4, duree: 9, plein: 16, recul: 230, chuteFiole: 105, prise: 34, corps: 17, pause: 1.3, volume: 16, aspire: 0.8, rend: 1.7 };
  // Les contaminants. r : rayon ; hp : gouttes à recevoir ; v : allure de chute, en part de celle du niveau.
  const ESP = {
    pous: { r: 12, hp: 1, v: 1 }, fibre: { r: 12, hp: 1, v: 0.95 }, grum: { r: 18, hp: 2, v: 0.72 }, miette: { r: 10, hp: 1, v: 0.82 }, spore: { r: 16, hp: 2, v: 0.62 },
    furt: { r: 13, hp: 1, v: 0.72 }, crach: { r: 18, hp: 3, v: 0.85 }, mito: { r: 13, hp: 1, v: 0.6 }, elec: { r: 16, hp: 2, v: 0.66 }, squame: { r: 14, hp: 1, v: 0.6 }, bulle: { r: 18, hp: 1, v: 0.6 },
    or: { r: 13, hp: 1, v: 0 }, glace: { r: 24, hp: 4, v: 0 }, peluche: { r: 50, hp: 1, v: 0 }, nodule: { r: 24, hp: 1, v: 0 }, noyau: { r: 38, hp: 1, v: 0 },
  };
  const DECOR = { or: 1, glace: 1, peluche: 1, nodule: 1, noyau: 1 };                       // ne comptent pas dans le nettoyage d'une vague
  // Les fioles : ce qu'elles changent.
  const ARMES = { triple: "Trois voies", jet: "Jet continu", binome: "Binôme", filtre: "Filtre 0,22", froid: "Chaîne du froid" };

  /* ----- Les vagues : [instant, espèce, formation, nombre, réglages] -----
     pluie : au hasard, une à une ; file : toutes sur le même serpentin ; vol : en V ; rang : de front ; pince : par les deux bords ; ronde : un cercle qui tourne ; porte : par les portes de côté. */
  const LIEUX = ["hotte", "sas", "poudres", "froid", "laverie", "nuit", "quai", "lame", "toit", "filtre"];
  const N0 = [
    { lieu: "hotte", titre: "La hotte du matin", objectif: "Nettoyer 4 vagues avant qu'elles ne passent", v: 92, vies: 7, fioles: [], vagues: [
      [[0, "pous", "pluie", 6, { d: 0.95 }]],
      [[0, "fibre", "file", 5, { amp: 62, d: 0.55 }], [4.6, "pous", "pluie", 3, { d: 0.8 }]],
      [[0, "pous", "vol", 5, {}], [3.6, "fibre", "pluie", 4, { d: 0.9 }], [4, "or"]],
      [[0, "pous", "pince", 6, { d: 0.75 }], [4.4, "fibre", "file", 5, { amp: 80, d: 0.5 }]]] },
    { lieu: "sas", titre: "Le sas des tenues", objectif: "Tenir 4 vagues, portes latérales comprises", nouveau: "Des fioles à attraper : elles changent l'aiguille", v: 98, vies: 7, fioles: ["triple", "triple"], vagues: [
      [[0, "fibre", "porte", 6, { d: 0.95 }]],
      [[0, "pous", "vol", 5, {}], [3, "fibre", "porte", 5, { d: 0.75 }]],
      [[0, "pous", "rang", 5, {}], [3.4, "fibre", "file", 6, { amp: 85, d: 0.48 }], [2, "or"]],
      [[0, "fibre", "porte", 6, { d: 0.7 }], [3.6, "pous", "pluie", 6, { d: 0.6 }]]] },
    { lieu: "poudres", titre: "La réserve des poudres", objectif: "Venir à bout de 4 vagues de grumeaux", nouveau: "Les grumeaux se brisent en miettes", v: 98, vies: 7, fioles: ["triple", "froid"], vagues: [
      [[0, "grum", "pluie", 4, { d: 1.7 }]],
      [[0, "pous", "file", 6, { amp: 70, d: 0.48 }], [3.4, "grum", "pince", 2, { d: 1.2 }]],
      [[0, "grum", "rang", 3, {}], [4.4, "fibre", "porte", 5, { d: 0.7 }], [3, "or"]],
      [[0, "grum", "pluie", 4, { d: 1.35 }], [3, "pous", "vol", 5, {}]]] },
    { lieu: "froid", titre: "La chambre froide", objectif: "Percer 4 vagues de spores cuirassées", nouveau: "Cuirasses : ne tirez utile qu'ouvertes", v: 102, vies: 7, fioles: ["jet", "triple"], glace: 2, vagues: [
      [[0, "spore", "pluie", 3, { d: 1.9 }], [1, "pous", "pluie", 4, { d: 1.2 }]],
      [[0, "fibre", "file", 6, { amp: 90, d: 0.46 }], [2.4, "spore", "pince", 2, { d: 0.9 }]],
      [[0, "spore", "rang", 3, {}], [3.6, "pous", "vol", 5, {}], [1, "or"]],
      [[0, "grum", "pluie", 2, { d: 1.6 }], [2, "spore", "pluie", 3, { d: 1.4 }], [3, "pous", "pluie", 4, { d: 1 }]]] },
    { lieu: "laverie", titre: "Le Pelucheux de la laverie", objectif: "Dévider le patron ; son bouton compte triple", nouveau: "Premier patron : visez le bouton doré", v: 100, vies: 7, fioles: ["triple", "jet", "froid"], patron: "peluche", hp: 250 },
    { lieu: "nuit", titre: "Coupure de courant", objectif: "Traverser 4 vagues à la lampe frontale", nouveau: "Des furtives : suivez leur ombre au sol", v: 104, vies: 7, fioles: ["binome", "jet"], vagues: [
      [[0, "furt", "pluie", 5, { d: 1.35 }]],
      [[0, "pous", "ronde", 6, {}], [3.8, "furt", "pluie", 4, { d: 1.1 }]],
      [[0, "fibre", "porte", 6, { d: 0.65 }], [3, "furt", "pince", 4, { d: 0.9 }], [2, "or"]],
      [[0, "spore", "pluie", 2, { d: 2 }], [1, "furt", "pluie", 5, { d: 1.05 }], [5, "pous", "vol", 5, {}]]] },
    { lieu: "quai", titre: "Le quai au couchant", objectif: "Résister à 4 vagues, vent de travers", nouveau: "Le vent dévie tout, les cracheurs visent", v: 106, vies: 7, fioles: ["filtre", "binome"], vent: 1, vagues: [
      [[0, "crach", "pluie", 2, { d: 2.4 }], [0.6, "pous", "pluie", 5, { d: 0.95 }]],
      [[0, "grum", "pince", 2, { d: 1 }], [2, "fibre", "file", 6, { amp: 80, d: 0.45 }], [3, "crach", "pluie", 1, {}]],
      [[0, "crach", "rang", 3, {}], [4, "pous", "vol", 5, {}], [3, "or"]],
      [[0, "spore", "pluie", 2, { d: 1.6 }], [1.5, "crach", "pince", 2, { d: 1 }], [4, "pous", "ronde", 6, {}]]] },
    { lieu: "lame", titre: "Sous le microscope", objectif: "Contenir 4 vagues avant la division", nouveau: "Les cellules se divisent, les chargées dévient", v: 104, vies: 7, fioles: ["jet", "froid"], vagues: [
      [[0, "mito", "pluie", 4, { d: 1.3 }]],
      [[0, "elec", "pince", 2, { d: 1.2 }], [1.2, "pous", "pluie", 6, { d: 0.75 }]],
      [[0, "mito", "rang", 3, {}], [3.4, "furt", "pluie", 4, { d: 0.9 }], [2, "or"]],
      [[0, "elec", "pluie", 2, { d: 1.7 }], [1, "mito", "pluie", 3, { d: 1.4 }], [4.6, "fibre", "file", 6, { amp: 90, d: 0.42 }]]] },
    { lieu: "toit", titre: "La centrale d'air", objectif: "Tenir 4 vagues derrière le rideau à lanières", nouveau: "Lanières, squames en piqué, bulles en chaîne", v: 108, vies: 7, fioles: ["binome", "triple", "filtre"], pales: 1, vagues: [
      [[0, "squame", "pluie", 5, { d: 1.2 }]],
      [[0, "bulle", "rang", 3, {}], [0.7, "pous", "vol", 7, {}], [4.4, "squame", "pince", 2, { d: 0.8 }]],
      [[0, "crach", "pince", 2, { d: 0.8 }], [2, "bulle", "pluie", 3, { d: 1.2 }], [2.6, "fibre", "pluie", 6, { d: 0.6 }], [3, "or"]],
      [[0, "grum", "pluie", 2, { d: 1.2 }], [1, "bulle", "pluie", 2, { d: 2 }], [2, "squame", "pluie", 5, { d: 0.9 }], [5, "spore", "pince", 2, { d: 0.8 }]]] },
    { lieu: "filtre", titre: "Sa Majesté Biofilm", objectif: "Percer les nodules, puis le noyau, puis le vrai", nouveau: "Patron final : seul le vrai porte une ombre", v: 104, vies: 8, fioles: ["triple", "binome", "filtre", "jet"], patron: "biofilm", hp: 165 },
  ];
  const DENS = [2.2, 2.5, 2.5, 2.4, 1, 3.4, 2.9, 3.5, 3.5, 1], VIT = [1.45, 1.7, 1.7, 1.63, 2.2, 2.42, 2.03, 2.45, 2.6, 2.45], PREC = [0.36, 0.38, 0.56, 0.58, 0.55, 0.52, 0.55, 0.4, 0.44, 0.36];   // effectif des vagues, allure de chute, part de gouttes utiles à partir de laquelle la précision paie
  const GARDES = ["Garde de nuit", "Garde prolongée", "Astreinte", "Alerte particules", "Contrôle inopiné"];
  function plan(n) {
    if (n < N0.length) return Object.assign({ n, intens: 1, dens: DENS[n], suite: n ? 2 : 0, prec: PREC[n] }, N0[n], { v: N0[n].v * VIT[n] });
    const h = graine(7919 * n + 11), m = n - 10, lieu = LIEUX[[5, 6, 3, 8, 4, 7, 1, 2, 0, 9][m % 10]], f = 1 + 0.05 * (m + 1);
    const base = { n, lieu, intens: f, dens: 2.3 * f, suite: 3, prec: 0.56, v: 196 + 4 * m + ([16, -16, -20][m] || 0), vies: 7, vent: lieu === "quai" ? 0.6 : 0, pales: lieu === "toit" ? 1 : 0, glace: lieu === "froid" ? 1 : 0 };
    if (m % 5 === 4) { const fin = m % 10 === 9; return Object.assign(base, { titre: fin ? "Biofilm, le retour" : "Le Pelucheux, cycle long", objectif: fin ? "Percer nodules, noyau et vrai, en plus coriace" : "Dévider un patron plus épais", nouveau: "Le patron revient, plus coriace", patron: fin ? "biofilm" : "peluche", hp: Math.round((fin ? 190 : 280) * f), fioles: ["triple", "binome", "jet", "filtre"] }); }
    const lourds = ["grum", "spore", "crach", "furt", "mito", "elec", "squame", "bulle"], F1 = ["pluie", "pince", "rang"], F2 = ["file", "vol", "ronde", "porte", "pluie"], tire = L => L[Math.floor(h() * L.length)], vagues = [], vus = lourds.slice();
    for (let i = 0; i < 4; i++) { const a = vus.splice(Math.floor(h() * vus.length), 1)[0], b = tire(lourds), k = Math.round((2 + i * 0.5) * f); vagues.push([[0, a, tire(F1), Math.min(5, k), { d: 1.45 / f }], [2, h() < 0.5 ? "pous" : "fibre", tire(F2), Math.min(7, Math.round(4.6 * f)), { d: 0.55, amp: 85 }], [4.2, b, "pluie", 2, { d: 1.2 }]]); if (i === 2) vagues[i].push([2, "or"]); }
    return Object.assign(base, { titre: GARDES[m % 5] + " n° " + (m + 1), objectif: "Nettoyer 4 vagues mêlées, sans répit", vagues, fioles: [tire(["triple", "jet"]), tire(["binome", "froid", "filtre"])] }, m === 0 ? { nouveau: "Tout se mélange : lisez la vague avant de tirer" } : {});
  }
  const niveau = n => { const p = plan(n), v = { titre: p.titre, objectif: p.objectif }; if (p.nouveau) v.nouveau = p.nouveau; return v; };

  const effectif = (f, nb, dens) => f === "rang" || f === "vol" ? nb : f === "ronde" ? Math.min(10, Math.round(nb * dens)) : Math.round(nb * dens);
  function deplier(vague, h, dens) {                                                  // une vague devient une liste d'arrivées datées
    const L = [], mir = h() < 0.5 ? -1 : 1;
    for (const [t0, e, f = "or", nb0 = 1, o = {}] of vague) {
      const d = (o.d || 0.7) / dens * 1.35, nb = effectif(f, nb0, dens);
      if (e === "or") { L.push({ t: t0, e, x0: -190 * mir, z: 430 + h() * 60, sens: mir }); continue; }
      const xc = (h() - 0.5) * 80, ph = h() * 6.28, amp = o.amp || 0; let der = null;
      for (let i = 0; i < nb; i++) {
        const u = nb > 1 ? i / (nb - 1) * 2 - 1 : 0;
        if (f === "file") L.push({ t: t0 + i * d, e, x0: xc * 0.6, amp, ph, lon: 95 });
        else if (f === "vol") L.push({ t: t0 + Math.abs(u) * 0.62 * (nb - 1) / 4, e, x0: xc * 0.5 + u * 92, amp: 0 });
        else if (f === "rang") L.push({ t: t0, e, x0: u * 105, amp: 12, ph: ph, lon: 60 });
        else if (f === "pince") L.push({ t: t0 + Math.floor(i / 2) * d, e, x0: (i % 2 ? -1 : 1) * mir * 112, amp: 18, ph: i % 2 ? ph : ph + 3.14, lon: 80 });
        else if (f === "ronde") L.push({ t: t0, e, x0: xc * 0.5, ronde: 66, ph: i * 6.283 / nb, sens: mir });
        else if (f === "porte") { const c = (i % 2 ? -1 : 1) * mir; L.push({ t: t0 + i * d, e, x0: c * (20 + h() * 95), amp: 14, ph: h() * 6.28, lon: 70, porte: c, z: 380 + h() * 130 }); }
        else { let x; do x = (h() - 0.5) * 2 * (XM - 22); while (der !== null && (Math.abs(x - der) < 38 || Math.abs(x - der) > 200)); der = x; L.push({ t: t0 + i * d + h() * 0.25, e, x0: x, amp: 10 + h() * 22, ph: h() * 6.28, lon: 52 + h() * 30 }); }
      }
    }
    return L.sort((a, b) => a.t - b.t);
  }

  function creer(p, seed, reserve) {
    const h = graine(seed), s = { p, h, t: 0, x: 0, cible: 0, sens: 0, recharge: 0.4, vol: REG.volume, gouttes: 0, utiles: 0, tirs: [], E: [], crachats: [], fioles: [], evts: [], ondes: [], vies: p.vies + Math.min(2, reserve || 0), viesMax: p.vies, filtre: 0, serie: 0, record: 0, jauge: 0, flux: 0, nFlux: 0,
      arme: null, reste: 0, froid: 0, vague: -1, attente: 0.9, file: [], tv: 0, fuiteVague: [], soldes: [], lots: 0, tues: 0, total: 0, bonus: 0, sorties: 0, prochaineFiole: 7, iFiole: 0, vent: 0, tVent: 0, pale: 0, coulees: [], patron: null, fini: false, reussi: false, fuites: 0, secours: 0, id: 0,
      st: { neutral: 0, fioles: 0, lots: 0, patrons: 0, chaine: 0 } };
    s.lots0 = p.vagues ? p.vagues.length : 0;
    if (p.vagues) for (const v of p.vagues) for (const g of v) if (g[1] !== "or") s.total += effectif(g[2], g[3] || 1, p.dens);
    if (p.glace) for (let i = 0; i < p.glace; i++) naitre(s, "glace", { x0: (i ? 1 : -1) * (45 + h() * 45), z: 250 + h() * 90 });
    return s;
  }
  function naitre(s, e, o) {
    const q = ESP[e], v = { id: ++s.id, e, r: q.r, hp: q.hp, hp0: q.hp, z: Z, x: 0, x0: 0, amp: 0, ph: 0, lon: 70, v: q.v * s.p.v, t: 0, age: 0, choc: 9, dx: 0 };
    Object.assign(v, o); v.t = 0; v.x = v.porte ? v.porte * 186 : v.x0;
    if (e === "spore") v.cyc = s.h() * 2.4; if (e === "furt") { v.saut = 0.9 + s.h() * 0.6; v.cx = v.x0; } if (e === "crach") { v.zone = 330 + s.h() * 110; v.tir = 1.5 + s.h(); v.coups = 0; v.sens = s.h() < 0.5 ? -1 : 1; } if (e === "mito") { v.div = 2.6 + s.h() * 0.8; v.gen = v.gen || 0; } if (e === "squame") v.etat = 0;
    s.E.push(v); return v;
  }
  const evt = (s, k, x, z, o) => s.evts.push(Object.assign({ k, x, z }, o));
  // Les points : la moitié de la valeur vient de la distance (toucher loin), l'autre de la série. Le reste : gouttes bien placées, lots complets, chaînes, protections gardées.
  const BO = { unite: 680, lot: 330, vies: 330, or: 60, chaine: 12, serie: 100, precision: 400 };
  const loin = z => borne((z - 300) / 270, 0, 1);
  const gagner = (s, z, poids) => { const u = loin(z), q = 0.5 * u + 0.5 * Math.min(1, (s.serie - 1) / BO.serie); s.bonus += BO.unite * q * poids; return q; };
  const coef = s => 1 + s.p.n / 2;
  const score = s => { const av = s.reussi ? 1 : s.avMax = Math.max(s.avMax || 0, Math.min(1, avance(s))); return Math.min(3000 * coef(s), Math.floor(coef(s) * (1000 * av + Math.min(2000, s.reussi ? s.bonus : 0.8 * s.bonus)) / 10) * 10); };
  const avance = s => s.p.patron ? (s.patron ? borne(1 - s.patron.pv / s.patron.pv0, 0, 1) : 0) : s.tues / Math.max(1, s.total);
  const ouverte = e => e.cyc % 2.5 > 1.15;                                      // la cuirasse d'une spore : fermée 1,15 s, ouverte 1,35 s

  function toucher(s, e, dg, x, cause) {                                       // rend true si la goutte est absorbée
    if (e.mort) return false;
    if (e.e === "spore" && !ouverte(e) && cause !== "flux" && cause !== "bulle") { e.choc = 0; s.utiles += 0.5; evt(s, "cling", e.x, e.z); return true; }
    if (e.e === "nodule" && !e.ouvert) { e.choc = 0; evt(s, "cling", e.x, e.z); return true; }
    if (e.e === "glace") { if (cause === "goutte") { s.vol = Math.min(REG.volume, s.vol + 1); s.utiles += 0.7; } e.hp -= dg; e.choc = 0; evt(s, "glace", e.x, e.z); if (e.hp <= 0) { e.mort = true; evt(s, "brise", e.x, e.z); } return true; }
    if (e.patron) return frapper(s, e, dg, x, cause);
    e.hp -= dg; e.choc = 0; if (cause === "goutte") { s.vol = Math.min(REG.volume, s.vol + REG.rend); s.utiles++; }
    if (e.hp > 0) { evt(s, "touche", e.x, e.z, { e: e.e }); return true; }
    abattre(s, e, cause); return true;
  }
  const p10 = s => s.p.n > 5 ? 11 : 13;                                       // touches entre deux fioles
  function abattre(s, e, cause) {
    e.mort = true;
    if (e.e === "or") { s.bonus += BO.or; s.st.neutral++; evt(s, "or", e.x, e.z); return; }
    s.serie++; s.record = Math.max(s.record, s.serie); s.st.neutral++; s.jauge = Math.min(REG.plein, s.jauge + (cause === "flux" ? 0 : 1));
    const minus = e.e === "miette" || e.fils || s.p.patron, q = gagner(s, e.z, minus ? 0.25 / Math.max(20, s.total || 30) : 1 / s.total); if (!minus) s.tues++;
    evt(s, "mort", e.x, e.z, { e: e.e, r: e.r, serie: s.serie, loin: loin(e.z) > 0.8, q, cause });
    if (e.e === "grum") { const n = s.p.n > 9 ? 3 : 2; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0; naitre(s, "miette", { x0: borne(e.x + u * 34, -XM + 12, XM - 12), xd: e.x, z: e.z + 6, amp: 8, ph: i * 2, lon: 40, w: e.w }); } }
    if (e.e === "bulle") { let n = 0; s.ondes.push({ x: e.x, z: e.z, t: 0 }); for (const o of s.E) if (!o.mort && o !== e && !DECOR[o.e] && Math.hypot(o.x - e.x, o.z - e.z) < 92) { n++; toucher(s, o, 2, o.x, "bulle"); } if (n) { s.bonus += BO.chaine * n; s.st.chaine = Math.max(s.st.chaine, n); evt(s, "chaine", e.x, e.z, { n }); } }
    if (--s.prochaineFiole <= 0 && !s.fioles.length && s.p.fioles.length) { s.fioles.push({ x: borne(e.x, -XM + 14, XM - 14), z: e.z, a: s.p.fioles[s.iFiole++ % s.p.fioles.length], t: 0 }); s.prochaineFiole = p10(s); }
  }
  function perdre(s, x, z, quoi, w, q) {
    if (s.fini) return;
    if (s.filtre > 0) { s.filtre--; evt(s, "filtre", x, z); return; }
    s.vies--; s.fuites++; if (w !== undefined) s.fuiteVague[w] = 1; const av = s.serie; s.serie = 0; evt(s, quoi || "fuite", x, z, { serie: av, q });
    if (s.vies <= 0) { s.vies = 0; s.fini = true; s.reussi = false; }
  }
  function flux(s) {                                                             // le coup de flux : une nappe d'air propre part du rail
    if (s.fini || s.flux > 0 || s.jauge < REG.plein) return false;
    s.jauge = 0; s.flux = 0.75; s.nFlux = 0; evt(s, "flux", s.x, 0); return true;
  }

  /* ----- Les patrons ----- */
  function frapper(s, e, dg, x, cause) {
    const P = s.patron; if (e.voile > 0) return true; let k = dg, bon = false;
    if (e.e === "peluche") { const bx = e.x + e.bx; bon = cause !== "flux" && Math.abs(x - bx) < 14; k = cause === "flux" ? 5 : bon ? 3 * dg : dg; if (e.roule) k *= 1.5; }
    else if (e.e === "nodule") { bon = true; k = 2.6 * dg; }
    else if (e.faux) { e.mort = true; evt(s, "leurre", e.x, e.z); s.crachats.push(viser(s, e.x, e.z, 0, 210)); s.serie = 0; return true; }
    else { bon = Math.abs(x - e.x) < 12; k = bon ? 1.8 * dg : dg; }
    if (cause === "goutte") { s.vol = Math.min(REG.volume, s.vol + REG.rend); s.utiles++; } e.choc = 0; e.pv -= k; P.pv -= k; s.serie += bon ? 1 : 0; s.record = Math.max(s.record, s.serie); s.touchesP = (s.touchesP || 0) + 1; if (s.touchesP % 3 === 0) s.jauge = Math.min(REG.plein, s.jauge + 1);
    s.bonus += BO.unite * (0.12 + (bon ? 0.42 : 0) + 0.42 * Math.min(1, s.serie / BO.serie)) * k / P.pv0;
    evt(s, bon ? "pile" : "touche", x, e.z - e.r * 0.6, { e: e.e });
    if (s.touchesP % 26 === 0 && !s.fioles.length) s.fioles.push({ x: borne(e.x, -XM + 14, XM - 14), z: e.z - 40, a: s.p.fioles[s.iFiole++ % s.p.fioles.length], t: 0 });
    if (e.pv <= 0) { e.mort = true; evt(s, "mort", e.x, e.z, { e: e.e, r: e.r, serie: s.serie }); }
    return true;
  }
  const viser = (s, x, z, ecart, v) => { const d = Math.max(60, z), a = Math.atan2(s.x - x, d) + ecart; return { x, z, vx: Math.sin(a) * v, vz: -Math.cos(a) * v, t: 0 }; };
  function patron(s, dt) {
    const p = s.p, f = p.intens;
    if (!s.patron) {
      s.patron = { nom: p.patron, pv: p.hp, pv0: p.hp, t: 0, phase: 0, tp: 0, naissance: 1.6, roul: 6, coulee: 4 };
      if (p.patron === "peluche") { const e = naitre(s, "peluche", { x0: 0, z: Z + 40, patron: 1, bx: 0, a: 0 }); e.pv = p.hp; e.entree = 1; }
      evt(s, "patron", 0, 430);
    }
    const P = s.patron; P.t += dt; P.tp += dt; P.naissance -= dt;
    const petits = s.E.filter(e => !e.patron && !DECOR[e.e]).length;
    if (p.patron === "peluche") {
      const e = s.E.find(e => e.e === "peluche"); if (!e) { if (!petits || P.pv <= 0) return gagne(s); return; }
      const rage = e.pv < P.pv0 * 0.35, usure = 0.62 + 0.38 * Math.max(0, e.pv) / P.pv0; e.r = 50 * usure; e.a += dt * (e.roule ? 7 : rage ? 1.6 : 1); e.bx = Math.sin(P.t * (rage ? 1.7 : 1.15)) * e.r * 0.62;
      if (e.entree) { e.z -= 120 * dt; if (e.z <= 440) e.entree = 0; return; }
      if (e.roule) { e.tr += dt; if (e.tr < 0.8) e.x += Math.sin(e.tr * 60) * 0.9; else if (e.tr < 2) { const u = (e.tr - 0.8) / 1.2; e.z = 440 - 385 * Math.sin(u * Math.PI / 2); if (e.z < 95 && !e.heurt && Math.abs(e.x - s.x) < e.r * 0.8 + 12) { e.heurt = 1; perdre(s, s.x, 0, "eclabousse"); } e.x += (e.vers - e.x) * dt * 3; } else if (!e.lache) { e.lache = 1; for (let i = -1; i < 2; i++) naitre(s, i ? "fibre" : "pous", { x0: borne(e.x + i * 52, -130, 130), xd: e.x, z: e.z + 70, amp: 8, ph: 0, fils: 1 }); evt(s, "secoue", e.x, e.z); } else if (e.tr < 4) e.z += (440 - e.z) * dt * 1.8; else { e.roule = 0; e.lache = 0; P.roul = 6.5 / f; P.dx = Math.asin(borne(e.x / 100, -1, 1)); P.t0 = P.t; } }
      else { e.z += (440 - e.z) * dt * 2; e.x = 100 * Math.sin((P.t - (P.t0 || 1.6)) * (rage ? 1.05 : 0.75) + (P.dx || 0)); P.roul -= dt; if (P.roul <= 0) { e.roule = 1; e.tr = 0; e.heurt = 0; e.vers = borne(s.x, -120, 120); evt(s, "alerte", e.x, e.z); } }
      if (P.naissance <= 0 && !e.roule && petits < 10) { P.naissance = (rage ? 0.8 : 1.02) / f; naitre(s, s.h() < 0.6 ? "fibre" : "pous", { x0: borne(e.x + (s.h() - 0.5) * 150, -128, 128), xd: e.x, z: e.z - 20, amp: 16 + s.h() * 20, ph: s.h() * 6, fils: 1 }); }
      return;
    }
    // Sa Majesté Biofilm : quatre nodules, puis le noyau, puis trois noyaux dont un seul porte une ombre.
    const N = s.E.filter(e => e.e === "nodule"), K = s.E.filter(e => e.e === "noyau");
    if (P.phase === 0) { P.phase = 1; P.tp = 0; for (let i = 0; i < 4; i++) { const e = naitre(s, "nodule", { x0: -108 + i * 72, z: 492 + (i % 3 ? 0 : 22), patron: 1, rang: i, ouvert: 0 }); e.pv = P.pv0 * 0.1; } P.pv = P.pv0; return; }
    if (P.phase === 1) {
      if (!N.length) { P.phase = 2; P.tp = 0; P.pv = P.pv0 * 0.6; const e = naitre(s, "noyau", { x0: 0, z: Z + 30, patron: 1 }); e.pv = P.pv0 * 0.36; e.voile = 1.4; evt(s, "patron", 0, 430); return; }
      const c = P.tp % 2.3; if (c < dt || P.actif === undefined || !N.includes(P.actif)) { let q = N[Math.floor(s.h() * N.length)]; if (N.length > 1 && q === P.actif) q = N[(N.indexOf(q) + 1) % N.length]; P.actif = q; P.tp = Math.floor(P.tp / 2.3) * 2.3 + 0.001; }
      for (const e of N) e.ouvert = e === P.actif && P.tp % 2.3 > 0.35 ? 1 : 0;
    }
    if (P.phase === 2) {
      const e = K[0]; if (!e) { P.phase = 3; P.tp = 0; P.pv = P.pv0 * 0.24; P.melange = 0; return trio(s, P); }
      if (e.voile > 0) { e.voile -= dt; e.z += (430 - e.z) * dt * 3; } else { const u = P.tp - 1.4; e.x = 98 * Math.sin(u * 0.85); e.z = 430 + 42 * Math.sin(u * 1.7); }
      P.eventail = (P.eventail === undefined ? 2.6 : P.eventail) - dt; if (P.eventail < 0.5 && !e.gonfle) e.gonfle = 1; if (P.eventail <= 0) { e.gonfle = 0; P.eventail = 2.9 / f; for (const a of [-0.34, 0, 0.34]) s.crachats.push(viser(s, e.x, e.z - 20, a, 205)); evt(s, "crache", e.x, e.z); }
    }
    if (P.phase === 3) {
      const V = K.find(e => !e.faux); if (!V) { P.pv = 0; if (!petits) return gagne(s); return; }
      P.melange -= dt; for (const e of K) { e.x0 += (e.but - e.x0) * dt * 3.2; e.x = e.x0 + Math.sin(P.t * 1.3 + e.rang * 2) * 12; e.z += (e.bz - e.z) * dt * 3; if (e.voile > 0) e.voile -= dt; }
      if (P.melange <= 0) trio(s, P);
    }
    if (P.phase < 3 || P.tp > 2) {
      P.coulee -= dt; if (P.coulee <= 0) { P.coulee = (P.phase === 1 ? 4.2 : 5.2) / f; s.coulees.push({ x: borne(s.x + (s.h() - 0.5) * 50, -118, 118), t: 0, l: 27 }); evt(s, "alerte", s.x, 300); }
      if (P.naissance <= 0 && petits < 6) { P.naissance = (P.phase === 1 ? 1.7 : 2.2) / f; const q = P.phase === 1 ? (s.h() < 0.7 ? "pous" : "fibre") : P.phase === 2 ? (s.h() < 0.5 ? "mito" : "pous") : "fibre"; naitre(s, q, { x0: (s.h() - 0.5) * 250, amp: 18, ph: s.h() * 6, z: 540, fils: 1, gen: 1 }); }
    }
  }
  function trio(s, P) {                                                          // les trois noyaux échangent leurs places
    let K = s.E.filter(e => e.e === "noyau" && !e.mort), V = K.find(e => !e.faux); const pv = V ? V.pv : P.pv0 * 0.24;
    if (!V) V = naitre(s, "noyau", { x0: 0, z: 430, patron: 1 }); V.pv = pv; V.r = 28;
    for (let i = K.filter(e => e.faux).length; i < 2; i++) { const e = naitre(s, "noyau", { x0: V.x, z: V.z, patron: 1, faux: 1 }); e.r = 28; e.pv = 1; }
    K = s.E.filter(e => e.e === "noyau" && !e.mort); const pl = [-96, 0, 96], d = Math.floor(s.h() * 3), m = s.h() < 0.5 ? 1 : 2;
    K.forEach((e, i) => { e.rang = i; e.but = pl[(d + i * m) % 3]; e.bz = 400 + s.h() * 70; e.voile = 0.75; }); P.melange = 5.2; evt(s, "melange", 0, 430);
  }
  const precision = s => s.utiles / Math.max(1, s.gouttes);
  function gagne(s) { if (s.fini) return; if (s.p.patron) { s.patron.pv = 0; s.st.patrons++; } s.bonus += BO.vies * borne(1 - s.fuites / 4, 0, 1) + BO.precision * borne((precision(s) - s.p.prec) / 0.3, 0, 1); s.reussi = true; s.fini = true; evt(s, "gagne", 0, 300); }

  /* ----- Un pas de temps fixe ----- */
  const paleOuverte = (s, x) => { const u = ((x / 88 + s.pale) % 1 + 1) % 1; return u > 0.36; };   // une pale couvre 36 % de chaque tranche de 88 unités, et défile
  function pas(s) {
    if (s.fini) return; const dt = PAS, p = s.p; s.t += dt;
    if (s.froid > 0) s.froid -= dt; const de = s.froid > 0 ? dt * 0.45 : dt;
    // La seringue.
    const vm = REG.vs * (s.arme === "jet" ? 0.5 : 1) * dt; if (s.sens) s.cible = borne(s.x + s.sens * 90, -XM, XM); s.x += borne(s.cible - s.x, -vm, vm); s.x = borne(s.x, -XM, XM);
    if (s.arme && (s.reste -= dt) <= 0) { s.arme = null; evt(s, "vide", s.x, 0); }
    // Le vent du quai : il tourne lentement, les gouttes et les particules le subissent.
    if (p.vent) { s.tVent += dt; s.vent = 46 * Math.sin(s.tVent * 0.42 + 0.6) * p.vent; } if (p.pales) s.pale += de * 0.42;
    // Le tir : seulement s'il y a une cible sur le terrain, et tant que la seringue contient de quoi.
    s.recharge -= dt; s.vol = Math.min(REG.volume, s.vol + REG.aspire * dt); const cible = s.E.some(e => e.e !== "glace" && !(e.voile > 0)); const bouches = s.arme === "binome" ? [s.x, -s.x] : [s.x];
    if (s.arme === "jet") { if (s.recharge <= 0) { s.recharge = 0.13; s.jetZ = Z; const L = s.E.filter(e => !e.mort && e.z > 20 && Math.abs(e.x - s.x) < e.r + 5).sort((a, b) => a.z - b.z); for (const e of L) { if (p.pales && e.z > 300 && !paleOuverte(s, s.x)) { s.jetZ = 300; break; } const ferme = e.e === "glace" || (e.e === "spore" && !ouverte(e)) || (e.e === "nodule" && !e.ouvert); toucher(s, e, 0.55, s.x, "jet"); if (ferme) { s.jetZ = e.z; break; } } } }
    else if (s.recharge <= 0 && cible && s.vol >= 1) { s.recharge = REG.cadence; s.vol -= 1; s.gouttes += s.arme === "triple" || s.arme === "binome" ? 1.4 : 1; for (const x of bouches) for (const v of s.arme === "triple" ? [-105, 0, 105] : [0]) s.tirs.push({ x, z: 40, vx: v, px: x }); evt(s, "tir", s.x, 40); }
    for (const t of s.tirs) {
      const z0 = t.z; t.z += REG.vg * dt; t.x += (t.vx + s.vent * 0.8) * dt; if (Math.abs(t.x) > 170 || t.z > Z + 10) { t.mort = 1; continue; }
      if (p.pales && z0 < 300 && t.z >= 300 && !paleOuverte(s, t.x)) { t.mort = 1; evt(s, "pale", t.x, 300); continue; }
      let c = null; for (const e of s.E) {
        if (e.mort || (e.porte && e.t < 0.25)) continue;
        if (e.e === "elec" && t.z < e.z && e.z - t.z < 130) { const d = t.x - e.x, a = Math.abs(d); if (a > 9 && a < 66) t.vx += Math.sign(d) * 1500 * dt * (1 - a / 66); }
        if (Math.abs(e.z - t.z) < e.r + REG.pg && Math.hypot(t.x - e.x, t.z - e.z) < e.r + REG.pg && (!c || e.z < c.z)) c = e;
      }
      if (c && toucher(s, c, 1, t.x, "goutte")) t.mort = 1;
    }
    // Le coup de flux : la nappe balaie le terrain, blesse et repousse.
    if (s.flux > 0) { const z0 = (0.75 - s.flux) / 0.75 * (Z + 40); s.flux -= dt; const z1 = (0.75 - s.flux) / 0.75 * (Z + 40); for (const e of s.E) if (!e.mort && e.z >= z0 - 1 && e.z < z1 && e.e !== "or") { const v = s.E.length; toucher(s, e, 1, e.x, "flux"); if (e.mort) s.nFlux++; else if (!e.patron && e.e !== "glace") { e.z = Math.min(Z - 20, e.z + REG.recul); e.pousse = 1; } } s.crachats = s.crachats.filter(c => c.z > z1); if (s.flux <= 0 && s.nFlux >= 4) { s.bonus += 12 * s.nFlux; evt(s, "balaye", 0, 300, { n: s.nFlux }); } }
    // Les contaminants.
    for (const e of s.E) {
      if (e.mort) continue; e.t += de; e.age += dt; e.choc += dt;
      if (e.patron) continue;
      if (e.e === "or") { e.x += e.sens * 118 * de; e.z += Math.sin(e.t * 5) * 0.4; if (Math.abs(e.x) > 195) { e.mort = true; e.parti = 1; } continue; }
      if (e.e === "glace") continue;
      const y = Z - e.z; let vz = e.v, x;
      if (e.xd !== undefined) { const u = Math.min(1, e.t / 0.55); x = e.xd + (e.x0 - e.xd) * (1 - (1 - u) * (1 - u)); if (u >= 1) delete e.xd; }
      else if (e.porte) { const u = Math.min(1, e.t / 1.3), k = u * u * (3 - 2 * u); x = e.porte * 186 + (e.x0 - e.porte * 186) * k; vz *= 0.25 + 0.75 * u; if (u >= 1) { e.porte = 0; e.ph = -y / e.lon; } }
      else if (e.ronde) { x = e.x0 + Math.cos(e.ph + e.t * 1.5 * e.sens) * e.ronde; e.dz = Math.sin(e.ph + e.t * 1.5 * e.sens) * e.ronde * 0.8; }
      else x = e.x0 + Math.sin(e.ph + y / e.lon) * e.amp;
      if (e.e === "furt") { e.saut -= de; if (e.saut <= 0) { e.saut = 1.15 + s.h() * 0.5; e.cx = borne(e.x0 + (s.h() < 0.5 ? -1 : 1) * (52 + s.h() * 40), -128, 128); evt(s, "saut", e.x, e.z); } e.x0 += (e.cx - e.x0) * Math.min(1, de * 7); }
      if (e.e === "crach") {
        if (e.z <= e.zone && e.coups < 3) { vz = 0; const pres = s.E.find(o => o !== e && o.e === "crach" && !o.mort && Math.abs(o.x - e.x) < 44 && Math.abs(o.z - e.z) < 60); if (pres) e.sens = e.x > pres.x || (e.x === pres.x && e.id > pres.id) ? 1 : -1; e.x0 = borne(e.x0 + e.sens * 46 * de, -122, 122); if (Math.abs(e.x0) >= 122) e.sens = -Math.sign(e.x0); e.tir -= de; e.gonfle = e.tir < 0.5 ? 1 - e.tir / 0.5 : 0; if (e.tir <= 0) { e.tir = 1.9; e.coups++; e.gonfle = 0; s.crachats.push(viser(s, e.x, e.z - 14, 0, 200)); evt(s, "crache", e.x, e.z); } } else if (e.coups >= 3) vz *= 1.25; }
      if (e.e === "spore") e.cyc += de;
      if (e.e === "mito") { e.div -= de; if (e.div <= 0 && e.gen < 2 && e.z > 90) { e.gen++; e.div = 3; const o = naitre(s, "mito", { x0: borne(e.x + 30, -132, 132), xd: e.x, z: e.z, amp: e.amp, ph: e.ph, lon: e.lon, gen: e.gen, fils: 1, w: e.w }); o.div = 3.2; e.xd = e.x; e.x0 = borne(e.x - 30, -132, 132); e.t = 0; evt(s, "divise", e.x, e.z); } }
      if (e.e === "squame") { if (e.etat === 0) { x = borne(e.x0 + Math.sin(e.t * 2.1 + e.ph) * 62, -136, 136); if (e.z < 330) { e.etat = 1; e.te = 0; e.xp = x; evt(s, "alerte1", x, e.z); } } else { e.te += de; if (e.te < 0.45) { vz = -20; x = e.xp; } else { if (e.etat === 1) { e.etat = 2; e.xv = s.x; } vz = p.v * 2.5; e.xp += borne(e.xv - e.xp, -150 * de, 150 * de); x = e.xp; } } }
      if (p.vent && !e.porte) e.x0 = borne(e.x0 + s.vent * 0.32 * de, -132, 132);
      e.z -= vz * de; if (e.dz !== undefined) { e.z += e.dz - (e.dzp || 0); e.dzp = e.dz; }
      e.dx = (borne(x, -164, 164) - e.x) / dt; e.x = e.porte ? x : borne(x, -XM + 4, XM - 4);
      if (e.z < -12) { e.mort = true; perdre(s, e.x, 0, "fuite", e.w, e.e); }
      if (e.age > 40) { e.mort = true; s.secours++; if (!e.fils && e.e !== "miette" && !p.patron) s.tues++; evt(s, "mort", e.x, e.z, { e: e.e, r: e.r, serie: 0 }); }      // garde-fou : rien ne traîne
    }
    for (const c of s.crachats) { c.t += dt; c.x += c.vx * de; c.z += c.vz * de; if (c.z < 14 && c.z > -14 && Math.abs(c.x - s.x) < REG.corps) { c.mort = 1; if (s.arme && s.arme !== "filtre") { s.arme = null; } perdre(s, s.x, 0, "eclabousse"); } if (c.z < -30 || Math.abs(c.x) > 172) c.mort = 1; }
    for (const c of s.coulees) { c.t += dt; if (c.t > 1.05 && !c.fait) { c.fait = 1; if (Math.abs(s.x - c.x) < c.l + 8) perdre(s, s.x, 0, "eclabousse"); evt(s, "coulee", c.x, 0); } }
    for (const f of s.fioles) { f.t += dt; f.z -= REG.chuteFiole * dt; if (f.z < 24 && Math.abs(f.x - s.x) < REG.prise) { f.mort = 1; prendre(s, f.a); } else if (f.z < -30) f.mort = 1; }
    for (const o of s.ondes) o.t += dt;
    s.tirs = s.tirs.filter(t => !t.mort); s.E = s.E.filter(e => !e.mort); s.crachats = s.crachats.filter(c => !c.mort); s.fioles = s.fioles.filter(f => !f.mort); s.ondes = s.ondes.filter(o => o.t < 0.5); s.coulees = s.coulees.filter(c => c.t < 1.6);
    if (s.fini) return;
    // Les vagues s'enchaînent dès que le terrain est propre.
    if (p.patron) { if ((s.attente -= dt) <= 0) patron(s, dt); return; }
    s.tv += dt; while (s.file.length && s.file[0].t <= s.tv) { const o = s.file.shift(); o.w = s.vague; naitre(s, o.e, o); }
    const reste = s.E.filter(e => !DECOR[e.e]);
    for (let w = 0; w <= s.vague; w++) if (!s.soldes[w] && (w < s.vague || !s.file.length) && !reste.some(e => e.w === w)) { s.soldes[w] = 1; if (!s.fuiteVague[w]) { s.lots++; s.st.lots++; s.bonus += BO.lot / s.lots0; evt(s, "lot", 0, 300, { n: w + 1 }); } }
    if (!s.file.length) {
      if (s.vague === s.lots0 - 1) { if (!reste.length) gagne(s); return; }
      if (reste.length <= p.suite) { if ((s.attente -= dt) <= 0) { s.attente = REG.pause; s.vague++; s.tv = 0; s.file = deplier(p.vagues[s.vague], s.h, p.dens); evt(s, "vague", 0, 300, { n: s.vague + 1 }); } }
    }
  }
  function prendre(s, a) { s.st.fioles++; s.vol = REG.volume; if (a === "filtre") s.filtre = 2; else if (a === "froid") s.froid = REG.duree - 2; else { s.arme = a; s.reste = REG.duree; } evt(s, "prise", s.x, 0, { a }); }
  const stats = s => ({ neutral: s.st.neutral, serie: s.record, lots: s.st.lots, fioles: s.st.fioles, chaine: s.st.chaine, patrons: s.st.patrons });
  const reserveApres = s => s.reussi ? Math.min(2, s.fuites === 0 ? 2 : s.fuites <= 2 ? 1 : 0) : 0;
  const detail = s => { const L = [pl(s.st.neutral, "neutralisée", "neutralisées"), "série de " + s.record]; if (s.p.patron) L.push(s.reussi ? "patron vaincu" : "patron entamé à " + Math.round(100 * avance(s)) + " %"); else L.push(pl(s.lots, "vague sans fuite", "vagues sans fuite") + " sur " + s.lots0); L.push(s.fuites ? pl(s.fuites, "fuite", "fuites") : "aucune fuite"); return L.join(", "); };
  const coeur = { Z, XM, PAS, REG, ESP, ARMES, DECOR, BO, plan, niveau, creer, pas, flux, score, avance, stats, detail, reserveApres, precision, ouverte, paleOuverte, prendre, naitre };

  PharmacoArcadeNiveaux.tir = {
    stats: [{ cle: "neutral", nom: "Particules neutralisées" }, { cle: "serie", nom: "Plus longue série", max: 1 }, { cle: "lots", nom: "Vagues sans fuite" }, { cle: "fioles", nom: "Fioles attrapées" }, { cle: "chaine", nom: "Plus grande réaction en chaîne", max: 1 }, { cle: "patrons", nom: "Patrons vaincus" }],
    niveau, _coeur: coeur,
  };
  if (typeof document === "undefined" || typeof PharmacoSocle === "undefined") return;

  /* ================= Dessin et commandes (navigateur seulement) ================= */
  const { W, monter, boucle, texte, vib, N, C, Y, O, P, V, G, R, B } = PharmacoSocle, H = 600;
  const ICI = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, ""), LOGO = new Image(); LOGO.src = ICI + "../../img/menu-pharmacogames.webp";     // sans l'image, un P
  const logoOk = () => LOGO.complete && LOGO.naturalWidth > 0;
  // La caméra : au-dessus du rail, penchée de 48 degrés. proj rend [x, y, échelle] à l'écran ; k vaut 1 sur le rail.
  const CA = Math.cos(0.8378), SA = Math.sin(0.8378), FO = 356, HC = 454, DC = 27, CY = 236, MX = 172, HV = 26;
  const proj = (x, h, z) => { const d = (z + DC) * CA - (h - HC) * SA, k = FO / d; return [180 + x * k, CY - ((h - HC) * CA + (z + DC) * SA) * k, k]; };
  const zSol = sy => { const q = (CY - sy) / FO; return (q * HC * SA + HC * CA) / (SA - q * CA) - DC; };
  const toile = (w, h) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const teinte = (c, f) => { const n = parseInt(c.slice(1), 16), q = v => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)))); return "rgb(" + q(n >> 16) + "," + q(n >> 8 & 255) + "," + q(n & 255) + ")"; };
  const rampe = (g, x0, y0, x1, y1, L) => { const q = g.createLinearGradient(x0, y0, x1, y1); L.forEach((c, i) => q.addColorStop(i / (L.length - 1), c)); return q; };
  const rond = (g, x, y, r0, r1, L) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); L.forEach((c, i) => q.addColorStop(i / (L.length - 1), c)); return q; };
  const rect = (g, x, y, w, h, c, r) => { g.fillStyle = c; if (r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); } else g.fillRect(x, y, w, h); };
  const disque = (g, x, y, r, c, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry || r, 0, 0, 6.3); g.fill(); };
  const poly = (g, L, c) => { if (c) g.fillStyle = c; g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (c) g.fill(); };
  const fil = (g, L, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = "round"; g.beginPath(); L.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); };

  /* ----- Les textures à plat des lieux. Sol : 344 de large, 660 de long (0 : le fond). Mur : 660 de long (0 : le fond), 400 de haut (400 : le sol). Fond : 344 sur 400. ----- */
  const h1 = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };                    // un hasard toujours le même, pour les décors
  const grain = (g, w, h, n, c) => { g.fillStyle = c; for (let i = 0; i < n; i++) g.fillRect(h1(i) * w, h1(i + 999) * h, 1 + h1(i + 55) * 2.4, 1); };
  const flacon = (g, x, y, w, h, c, bou) => { rect(g, x, y - h, w, h, rampe(g, x, 0, x + w, 0, [teinte(c, -0.35), teinte(c, 0.45), c, teinte(c, -0.5)]), 3); rect(g, x + w * 0.22, y - h - 6, w * 0.56, 8, bou || "#C9CCDA", 2); rect(g, x + 1, y - h * 0.62, w - 2, h * 0.34, "rgba(255,251,242,.92)"); g.fillStyle = "rgba(38,7,109,.55)"; g.fillRect(x + 3, y - h * 0.52, w * 0.5, 1.4); g.fillRect(x + 3, y - h * 0.42, w * 0.34, 1.4); rect(g, x + w * 0.16, y - h + 2, w * 0.13, h - 4, "rgba(255,255,255,.5)"); };
  const caisse = (g, x, y, w, h, c) => { rect(g, x, y - h, w, h, rampe(g, 0, y - h, 0, y, [teinte(c, 0.18), c, teinte(c, -0.28)])); g.fillStyle = "rgba(255,244,214,.5)"; g.fillRect(x + w * 0.42, y - h, w * 0.16, h); g.strokeStyle = "rgba(50,20,10,.45)"; g.lineWidth = 1.5; g.strokeRect(x, y - h, w, h); rect(g, x + 5, y - h * 0.5, w * 0.28, h * 0.3, "#FFFBF2"); };
  const etagere = (g, y, c) => { rect(g, 0, y, 660, 8, rampe(g, 0, y, 0, y + 8, [teinte(c, 0.35), c, teinte(c, -0.5)])); rect(g, 0, y + 8, 660, 16, rampe(g, 0, y + 8, 0, y + 24, ["rgba(0,0,20,.42)", "rgba(0,0,20,0)"])); };
  const carreaux = (g, w, h, p, joint, a, b) => { for (let x = 0; x < w; x += p) for (let y = 0; y < h; y += p) { const f = h1(x * 7 + y * 13); g.fillStyle = ((x + y) / p) % 2 < 1 ? a : b; g.fillRect(x, y, p, p); g.fillStyle = "rgba(255,255,255," + (0.05 + f * 0.1) + ")"; g.fillRect(x, y, p, p); } g.strokeStyle = joint; g.lineWidth = 1.6; g.beginPath(); for (let x = 0; x <= w; x += p) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 0; y <= h; y += p) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke(); };
  const jeton = (g, x, y, r) => { disque(g, x, y, r + 5, "rgba(10,0,40,.35)"); disque(g, x, y, r + 3, rampe(g, x - r, y - r, x + r, y + r, ["#FFF6CF", "#C9A53A", "#7A5A12"])); disque(g, x, y, r, C); if (logoOk()) g.drawImage(LOGO, x - r + 2, y - r + 2, 2 * r - 4, 2 * r - 4); else texte(g, "P", x, y + 2, r * 1.3, N); };

  const DECORS = {
    hotte: { air: "#DDF1FF", vif: "#4FA3E8", tir: "#3FB7FF", ombre: 0.4, poudre: "rgba(255,255,255,.7)",
      sol(g) { g.fillStyle = rampe(g, 0, 0, 0, 660, ["#B9CBE2", "#8198BE", "#5D73A0"]); g.fillRect(0, 0, 344, 660); for (let y = 0; y < 660; y += 3) { g.fillStyle = "rgba(255,255,255," + h1(y) * 0.12 + ")"; g.fillRect(0, y, 344, 1.3); } rect(g, 92, 0, 160, 660, rampe(g, 92, 0, 252, 0, ["#5FB59B", "#86D3BC", "#5AAE95"])); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 1.5; for (let y = 60; y < 660; y += 120) { g.beginPath(); g.moveTo(92, y); g.lineTo(252, y + 4); g.stroke(); } g.beginPath(); g.moveTo(172, 0); g.lineTo(170, 660); g.stroke(); g.fillStyle = "rgba(25,30,75,.6)"; for (const x of [14, 316]) for (let y = 8; y < 660; y += 11) for (let i = 0; i < 2; i++) g.fillRect(x + i * 8, y, 5, 6); },
      mur(g) { g.fillStyle = rampe(g, 0, 0, 0, 400, ["#7F97C4", "#A8BEE0", "#6C82B0"]); g.fillRect(0, 0, 660, 400); for (let x = 0; x < 660; x += 165) { rect(g, x + 8, 20, 150, 330, rampe(g, x, 20, x + 150, 350, ["rgba(225,242,255,.55)", "rgba(140,175,220,.25)", "rgba(215,235,255,.42)"]), 6); poly(g, [[x + 34, 24], [x + 72, 24], [x + 34, 340], [x + 14, 340]], "rgba(255,255,255,.28)"); rect(g, x, 0, 8, 400, rampe(g, x, 0, x + 8, 0, ["#E9F0FA", "#5A6C97"])); } rect(g, 0, 352, 660, 48, rampe(g, 0, 352, 0, 400, ["#D8E3F2", "#6F83AD"]));
        for (let i = 0; i < 9; i++) flacon(g, 30 + i * 72, 354, 22, 44 + (i % 3) * 12, ["#EC7739", "#8F78E0", "#3E9B76", "#D8402B"][i % 4]); },
      fond(g) { g.fillStyle = "#93A9CF"; g.fillRect(0, 0, 344, 400); rect(g, 20, 196, 304, 128, "#41558A", 6); for (let i = 0; i < 38; i++) { const x = 26 + i * 7.7; rect(g, x, 202, 7.7, 116, rampe(g, x, 0, x + 7.7, 0, ["#FFFFFF", "#CFE6FA", "#8FB4DA"])); } rect(g, 0, 340, 344, 60, rampe(g, 0, 340, 0, 400, ["#E6EEF9", "#7389B4"])); rect(g, 132, 326, 80, 24, C, 4); texte(g, "ZAC · ISO 5", 172, 338.5, 12, N); },
      feu(g) { nappe(g, [[-135, 210, 600], [135, 210, 600], [150, 0, 90], [-150, 0, 90]], "rgba(235,248,255,.34)"); } },
    sas: { air: "#FFF3D8", vif: "#2FB79A", tir: "#19B8D8", ombre: 0.38, poudre: "rgba(255,255,255,.6)",
      sol(g) { carreaux(g, 344, 660, 43, "rgba(20,60,70,.35)", "#5FA8A2", "#4A8E8E"); for (const y of [150, 440]) { for (let x = -40; x < 344; x += 44) poly(g, [[x, y + 26], [x + 22, y + 26], [x + 44, y], [x + 22, y]], "#F0C93C"); g.fillStyle = "rgba(20,20,40,.75)"; for (let x = -18; x < 344; x += 44) poly(g, [[x, y + 26], [x + 22, y + 26], [x + 44, y], [x + 22, y]], "rgba(30,24,50,.8)"); } },
      mur(g, c) { g.fillStyle = rampe(g, 0, 0, 0, 400, ["#2E6E74", "#9FD3C9", "#5FA39F"]); g.fillRect(0, 0, 660, 400); rect(g, 0, 150, 660, 6, "#D9E6E6"); for (let i = 0; i < 6; i++) { const x = 24 + i * 92, k = ["#F7FBFF", "#7CC4E8", "#F7FBFF", "#B9A6F0"][(i + c) % 4]; rect(g, x + 34, 150, 4, 20, "#5A6A80"); g.fillStyle = rampe(g, x, 0, x + 74, 0, [teinte(k, -0.32), k, teinte(k, -0.14), k, teinte(k, -0.38)]); g.beginPath(); g.moveTo(x + 26, 168); g.lineTo(x + 46, 168); g.lineTo(x + 74, 196); g.lineTo(x + 66, 236); g.lineTo(x + 62, 330); g.lineTo(x + 10, 330); g.lineTo(x + 8, 236); g.lineTo(x, 196); g.fill(); g.strokeStyle = "rgba(20,30,70,.35)"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 36, 170); g.lineTo(x + 36, 330); g.stroke(); disque(g, x + 50, 214, 6, C); disque(g, x + 50, 214, 4, "#B9A6F0"); }
        rect(g, 200, 176, 110, 224, rampe(g, 200, 0, 310, 0, ["#2B3E57", "#8FA7BF", "#33475F"]), 4); rect(g, 210, 186, 90, 214, rampe(g, 210, 0, 300, 0, ["#1B2740", "#43597A"])); rect(g, 0, 372, 660, 28, rampe(g, 0, 372, 0, 400, ["#E8EFEF", "#74888C"])); },
      fond(g) { g.fillStyle = rampe(g, 0, 160, 0, 400, ["#8CC6BC", "#5FA39F"]); g.fillRect(0, 0, 344, 400); rect(g, 92, 190, 160, 210, "#E3EDF2", 6); rect(g, 100, 198, 72, 202, rampe(g, 100, 0, 172, 0, ["#BFD2DC", "#F4FAFC"])); rect(g, 174, 198, 70, 202, rampe(g, 174, 0, 244, 0, ["#F4FAFC", "#B3C8D4"])); for (const x of [136, 208]) { disque(g, x, 262, 24, "#5E7686"); disque(g, x, 262, 20, rampe(g, x - 20, 242, x + 20, 282, ["#FFF6D8", "#F7D98A"])); } rect(g, 164, 300, 6, 40, "#6B8092", 3); rect(g, 176, 300, 6, 40, "#6B8092", 3); rect(g, 142, 170, 60, 18, "#1D2B3A", 5); disque(g, 156, 179, 5, "#5C2020"); disque(g, 188, 179, 5, "#62F09A"); rect(g, 20, 250, 48, 60, C, 3); texte(g, "ZAC", 44, 280, 17, N); jeton(g, 298, 280, 24); },
      feu(g) { for (const z of [470, 230]) nappe(g, [[-60, 330, z], [60, 330, z], [120, 0, z - 110], [-120, 0, z - 110]], "rgba(255,248,220,.26)"); } },
    poudres: { air: "#FFD9A0", vif: "#E98A2E", tir: "#FFE45C", ombre: 0.5, poudre: "rgba(255,214,140,.75)",
      sol(g) { for (let x = 0; x < 344; x += 43) for (let y = -80 + (x * 3) % 160; y < 660; y += 160) { const c = ["#8A5A34", "#7A4C2A", "#96663C", "#6E4424"][Math.floor(h1(x + y) * 4)]; rect(g, x, y, 42, 158, rampe(g, x, 0, x + 42, 0, [teinte(c, 0.12), c, teinte(c, -0.2)])); g.strokeStyle = "rgba(40,16,6,.3)"; g.lineWidth = 1; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x + 8 + i * 12, y); g.bezierCurveTo(x + 14 + i * 9, y + 50, x + 3 + i * 14, y + 100, x + 9 + i * 12, y + 158); g.stroke(); } } g.strokeStyle = "rgba(30,10,4,.7)"; g.lineWidth = 2; for (let x = 0; x <= 344; x += 43) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 660); g.stroke(); } for (const [x, y, r, c] of [[60, 210, 34, "#F2B24C"], [280, 380, 40, "#E5B4D9"], [90, 520, 28, "#8FC7E8"]]) { g.fillStyle = rond(g, x, y, 2, r, [c, c + "AA", c + "00"]); g.fillRect(x - r, y - r, 2 * r, 2 * r); } },
      mur(g, c) { g.fillStyle = rampe(g, 0, 0, 0, 400, ["#3A1F16", "#5E3420", "#3A1E12"]); g.fillRect(0, 0, 660, 400); const K = ["#F2B24C", "#E5B4D9", "#8FC7E8", "#D8583B", "#9CCB6B", "#B9A6F0", "#F6E3B0"]; for (const y of [150, 236, 322, 392]) { for (let i = 0; i < 13; i++) { const x = 8 + i * 50, k = K[(i * 3 + y + c) % 7], hh = 48 + h1(i + y) * 14; rect(g, x, y - hh, 40, hh, "rgba(255,240,215,.2)", 7); const n = hh * (0.4 + 0.45 * h1(i * 5 + y)); rect(g, x + 2, y - n, 36, n - 1, rampe(g, x, 0, x + 40, 0, [teinte(k, -0.4), teinte(k, 0.25), k, teinte(k, -0.5)]), 5); rect(g, x + 4, y - hh - 8, 32, 11, rampe(g, x, 0, x + 40, 0, ["#4E2A16", "#C08A52", "#4E2A16"]), 3); rect(g, x + 6, y - hh + 5, 4, hh - 12, "rgba(255,255,255,.55)", 2); rect(g, x + 10, y - 26, 22, 13, C, 2); } etagere(g, y, "#A8713E"); } },
      fond(g) { g.fillStyle = rampe(g, 0, 160, 0, 400, ["#7A4526", "#4A2616"]); g.fillRect(0, 0, 344, 400); rect(g, 102, 176, 140, 100, "#2E1509", 5); rect(g, 108, 182, 128, 88, rampe(g, 0, 182, 0, 270, ["#FFE7A8", "#FFB454", "#F0803C"])); disque(g, 196, 236, 17, "#FFF7DA"); g.fillStyle = "#2E1509"; g.fillRect(170, 182, 5, 88); g.fillRect(108, 224, 128, 5); for (let i = 0; i < 4; i++) caisse(g, 8 + (i % 2) * 38, 392 - Math.floor(i / 2) * 44, 40, 42, "#B77A44"); for (let i = 0; i < 3; i++) { const x = 262 + (i % 2) * 34, y = 392 - Math.floor(i / 2) * 50; g.fillStyle = rampe(g, x, 0, x + 36, 0, ["#8C7350", "#EAD7B0", "#8C7350"]); g.beginPath(); g.ellipse(x + 18, y - 24, 19, 26, 0, 0, 6.3); g.fill(); } jeton(g, 172, 330, 24); },
      feu(g) { nappe(g, [[-64, 218, 600], [64, 218, 600], [128, 0, 60], [-150, 0, 190]], "rgba(255,190,90,.42)"); } },
    froid: { air: "#E6F8FF", vif: "#5CC4F2", tir: "#FF8A3C", ombre: 0.34, poudre: "rgba(255,255,255,.9)",
      sol(g) { g.fillStyle = rampe(g, 0, 0, 0, 660, ["#D5F0FC", "#8CC9EA", "#4A93C8"]); g.fillRect(0, 0, 344, 660); for (let i = 0; i < 46; i++) { const x = h1(i) * 344, y = h1(i + 40) * 660, r = 14 + h1(i + 80) * 40; g.fillStyle = rond(g, x, y, 1, r, ["rgba(255,255,255,.5)", "rgba(255,255,255,0)"]); g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.strokeStyle = "rgba(255,255,255,.75)"; g.lineWidth = 1.4; for (let i = 0; i < 16; i++) { let x = h1(i + 7) * 344, y = h1(i + 21) * 660; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) g.lineTo(x += (h1(i * 9 + j) - 0.5) * 60, y += (h1(i * 5 + j + 3) - 0.3) * 50); g.stroke(); } },
      mur(g) { g.fillStyle = rampe(g, 0, 0, 0, 400, ["#3C78AC", "#8FC7E6", "#5C9CCB"]); g.fillRect(0, 0, 660, 400); for (let x = 0; x < 660; x += 110) { rect(g, x + 4, 0, 102, 400, rampe(g, x, 0, x + 106, 0, ["rgba(255,255,255,.35)", "rgba(255,255,255,.05)", "rgba(20,60,120,.25)"])); for (const y of [30, 350]) disque(g, x + 14, y, 3, "#E8F6FF"); } for (const y of [230, 330]) { for (let i = 0; i < 11; i++) { const x = 12 + i * 60; if (i % 4 === 3) caisse(g, x - 6, y, 46, 40, "#C9D9E6"); else flacon(g, x, y, 24, 40 + (i % 3) * 9, ["#8F78E0", "#EC7739", "#3E9B76"][i % 3], "#FFFFFF"); } etagere(g, y, "#BFD9EA"); for (let i = 0; i < 40; i++) { const x = i * 16.5, l = 6 + h1(i + y) * 26; poly(g, [[x, y + 8], [x + 9, y + 8], [x + 4.5, y + 8 + l]], "rgba(240,252,255,.9)"); } } g.fillStyle = rampe(g, 0, 350, 0, 400, ["rgba(255,255,255,0)", "rgba(255,255,255,.95)"]); g.fillRect(0, 350, 660, 50); },
      fond(g) { g.fillStyle = rampe(g, 0, 160, 0, 400, ["#6FB1DC", "#3E82B8"]); g.fillRect(0, 0, 344, 400); for (const x of [92, 252]) { rect(g, x - 62, 186, 124, 104, rampe(g, 0, 186, 0, 290, ["#F2FAFF", "#A9CDE6"]), 8); disque(g, x, 238, 42, "#16416B"); for (let i = 0; i < 5; i++) { g.save(); g.translate(x, 238); g.rotate(i * 1.257 + x); g.fillStyle = "#6FB1DC"; g.beginPath(); g.ellipse(20, 0, 19, 8, 0.5, 0, 6.3); g.fill(); g.restore(); } g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = 1.5; for (const r of [14, 28, 41]) { g.beginPath(); g.arc(x, 238, r, 0, 6.3); g.stroke(); } disque(g, x, 238, 6, "#F2FAFF"); } for (let i = 0; i < 24; i++) poly(g, [[i * 15, 290], [i * 15 + 10, 290], [i * 15 + 5, 296 + h1(i) * 30]], "#F4FCFF"); rect(g, 140, 322, 64, 30, "#0D2C4A", 5); texte(g, "-20 °C", 172, 338, 15, "#8DF0FF"); g.fillStyle = rampe(g, 0, 340, 0, 400, ["rgba(255,255,255,0)", "#FFFFFF"]); g.fillRect(0, 340, 344, 60); },
      feu(g) { for (const c of [-80, 80]) nappe(g, [[c - 44, 170, 600], [c + 44, 170, 600], [c * 1.5 + 70, 0, 150], [c * 1.5 - 70, 0, 150]], "rgba(215,245,255,.3)"); } },
    laverie: { air: "#FFE3F2", vif: "#E0559A", tir: "#35D6C8", ombre: 0.42, poudre: "rgba(255,255,255,.65)",
      sol(g) { carreaux(g, 344, 660, 57.4, "rgba(60,10,60,.4)", "#F0DDE8", "#A25C96"); for (const [x, y, a, b] of [[80, 180, 52, 30], [270, 420, 60, 40], [130, 560, 44, 26]]) { disque(g, x, y, a, "rgba(120,220,235,.42)", b); disque(g, x - 8, y - 6, a * 0.6, "rgba(255,255,255,.35)", b * 0.4); } },
      mur(g, c) { g.fillStyle = rampe(g, 0, 0, 0, 400, ["#5C2A66", "#C77FB2", "#7D3E7E"]); g.fillRect(0, 0, 660, 400); for (let i = 0; i < 5; i++) { const x = 10 + i * 130; rect(g, x, 212, 118, 178, rampe(g, x, 0, x + 118, 0, ["#C9CFE0", "#FFFFFF", "#AEB6CC"]), 8); rect(g, x + 10, 222, 98, 22, "#3B3358", 4); disque(g, x + 24, 233, 6, Y); rect(g, x + 44, 228, 40, 10, "#6FF0D0", 2); disque(g, x + 59, 312, 48, "#8790AA"); disque(g, x + 59, 312, 43, "#E8ECF5"); disque(g, x + 59, 312, 36, "#1C3557"); const K = [[P, "#7CC4E8"], [Y, O], ["#9CE0B8", P], ["#FFFFFF", V], [O, "#7CC4E8"]][(i + c) % 5]; g.save(); g.beginPath(); g.arc(x + 59, 312, 36, 0, 6.3); g.clip(); for (let j = 0; j < 6; j++) { g.fillStyle = K[j % 2]; g.beginPath(); g.ellipse(x + 59 + Math.cos(j * 1.2 + i) * 19, 318 + Math.sin(j * 1.2 + i) * 19, 19, 12, j, 0, 6.3); g.fill(); } g.fillStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.ellipse(x + 46, 296, 9, 18, 0.7, 0, 6.3); g.fill(); g.restore(); } rect(g, 0, 176, 660, 14, rampe(g, 0, 176, 0, 190, ["#F0F3FA", "#8790AA"])); for (let i = 0; i < 8; i++) rect(g, 30 + i * 82, 150, 34, 26, [C, P, "#BFE8F5"][i % 3], 5); },
      fond(g) { g.fillStyle = rampe(g, 0, 160, 0, 400, ["#A95C9B", "#6B2F73"]); g.fillRect(0, 0, 344, 400); disque(g, 172, 286, 92, "#5B6480"); disque(g, 172, 286, 85, rampe(g, 90, 200, 260, 370, ["#FFFFFF", "#AAB3CB", "#E6EAF4"])); disque(g, 172, 286, 68, rond(g, 172, 286, 6, 68, ["#FFD9EE", "#E0559A", "#4A1550"])); g.fillStyle = "rgba(40,5,50,.55)"; for (let i = 0; i < 40; i++) { const a = i * 2.4, r = 10 + i * 1.4; g.beginPath(); g.arc(172 + Math.cos(a) * r, 286 + Math.sin(a) * r, 2.6, 0, 6.3); g.fill(); } rect(g, 20, 214, 46, 70, C, 4); texte(g, "60°", 43, 242, 17, N); texte(g, "COTON", 43, 266, 9, N); jeton(g, 304, 244, 22); },
      feu(g) { nappe(g, [[-66, 120, 600], [66, 120, 600], [150, 0, 120], [-150, 0, 120]], "rgba(255,150,210,.34)"); } },
    nuit: { air: "#9FB4FF", vif: "#5B6FE0", tir: "#FFF0A0", ombre: 0.62, poudre: "rgba(190,205,255,.5)", noir: 1,
      sol(g) { carreaux(g, 344, 660, 57.4, "rgba(4,4,24,.7)", "#4A5590", "#3B457A"); poly(g, [[190, 60], [290, 60], [230, 360], [110, 360]], "rgba(190,210,255,.3)"); g.strokeStyle = "rgba(30,34,80,.8)"; g.lineWidth = 7; g.beginPath(); g.moveTo(240, 60); g.lineTo(170, 360); g.moveTo(262, 200); g.lineTo(152, 200); g.stroke(); },
      mur(g, c) { g.fillStyle = rampe(g, 0, 0, 0, 400, ["#141A44", "#39437C", "#20285A"]); g.fillRect(0, 0, 660, 400); for (const y of [190, 280, 370]) { for (let i = 0; i < 12; i++) { const x = 10 + i * 54; if (h1(i + y + c) > 0.7) caisse(g, x, y, 44, 38, "#4C4878"); else flacon(g, x + 6, y, 26, 40 + h1(i * 3 + y) * 16, ["#5E4FA8", "#8A4A62", "#3B7A86", "#7F6A3E"][(i + y) % 4], "#8088B8"); } etagere(g, y, "#4A5490"); } if (c) { rect(g, 420, 96, 78, 34, "#0E3B2A", 5); rect(g, 424, 100, 70, 26, "#39E08A", 4); texte(g, "SORTIE", 459, 114, 15, "#06351F"); } },
      fond(g) { g.fillStyle = "#1E2658"; g.fillRect(0, 0, 344, 400); rect(g, 100, 172, 144, 122, "#0B0F30", 5); rect(g, 106, 178, 132, 110, rampe(g, 0, 178, 0, 288, ["#16206A", "#3E53B8"])); for (let i = 0; i < 26; i++) disque(g, 108 + h1(i) * 128, 180 + h1(i + 30) * 80, 0.7 + h1(i + 60), "#FFFFFF"); disque(g, 206, 212, 34, "rgba(220,230,255,.16)"); disque(g, 206, 212, 19, "#F6F1D2"); disque(g, 213, 207, 16, "#2A3A98"); g.fillStyle = "#0B0F30"; g.fillRect(169, 178, 6, 110); g.fillRect(106, 230, 132, 6); for (let i = 0; i < 9; i++) g.fillRect(106 + i * 15, 276 - h1(i) * 16, 13, 14 + h1(i) * 16); rect(g, 20, 230, 60, 80, "#2C3570", 4); jeton(g, 50, 268, 21); },
      feu(g) { nappe(g, [[-56, 210, 600], [62, 210, 600], [30, 0, 260], [-120, 0, 300]], "rgba(150,175,255,.3)"); } },
    quai: { air: "#FFD0A0", vif: "#F0703C", tir: "#FFFFFF", ombre: 0.55, poudre: "rgba(255,196,130,.8)",
      sol(g) { g.fillStyle = rampe(g, 0, 0, 0, 660, ["#FFC078", "#B87558", "#6E4A5C"]); g.fillRect(0, 0, 344, 660); grain(g, 344, 660, 1800, "rgba(50,20,40,.2)"); grain(g, 344, 660, 900, "rgba(255,235,200,.22)"); g.strokeStyle = "rgba(60,25,45,.55)"; g.lineWidth = 2.5; for (const y of [165, 330, 495]) { g.beginPath(); g.moveTo(0, y); g.lineTo(344, y); g.stroke(); } for (const x of [34, 298]) rect(g, x, 0, 12, 660, "rgba(255,226,120,.8)"); for (let i = 0; i < 6; i++) poly(g, [[172, 240 + i * 60], [200, 266 + i * 60], [200, 280 + i * 60], [172, 254 + i * 60], [144, 280 + i * 60], [144, 266 + i * 60]], "rgba(255,240,200,.32)"); const q = rond(g, 172, 0, 10, 330, ["rgba(255,236,170,.85)", "rgba(255,150,80,.25)", "rgba(255,120,80,0)"]); g.fillStyle = q; g.fillRect(0, 0, 344, 400); },
      mur(g, c) { g.fillStyle = "#6E4256"; g.fillRect(0, 0, 660, 400); for (let x = 0; x < 660; x += 22) rect(g, x, 0, 22, 400, rampe(g, x, 0, x + 22, 0, ["#C97A5C", "#8A4E58", "#5A3350"])); g.fillStyle = rampe(g, 0, 0, 660, 0, ["rgba(255,170,90,.6)", "rgba(255,140,80,.12)", "rgba(40,15,50,.45)"]); g.fillRect(0, 0, 660, 400); for (let i = 0; i < 7; i++) { const x = 20 + i * 92, n = 1 + Math.floor(h1(i + c * 9) * 3); rect(g, x - 5, 386, 82, 12, "#7A4A2C", 2); for (let j = 0; j < n; j++) caisse(g, x + (j % 2) * 5, 386 - j * 54, 66, 52, ["#D39A5E", "#C08550", "#E0AE74"][(i + j) % 3]); } },
      fond(g) { g.fillStyle = "#4A2440"; g.fillRect(0, 0, 344, 400); rect(g, 22, 150, 300, 250, rampe(g, 0, 160, 0, 400, ["#5B4A9A", "#C25A7A", "#FF9A56", "#FFD67C"])); disque(g, 172, 322, 74, "rgba(255,240,180,.3)"); disque(g, 172, 322, 47, rampe(g, 0, 276, 0, 370, ["#FFFBE0", "#FFD45C"])); for (const [x, y, w] of [[60, 210, 60], [220, 236, 78], [110, 262, 46]]) { disque(g, x + w / 2, y, w / 2, "rgba(255,190,150,.65)", 5); disque(g, x + w * 0.7, y - 4, w / 3.4, "rgba(255,210,170,.7)", 5); } g.fillStyle = "#3A1C46"; g.fillRect(22, 372, 300, 28); for (let i = 0; i < 12; i++) g.fillRect(22 + i * 25, 372 - 8 - h1(i + 4) * 34, 23, 60); g.fillStyle = "#FFE08A"; for (let i = 0; i < 18; i++) g.fillRect(28 + h1(i) * 285, 352 + h1(i + 9) * 26, 3, 4); rect(g, 238, 330, 70, 44, "#2B1538", 5); rect(g, 300, 344, 18, 30, "#2B1538", 4); disque(g, 254, 376, 9, "#160A20"); disque(g, 300, 376, 9, "#160A20"); for (const x of [14, 318]) { rect(g, x, 140, 12, 260, rampe(g, x, 0, x + 12, 0, ["#E8A06A", "#5A2A48"])); } },
      feu(g) { nappe(g, [[-46, 110, 600], [46, 110, 600], [165, 0, -20], [-165, 0, -20]], "rgba(255,170,80,.4)"); } },
    lame: { air: "#D8F6FF", vif: "#7A5CF0", tir: "#FF5CA8", ombre: 0.42, poudre: "rgba(120,230,255,.55)", lame: 1,
      sol(g) { g.fillStyle = rond(g, 172, 330, 20, 380, ["#C8F4FA", "#6FC6E6", "#4A5CC0", "#2A1F78"]); g.fillRect(0, 0, 344, 660); for (let i = 0; i < 44; i++) { const x = h1(i) * 344, y = h1(i + 31) * 660, r = 16 + h1(i + 71) * 24; disque(g, x, y, r, "rgba(160,120,235,.2)", r * 0.85); g.strokeStyle = "rgba(255,255,255,.42)"; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, r, r * 0.85, 0, 0, 6.3); g.stroke(); disque(g, x + 3, y - 2, r * 0.32, "rgba(110,50,190,.34)"); } g.strokeStyle = "rgba(20,10,90,.4)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(172, 0); g.lineTo(172, 660); g.moveTo(0, 330); g.lineTo(344, 330); g.stroke(); g.lineWidth = 1; for (let i = 0; i < 44; i++) { g.beginPath(); g.moveTo(166 - (i % 5 ? 0 : 5), i * 15); g.lineTo(178 + (i % 5 ? 0 : 5), i * 15); g.stroke(); } },
      mur(g) { g.fillStyle = rampe(g, 0, 0, 0, 400, ["#0B0726", "#1A1250", "#33278C"]); g.fillRect(0, 0, 660, 400); for (let i = 0; i < 40; i++) { const x = h1(i + 3) * 660, y = 60 + h1(i + 17) * 330, r = 10 + h1(i + 40) * 30, k = ["130,220,255", "210,140,255", "255,150,210"][i % 3]; disque(g, x, y, r, "rgba(" + k + ",.13)"); g.strokeStyle = "rgba(" + k + ",.28)"; g.lineWidth = 1.4; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.stroke(); } rect(g, 0, 384, 660, 16, rampe(g, 0, 384, 0, 400, ["#E8FBFF", "#6FC6E6"])); },
      fond(g) { g.fillStyle = "#120B3C"; g.fillRect(0, 0, 344, 400); disque(g, 172, 268, 118, "#2A2358"); disque(g, 172, 268, 110, rampe(g, 60, 160, 280, 370, ["#C9CDE4", "#565A80", "#2A2C4C", "#9298BC"])); disque(g, 172, 268, 84, "#0D0830"); disque(g, 172, 268, 78, rond(g, 160, 250, 5, 78, ["#FFFFFF", "#A6F0FF", "#5C7CF0", "#2A1570"])); g.fillStyle = "rgba(255,255,255,.6)"; g.beginPath(); g.ellipse(142, 232, 26, 13, -0.7, 0, 6.3); g.fill(); texte(g, "× 400", 172, 178, 13, "#22244A"); },
      feu(g) { nappe(g, [[-50, 130, 600], [50, 130, 600], [140, 0, 160], [-140, 0, 160]], "rgba(140,235,255,.3)"); } },
    toit: { air: "#D3E9F2", vif: "#4E9FB5", tir: "#FFC23C", ombre: 0.45, poudre: "rgba(230,245,250,.7)", helice: 1,
      sol(g) { g.fillStyle = "#1C2A36"; g.fillRect(0, 0, 344, 660); for (let y = 0; y < 660; y += 13) for (let x = (y / 13 % 2) * 11; x < 344; x += 22) { g.strokeStyle = "#8CA3B2"; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 11, y + 6.5); g.lineTo(x + 22, y); g.stroke(); } for (const y of [0, 165, 330, 495]) rect(g, 0, y, 344, 9, rampe(g, 0, y, 0, y + 9, ["#D7E3EA", "#52687A"])); for (const x of [0, 164, 332]) rect(g, x, 0, 12, 660, rampe(g, x, 0, x + 12, 0, ["#C4D3DC", "#4B6072"])); },
      mur(g) { for (let x = 0; x < 660; x += 82.5) { rect(g, x, 0, 83, 400, rampe(g, x, 0, x + 83, 0, ["#5F7C8E", "#B9CDD8", "#7F99A8", "#48606F"])); rect(g, x, 0, 11, 400, rampe(g, x, 0, x + 11, 0, ["#E9F2F6", "#3A505E"])); for (let y = 18; y < 400; y += 36) { disque(g, x + 5.5, y, 3, "#2E414E"); disque(g, x + 5, y - 0.8, 2, "#F4FAFC"); } } rect(g, 0, 236, 660, 26, rampe(g, 0, 236, 0, 262, ["#F1C878", "#B4702C", "#6C3C14"])); for (let x = 40; x < 660; x += 130) rect(g, x, 230, 14, 38, "#3A505E", 3); rect(g, 190, 296, 96, 60, "#24333E", 5); for (let i = 0; i < 6; i++) rect(g, 196, 302 + i * 9, 84, 4, "#8CA3B2"); },
      fond(g) { g.fillStyle = "#30424F"; g.fillRect(0, 0, 344, 400); disque(g, 172, 278, 112, "#C5D5DE"); disque(g, 172, 278, 104, rond(g, 172, 278, 8, 104, ["#FFFFFF", "#BDEBFF", "#5FB0DE", "#2A6C9C"])); },
      feu(g) { nappe(g, [[-80, 130, 600], [80, 130, 600], [165, 0, 20], [-165, 0, 20]], "rgba(210,242,255,.3)"); } },
    filtre: { air: "#D9A8FF", vif: "#7BD84A", tir: "#62F0FF", ombre: 0.55, poudre: "rgba(170,255,130,.6)",
      sol(g) { g.fillStyle = rampe(g, 0, 0, 0, 660, ["#4C3A6E", "#3A2C62", "#2A1F52"]); g.fillRect(0, 0, 344, 660); for (let y = 0; y < 660; y += 66) { g.fillStyle = "rgba(255,255,255,.05)"; g.fillRect(0, y, 344, 3); } for (let i = 0; i < 12; i++) { const x = 10 + i * 30, l = 60 + h1(i) * 220; g.fillStyle = rampe(g, 0, 0, 0, l, ["rgba(140,220,80,.75)", "rgba(110,190,90,.35)", "rgba(110,190,90,0)"]); g.beginPath(); g.moveTo(x - 16, 0); g.bezierCurveTo(x - 8, l * 0.5, x - 12, l * 0.7, x, l); g.bezierCurveTo(x + 12, l * 0.7, x + 8, l * 0.5, x + 16, 0); g.fill(); } for (let i = 0; i < 26; i++) disque(g, h1(i) * 344, h1(i + 8) * 420, 2 + h1(i + 16) * 5, "rgba(170,240,110,.4)"); },
      mur(g) { g.fillStyle = rampe(g, 0, 0, 0, 400, ["#1E1440", "#55407E", "#33245C"]); g.fillRect(0, 0, 660, 400); for (let x = 0; x < 660; x += 110) { rect(g, x + 6, 40, 98, 330, rampe(g, x, 0, x + 98, 0, ["#6B5696", "#4A3874", "#382A60"]), 5); rect(g, x + 46, 140, 18, 30, "#5A1420", 6); disque(g, x + 55, 152, 8, "#FF6A5A"); } g.fillStyle = "rgba(130,215,80,.75)"; for (let i = 0; i < 16; i++) { const x = i * 28, l = 330 - i * 17 + h1(i) * 50; g.beginPath(); g.moveTo(x - 20, 0); g.bezierCurveTo(x - 10, l * 0.6, x - 13, l, x, l); g.bezierCurveTo(x + 13, l, x + 10, l * 0.6, x + 20, 0); g.fill(); disque(g, x - 3, l - 12, 3.5, "rgba(240,255,210,.8)"); } },
      fond(g) { g.fillStyle = "#2A1E50"; g.fillRect(0, 0, 344, 400); for (let i = 0; i < 38; i++) { const x = 6 + i * 8.8; rect(g, x, 150, 8.8, 236, rampe(g, x, 0, x + 8.8, 0, ["#C9B8E8", "#8A78B0", "#4F3F78"])); } for (let i = 0; i < 46; i++) { const x = h1(i) * 344, y = 150 + h1(i + 12) * 240, r = 14 + h1(i + 24) * 30; disque(g, x, y, r, rond(g, x - r * 0.3, y - r * 0.4, 1, r, ["#E6FFB0", "#8FD84E", "#3E7F3A"])); } for (let i = 0; i < 20; i++) disque(g, h1(i + 90) * 344, 160 + h1(i + 77) * 220, 3 + h1(i) * 5, "rgba(245,255,215,.7)"); },
      feu(g) { nappe(g, [[-120, 170, 600], [120, 170, 600], [160, 0, 90], [-160, 0, 90]], "rgba(150,240,90,.24)"); } },
  };
  // Une nappe de lumière : un volume clair entre une source et le sol.
  const nappe = (g, L, c) => { const Q = L.map(q => proj(q[0], q[1], q[2])), y0 = Math.min(Q[0][1], Q[1][1]), y1 = Math.max(Q[2][1], Q[3][1]) + 60, al = +c.match(/([\d.]+)\)$/)[1], base = c.replace(/[\d.]+\)$/, ""); poly(g, [Q[0], Q[1], [Q[2][0] + 14, Q[2][1] + 60], [Q[3][0] - 14, Q[3][1] + 60]], rampe(g, 0, y0, 0, y1, [base + al * 0.55 + ")", base + al + ")", base + al * 0.6 + ")", base + "0)"])); };

  /* ----- Le décor peint une fois : textures à plat, puis mises en perspective ----- */
  function peindre(nom, r) {
    const D = DECORS[nom], e = Math.min(r, 2), T = (w, h, f) => { const c = toile(w * e, h * e), g = c.getContext("2d"); g.scale(e, e); f(g); return c; };
    const sol = T(344, 660, g => { D.sol(g); g.fillStyle = rampe(g, 0, 0, 344, 0, ["rgba(5,0,30,.5)", "rgba(5,0,30,0)", "rgba(5,0,30,0)", "rgba(5,0,30,0)", "rgba(5,0,30,.5)"]); g.fillRect(0, 0, 344, 660); });
    const fond = T(344, 400, D.fond), c = toile(W * r, H * r), g = c.getContext("2d"); g.scale(r, r); g.fillStyle = "#120830"; g.fillRect(0, 0, W, H);
    // Le fond, puis le sol, ligne à ligne.
    for (let i = 0; i < 100; i++) { const h0 = 400 - i * 4, a = proj(-MX, h0, Z), b = proj(-MX, h0 - 4, Z); g.drawImage(fond, 0, i * 4 * e, 344 * e, 4 * e, a[0], a[1], 344 * a[2], b[1] - a[1] + 0.6); }
    const y0 = proj(0, 0, Z)[1]; for (let y = y0; y < H; y++) { const z = zSol(y), z2 = zSol(y + 1), k = proj(0, 0, (z + z2) / 2)[2]; g.drawImage(sol, 0, (Z - z) * e, 344 * e, Math.max(0.6, (z - z2) * e), 180 - MX * k, y, 344 * k, 1.5); }
    // Les murs, en petites facettes.
    for (const s of [0, 1]) { const m = T(660, 400, g => { D.mur(g, s); g.fillStyle = rampe(g, 0, 330, 0, 400, ["rgba(5,0,30,0)", "rgba(5,0,30,.4)"]); g.fillRect(0, 330, 660, 70); }), X = s ? MX : -MX, nu = 44, nv = 10, du = 660 / nu, dv = 400 / nv;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const z = Z - i * du, h = 400 - j * dv, a = proj(X, h, z), b = proj(X, h, z - du), d = proj(X, h - dv, z); if (a[2] > 0 && b[2] > 0 && b[2] < 5 && a[1] < H && d[1] > -40) { const q = 1.6; g.save(); g.transform((b[0] - a[0]) / du, (b[1] - a[1]) / du, (d[0] - a[0]) / dv, (d[1] - a[1]) / dv, a[0], a[1]); g.drawImage(m, i * du * e, j * dv * e, du * e, dv * e, 0, 0, du + q, dv + q); g.restore(); } }
      const L = []; for (let z = Z; z > -60; z -= 30) { const p = proj(X, 0, z); L.push([p[0], p[1]]); } fil(g, L, "rgba(5,0,30,.45)", 3); }
    // La lumière du lieu, dessinée en petit puis agrandie : un flou sans filtre.
    const flou = (k, mode, f) => { const t = toile(W * k, H * k), q = t.getContext("2d"); q.scale(k, k); f(q); g.save(); g.globalCompositeOperation = mode; g.imageSmoothingQuality = "high"; g.drawImage(t, 0, 0, W, H); g.restore(); };
    flou(0.09, "lighter", D.feu); const s0 = proj(0, 90, Z); flou(0.09, "lighter", q => { q.fillStyle = rond(q, s0[0], s0[1], 8, 170, [D.air + "44", D.air + "14", D.air + "00"]); q.fillRect(0, 0, W, H); });
    g.fillStyle = rond(g, 180, 300, 190, 420, ["rgba(8,0,40,0)", "rgba(8,0,40,.62)"]); g.fillRect(0, 0, W, H); if (D.noir) { g.fillStyle = "rgba(6,6,34,.34)"; g.fillRect(0, 0, W, H); }
    // Le rail de la seringue : deux tubes d'inox, leurs supports et leur ombre.
    const ra = (h, z, w, L) => { const a = proj(-168, h, z), b = proj(168, h, z); L.forEach((k, i) => { g.strokeStyle = k; g.lineWidth = w * (1 - i * 0.32); g.lineCap = "round"; g.beginPath(); g.moveTo(a[0], a[1] - i * 0.7); g.lineTo(b[0], b[1] - i * 0.7); g.stroke(); }); };
    ra(0, -18, 12, ["rgba(5,0,30,.4)"]); for (const x of [-160, -80, 0, 80, 160]) { const a = proj(x, 0, -6), b = proj(x, 11, -6); rect(g, a[0] - 5, b[1], 10, a[1] - b[1] + 5, "#4B4A6C", 2); } ra(10, 6, 6, ["#34325A", "#A9AECB", "#FFFFFF"]); ra(10, -14, 6.6, ["#34325A", "#A9AECB", "#FFFFFF"]);
    return c;
  }

  /* ----- Les petites images, préparées une fois par définition d'écran ----- */
  const IMG = new Map();
  const image = (r, cle, w, h, f) => { const k = cle + "|" + r.toFixed(3); let v = IMG.get(k); if (!v) { const c = toile(w * r, h * r), g = c.getContext("2d"); g.scale(r, r); g.translate(w / 2, h / 2); g.lineJoin = g.lineCap = "round"; f(g); v = { c, w, h }; if (IMG.size > 260) IMG.clear(); IMG.set(k, v); } return v; };
  const bord = (g, w, c) => { g.strokeStyle = c || "rgba(28,8,70,.9)"; g.lineWidth = w || 1.6; g.stroke(); };
  const yeux = (g, x, y, e, r, f) => { for (const s of [-1, 1]) { disque(g, x + s * e, y, r, "#FFFFFF"); g.beginPath(); g.arc(x + s * e, y, r, 0, 6.3); bord(g, 0.9); disque(g, x + s * e, y + r * 0.35, r * 0.52, "#1C0846"); disque(g, x + s * e - r * 0.2, y + r * 0.1, r * 0.18, "#FFFFFF"); if (f) { g.beginPath(); g.moveTo(x + s * (e + r * 1.1), y - r * 1.5); g.lineTo(x + s * (e - r * 0.9), y - r * 0.7); bord(g, 1.7); } } };
  const boule = (g, r, c, o) => { o = o || {}; g.beginPath(); g.ellipse(0, 0, r, o.ry || r, 0, 0, 6.3); g.fillStyle = rond(g, -r * 0.35, -r * 0.42, r * 0.08, r * 1.15, [teinte(c, 0.75), teinte(c, 0.22), c, teinte(c, -0.52)]); g.fill(); bord(g, o.b); g.beginPath(); g.ellipse(0, 0, r - 1.6, (o.ry || r) - 1.6, 0, 0.5, 2.3); bord(g, 1.6, "rgba(255,255,255,.34)"); disque(g, -r * 0.36, -r * 0.46, r * 0.24, "rgba(255,255,255,.85)", r * 0.15); };
  const DESSINS = {
    // La poussière : un petit bloc à facettes, trois formes.
    pous: v => g => { const K = ["#B49AE8", "#F08A6A", "#6FBFE0"][v], n = 7, q = []; for (let i = 0; i < n; i++) { const a = i * 6.283 / n + v, k = 12.5 * (0.84 + 0.3 * h1(i + v * 9)); q.push([Math.cos(a) * k, Math.sin(a) * k]); } const c = [-2, -2.5]; for (let i = 0; i < n; i++) { const a = q[i], b = q[(i + 1) % n], l = -(a[0] + b[0]) * 0.012 - (a[1] + b[1]) * 0.021; poly(g, [a, b, c], teinte(K, Math.max(-0.45, Math.min(0.6, l + 0.08)))); } poly(g, q); bord(g, 1.8); g.globalAlpha = 0.6; fil(g, [q[4], c, q[5]], "#FFFFFF", 0.9); fil(g, [q[0], c, q[2]], "rgba(28,8,70,.6)", 0.8); },
    miette: v => g => { g.save(); g.scale(0.78, 0.78); g.fillStyle = "#D98B2B"; const q = []; for (let i = 0; i < 6; i++) { const a = i * 1.047 + v, k = 12 * (0.8 + 0.35 * h1(i + v * 4)); q.push([Math.cos(a) * k, Math.sin(a) * k]); } for (let i = 0; i < 6; i++) { const a = q[i], b = q[(i + 1) % 6]; poly(g, [a, b, [-1.5, -2]], teinte("#F0A53A", Math.max(-0.42, Math.min(0.55, -(a[0] + b[0]) * 0.012 - (a[1] + b[1]) * 0.02)))); } poly(g, q); bord(g, 2); g.restore(); },
    grum: v => g => { const L = [[-8, 5, 9], [8, 6, 9], [0, 9, 8], [-9, -5, 8.5], [9, -5, 9], [0, -9, 9.5], [0, -1, 11]]; g.beginPath(); for (const q of L) { g.moveTo(q[0] + q[2] + 1.6, q[1]); g.arc(q[0], q[1], q[2] + 1.6, 0, 6.3); } g.fillStyle = "#2A0F3A"; g.fill(); for (const q of L) { disque(g, q[0], q[1], q[2], rond(g, q[0] - 3, q[1] - 4, 1, q[2] * 1.2, ["#FFE9B8", "#F0A53A", "#A85A16"])); } for (let i = 0; i < 16; i++) disque(g, (h1(i) - 0.5) * 26, (h1(i + 20) - 0.5) * 24, 0.9, i % 2 ? "rgba(255,255,255,.75)" : "rgba(90,40,10,.5)"); if (v) { fil(g, [[-13, -6], [-4, -1], [-6, 6], [3, 12]], "#4A1C08", 2.2); fil(g, [[-4, -1], [7, -5], [13, 1]], "#4A1C08", 2.2); } },
    noyspore: () => g => { boule(g, 11, "#FF7A3C"); disque(g, 0, 0, 5, "rgba(255,240,170,.95)"); },
    coque: v => g => { const s = v ? 1 : -1; g.beginPath(); g.arc(0, 0, 17, s > 0 ? -1.57 : 1.57, s > 0 ? 1.57 : 4.712); g.quadraticCurveTo(s * 4, 0, 0, s > 0 ? -17 : 17); g.closePath(); g.fillStyle = rampe(g, -14, -16, 14, 16, ["#E8FBFF", "#7FC6D8", "#2F7C98", "#14485F"]); g.fill(); bord(g, 1.8); for (const y of [-9, 0, 9]) disque(g, s * (11 - Math.abs(y) * 0.25), y, 1.9, "#0F3A4E"); g.beginPath(); g.arc(0, 0, 13, s > 0 ? -1.2 : 4.0, s > 0 ? -0.4 : 5.0); bord(g, 2, "rgba(255,255,255,.7)"); },
    furt: () => g => { g.beginPath(); g.moveTo(-14, 10); g.bezierCurveTo(-17, -20, 17, -20, 14, 10); g.quadraticCurveTo(10, 5, 7, 11); g.quadraticCurveTo(3, 5, 0, 12); g.quadraticCurveTo(-3, 5, -7, 11); g.quadraticCurveTo(-10, 5, -14, 10); g.fillStyle = rond(g, -5, -7, 1, 20, ["rgba(255,255,255,.95)", "rgba(196,206,255,.75)", "rgba(120,130,240,.6)"]); g.fill(); bord(g, 1.6, "rgba(235,240,255,.95)"); yeux(g, 0, -3, 5, 3.4); },
    crach: () => g => { for (let i = 0; i < 10; i++) { const a = i * 0.628 + 0.3; fil(g, [[Math.cos(a) * 14, Math.sin(a) * 14], [Math.cos(a) * 20.5, Math.sin(a) * 20.5]], "#3A0A1C", 3.4); disque(g, Math.cos(a) * 20.5, Math.sin(a) * 20.5, 2.5, "#FF9A7C"); } boule(g, 16.5, "#D8402B", { b: 1.8 }); yeux(g, 0, -5, 6, 4, 1); },
    bec: () => g => { disque(g, 0, 0, 6.5, "#3A0A1C"); disque(g, 0, 0.6, 4.6, "#FFB03A"); disque(g, -1, -0.5, 2, "#FFF3C4"); },
    mito: () => g => { g.beginPath(); g.arc(0, 0, 13, 0, 6.3); g.fillStyle = rond(g, -4, -5, 1, 15, ["rgba(245,255,225,.95)", "rgba(150,226,130,.82)", "rgba(40,140,90,.88)"]); g.fill(); bord(g, 1.8, "rgba(8,60,50,.95)"); g.beginPath(); g.arc(0, 0, 10.6, 3.5, 5.2); bord(g, 1.8, "rgba(255,255,255,.8)"); disque(g, 2, 3, 5.4, "#1E6E5A"); disque(g, 0.8, 1.6, 2, "#A9F0C0"); for (let i = 0; i < 5; i++) disque(g, Math.cos(i * 1.3 + 2) * 8.4, Math.sin(i * 1.3 + 2) * 8.4, 1.3, "rgba(10,90,70,.7)"); },
    elec: () => g => { boule(g, 14, "#3B6BF0", { b: 1.8 }); g.beginPath(); g.moveTo(2.5, -9); g.lineTo(-5, 1.5); g.lineTo(-0.5, 1.5); g.lineTo(-2.5, 9); g.lineTo(5.5, -2.5); g.lineTo(1, -2.5); g.closePath(); g.fillStyle = "#FFE45C"; g.fill(); bord(g, 1.3); },
    squame: () => g => { const q = [[-15, -3], [-7, -11], [4, -9], [14, -5], [16, 4], [5, 10], [-6, 9], [-13, 6]]; poly(g, q, rampe(g, -14, -10, 14, 10, ["#FFF3E4", "#F2BFA8", "#C9785F"])); poly(g, q); bord(g, 1.8); g.globalAlpha = 0.5; for (const L of [[[-9, -4], [0, -2], [9, 3]], [[-7, 3], [2, 4], [8, 7]], [[-2, -8], [2, 0], [0, 8]]]) fil(g, L, "#8A3E2E", 1.1); },
    bulle: () => g => { g.beginPath(); g.arc(0, 0, 18, 0, 6.3); g.fillStyle = rond(g, 0, 0, 7, 18, ["rgba(255,255,255,.08)", "rgba(180,240,255,.2)", "rgba(255,150,225,.5)", "rgba(110,120,255,.75)"]); g.fill(); bord(g, 1.6, "rgba(60,30,140,.85)"); g.beginPath(); g.arc(0, 0, 15, 3.6, 4.9); bord(g, 3, "rgba(255,255,255,.95)"); g.beginPath(); g.arc(0, 0, 14.5, 0.5, 1.5); bord(g, 2, "rgba(255,240,150,.8)"); g.beginPath(); g.moveTo(0, -6); g.lineTo(2, -1.8); g.lineTo(6.5, -1.4); g.lineTo(3, 1.5); g.lineTo(4, 6); g.lineTo(0, 3.6); g.lineTo(-4, 6); g.lineTo(-3, 1.5); g.lineTo(-6.5, -1.4); g.lineTo(-2, -1.8); g.closePath(); g.fillStyle = "#FF8A3C"; g.fill(); bord(g, 1); },
    or: () => g => { g.rotate(-0.5); g.beginPath(); g.roundRect(-15, -7.5, 30, 15, 7.5); g.fillStyle = rampe(g, 0, -8, 0, 8, ["#FFFBE0", "#FFD84A", "#B47A10"]); g.fill(); rect(g, 0, -7.5, 1.6, 15, "#8A5A08"); g.beginPath(); g.roundRect(-15, -7.5, 30, 15, 7.5); bord(g, 1.8, "#5A3604"); rect(g, -10, -5, 17, 2.8, "rgba(255,255,255,.85)", 1.4); },
    glace: v => g => { for (let y = 12; y > -16; y -= 2) poly(g, [[-23, y - 3], [-14, y - 9], [13, y - 9], [24, y - 2], [18, y + 7], [-15, y + 8]], "rgba(120,195,235,.3)"); flacon(g, -9, 8, 18, 24, "#EC7739"); poly(g, [[-23, -17], [-14, -23], [13, -23], [24, -16], [18, -7], [-15, -6]], rampe(g, -20, -24, 20, -6, ["rgba(255,255,255,.98)", "rgba(190,232,252,.7)", "rgba(255,255,255,.9)"])); g.strokeStyle = "#F2FCFF"; g.lineWidth = 1.6; g.stroke(); fil(g, [[-23, -17], [-23, 9], [-15, 20], [18, 19], [24, 9], [24, -16]], "rgba(235,250,255,.85)", 1.4); fil(g, [[-15, -6], [-15, 20]], "rgba(255,255,255,.7)", 1.3); fil(g, [[18, -7], [18, 19]], "rgba(255,255,255,.7)", 1.3); for (let i = 0; i < v; i++) fil(g, [[-12 + i * 9, -18], [-6 + i * 7, -4], [-12 + i * 10, 6], [-4 + i * 7, 17]], "#1F5E95", 1.6); },
    peluche: () => g => { boule(g, 48, "#C77FB2", { b: 2.4 }); const K = ["#F6D3EA", "#8FC7E8", "#FFF3DE", "#B0629C", "#ECD567", "#F0A9D2"]; g.save(); g.beginPath(); g.arc(0, 0, 46.5, 0, 6.3); g.clip(); for (let i = 0; i < 46; i++) { const a = h1(i) * 6.283, o = (h1(i + 60) - 0.5) * 74; g.save(); g.rotate(a); g.strokeStyle = "rgba(60,10,70,.4)"; g.lineWidth = 5.4; g.beginPath(); g.ellipse(0, o + 1, 54, 13, 0, 0, 3.14); g.stroke(); g.strokeStyle = K[i % 6]; g.lineWidth = 3.6; g.beginPath(); g.ellipse(0, o, 54, 13, 0, 0, 3.14); g.stroke(); g.restore(); } g.restore(); g.fillStyle = rond(g, -16, -20, 6, 56, ["rgba(255,255,255,.42)", "rgba(255,255,255,0)", "rgba(40,0,60,.15)", "rgba(40,0,60,.62)"]); g.beginPath(); g.arc(0, 0, 48, 0, 6.3); g.fill(); for (let i = 0; i < 16; i++) { const a = i * 0.393; fil(g, [[Math.cos(a) * 46, Math.sin(a) * 46], [Math.cos(a + 0.1) * 53, Math.sin(a + 0.1) * 53], [Math.cos(a + 0.24) * 50, Math.sin(a + 0.24) * 50]], K[i % 6], 2.4); } },
    bouton: () => g => { disque(g, 1, 2.5, 13.5, "rgba(30,0,50,.5)"); disque(g, 0, 0, 13, rampe(g, -10, -10, 10, 10, ["#FFF9D2", "#FFD23C", "#A86C08"])); g.beginPath(); g.arc(0, 0, 13, 0, 6.3); bord(g, 1.6, "#5A3604"); g.beginPath(); g.arc(0, 0, 9, 0, 6.3); bord(g, 1.4, "rgba(120,70,5,.7)"); for (const x of [-3, 3]) for (const y of [-3, 3]) disque(g, x, y, 1.7, "#5A3604"); },
    nodule: v => g => { boule(g, 23, v ? "#FFB02E" : "#5E8F46", { b: 2 }); if (v) { disque(g, 0, 0, 11, rond(g, 0, 0, 1, 11, ["#FFFFFF", "#FFF08A", "#FF6A3C"])); } else { for (const a of [-0.5, 0.05, 0.6]) { g.beginPath(); g.ellipse(0, a * 15, 19, 7, 0, 0.15, 3); bord(g, 2.6, "#2F5A2C"); } } },
    noyau: v => g => { for (let i = 0; i < 9; i++) { const a = i * 0.698; g.save(); g.rotate(a); g.translate(0, 30); disque(g, 0, 0, 9, "#2A5A24", 12); disque(g, 0, -1, 7.4, rond(g, -2, -3, 1, 10, ["#DFFFA0", "#7CCB46", "#3C7C34"]), 10); g.restore(); } boule(g, 33, v ? "#8F62D8" : "#7CCB46", { b: 2.4 }); yeux(g, 0, -6, 11, 7.4, 1); g.beginPath(); g.ellipse(0, 13, 12, 7, 0, 0, 6.3); g.fillStyle = "#24103E"; g.fill(); for (const x of [-7, -1, 5]) poly(g, [[x, 7.6], [x + 5, 7.6], [x + 2.5, 12.5]], "#FFFBF2"); poly(g, [[-16, -30], [-18, -48], [-8, -39], [0, -52], [8, -39], [18, -48], [16, -30]], rampe(g, 0, -50, 0, -30, ["#FFF3B0", "#E8B01E"])); poly(g, [[-16, -30], [-18, -48], [-8, -39], [0, -52], [8, -39], [18, -48], [16, -30]]); bord(g, 1.8, "#5A3604"); for (const x of [-18, 0, 18]) disque(g, x, x ? -49 : -53, 2.8, "#FF6A8A"); },
    goutte: c => g => { g.beginPath(); g.moveTo(0, -11); g.bezierCurveTo(6, -3, 5.5, 5, 0, 6); g.bezierCurveTo(-5.5, 5, -6, -3, 0, -11); g.fillStyle = rampe(g, -4, -8, 4, 6, ["#FFFFFF", c, teinte(c, -0.35)]); g.fill(); bord(g, 1.1, "rgba(28,8,70,.75)"); disque(g, -1.5, 0, 1.3, "#FFFFFF", 2.4); },
    crachat: () => g => { boule(g, 8.5, "#FF7A3C", { b: 1.6 }); disque(g, 0, 0, 3.6, "#FFF0A0"); },
    halo: c => g => { g.fillStyle = rond(g, 0, 0, 1, 40, [c, c + "88", c + "22", c + "00"]); g.fillRect(-40, -40, 80, 80); },
    ombre: () => g => { g.fillStyle = rond(g, 0, 0, 2, 20, ["rgba(8,0,40,.9)", "rgba(8,0,40,.6)", "rgba(8,0,40,0)"]); g.fillRect(-20, -20, 40, 40); },
    jeton: () => g => { disque(g, 0, 3, 25, "rgba(20,5,60,.65)"); for (let y = 4; y > 0; y--) disque(g, 0, y, 24, "#8A6414", 21.5); disque(g, 0, 0, 24, rampe(g, -20, -20, 20, 20, ["#FFF9DC", "#D9B23C", "#8A6414", "#E8C860"]), 21.5); disque(g, 0, -0.4, 20.5, C, 18.4); if (logoOk()) g.drawImage(LOGO, -19, -17.4, 38, 34); else texte(g, "P", 0, 1, 24, N); g.beginPath(); g.ellipse(0, -0.5, 18, 16, 0, 3.5, 4.8); bord(g, 2, "rgba(255,255,255,.75)"); },
  };
  const TEINTES = { pous: ["#A99BD0", "#E59A7C", "#7FB4C9"], fibre: ["#F0609A", "#2FA7D8", "#F2B233"], grum: "#F0A53A", miette: "#F0A53A", spore: "#7FC6D8", furt: "#C4CEFF", crach: "#FF6A4A", mito: "#7FE08A", elec: "#5C8CFF", squame: "#F2BFA8", bulle: "#FFB0EA", or: "#FFD84A", glace: "#D8F4FF", peluche: "#F0A9D2", nodule: "#FFB02E", noyau: "#A6E85C" };
  const COULA = { triple: "#5CD0FF", jet: "#FF8A3C", binome: "#B98CFF", filtre: "#6BE39A", froid: "#BFF4FF" }, NOMS = { pous: "poussière", fibre: "fibre", grum: "grumeau", spore: "spore cuirassée", furt: "furtive", crach: "cracheur", mito: "cellule", elec: "chargée", squame: "squame", bulle: "bulle" };
  const AVIS = { grum: "Grumeau : il se brise en miettes", spore: "Spore : attendez que la cuirasse s'ouvre", furt: "Furtive : visez au-dessus de son ombre", crach: "Cracheur : esquivez ce qu'il vise", mito: "Cellule : vite, elle se divise", elec: "Chargée : tirez pile dans l'axe", squame: "Squame : elle plane, puis pique sur vous", bulle: "Bulle : elle éclate avec ses voisines" };

  // Allègement sur appareil lent, gardé d'un niveau à l'autre. 0 : tout ; 1 : ni halos, ni poussières de lumière, définition réduite ; 2 : définition minimale.
  const ALLEGE = { cran: 0, fige: false }, DEFINITION = [9, 1.5, 1], VUS = {};
  function jouer(el, opt) {
    const p = plan(opt.niveau), mem = opt.memoire || {}, s = creer(p, opt.graine || Math.floor(Math.random() * 1e9), mem.reserve || 0), D = DECORS[p.lieu];
    const { cv, ctx, xDe, liberer } = monter(el, H), media = q => typeof matchMedia === "function" && matchMedia(q).matches, tactile = media("(pointer: coarse)"), calme = media("(prefers-reduced-motion: reduce)");
    cv.style.touchAction = "none"; cv.style.webkitTapHighlightColor = "transparent";
    cv.setAttribute("aria-label", "La hotte en folie. La seringue tire toute seule. Déplacez-la : glissez le doigt n'importe où, bougez la souris, ou flèches gauche et droite. Coup de flux, quand la jauge est pleine : bouton rond en bas à droite, clic, ou barre d'espace.");
    let clos = false, minuterie = 0, fiche = !!opt.fiche, horl = 0, decor = null, rDecor = 0, dit = -1, tFin = 0, secousse = 0, eclair = 0, dernierEclair = -9, eclats = 0, recul = 0, avis = null, roue = 0, combo = 0, liquide = 1, penche = 0, tDanger = -9;
    const parts = [], bulles = [], anneaux = [], annonces = []; let logoVu = logoOk();
    const vedette = (t, st, c) => { annonces.push({ t: 0, m: t, st, c: c || Y }); if (annonces.length > 2) annonces.shift(); };
    const flash = f => { if (calme || horl - dernierEclair < 0.4) return; dernierEclair = horl; eclair = f; eclats++; };           // jamais plus de trois éclats par seconde

    /* ----- commandes ----- */
    const FX = 326, FY = 567, FR = 25, xm = x => borne((x - 180) / proj(0, HV, 0)[2], -XM, XM); let glisse = null, souris = false; const tenues = { g: false, d: false };
    const jet = () => { if (fiche || clos) return; if (flux(s)) { vib("boum"); } };
    const partir = () => { if (fiche && horl > 0.6) { fiche = false; horl = 0; vib("tic"); return true; } return fiche; };
    const lieu = e => { const q = cv.getBoundingClientRect(); return [xDe(e), (e.clientY - q.top) / q.height * H]; };
    const appui = e => { e.preventDefault(); try { cv.focus({ preventScroll: true }); cv.setPointerCapture(e.pointerId); } catch (x) {} if (partir()) return; const q = lieu(e);
      if (e.pointerType === "mouse") { souris = true; s.cible = xm(q[0]); jet(); return; }
      if (Math.hypot(q[0] - FX, q[1] - FY) < FR + 12 && s.jauge >= REG.plein) return jet(); if (glisse && glisse.id !== e.pointerId) return jet(); glisse = { id: e.pointerId, x: q[0] }; s.cible = s.x; };
    const bouge = e => { if (fiche || clos) return; if (e.pointerType === "mouse") { s.cible = xm(xDe(e)); return; } if (!glisse || glisse.id !== e.pointerId) return; const x = xDe(e); s.cible = borne(s.cible + (x - glisse.x) * 1.3, -XM, XM); glisse.x = x; };
    const leve = e => { if (glisse && glisse.id === e.pointerId) glisse = null; };
    const sens = () => { s.sens = (tenues.d ? 1 : 0) - (tenues.g ? 1 : 0); if (!s.sens) s.cible = s.x; }, champ = e => /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(e.target && e.target.tagName || "");
    const enfonce = e => { if (champ(e) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key, g = k === "ArrowLeft" || k === "q" || k === "Q", d = k === "ArrowRight" || k === "d" || k === "D", f = k === " " || k === "ArrowUp" || k === "Enter"; if (!g && !d && !f) return; e.preventDefault(); if (e.repeat) return; if (partir()) return; if (f) return jet(); if (g) tenues.g = true; else tenues.d = true; sens(); };
    const relache = e => { const k = e.key; if (k === "ArrowLeft" || k === "q" || k === "Q") tenues.g = false; else if (k === "ArrowRight" || k === "d" || k === "D") tenues.d = false; else return; sens(); };
    const lache = () => { glisse = null; tenues.g = tenues.d = false; s.sens = 0; }, cache = () => { if (document.hidden) lache(); else rDecor = 0; };
    const ECOUTES = [[cv, "pointerdown", appui], [cv, "pointermove", bouge], [cv, "pointerup", leve], [cv, "pointercancel", leve], [cv, "lostpointercapture", leve], [window, "keydown", enfonce], [window, "keyup", relache], [window, "blur", lache], [document, "visibilitychange", cache]];
    ECOUTES.forEach(([c, n, f]) => c.addEventListener(n, f)); const retirer = () => ECOUTES.forEach(([c, n, f]) => c.removeEventListener(n, f));

    /* ----- aides de dessin ----- */
    let res = 1; const im = (cle, w, h, a) => image(res, cle + (a === undefined ? "" : a), w, h, DESSINS[cle](a));
    const poser = (v, x, y, k, a, ky) => { if (a || ky) { ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); ctx.drawImage(v.c, -v.w / 2 * k, -v.h / 2 * k * (ky || 1), v.w * k, v.h * k * (ky || 1)); ctx.restore(); } else ctx.drawImage(v.c, x - v.w / 2 * k, y - v.h / 2 * k, v.w * k, v.h * k); };
    const lueur = (x, y, c, k, a, ky) => { if (ALLEGE.cran || a < 0.02) return; ctx.globalAlpha = Math.min(1, a); ctx.globalCompositeOperation = "lighter"; poser(im("halo", 80, 80, c), x, y, k, 0, ky); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; };
    const ombre = (x, z, r, a) => { const q = proj(x + r * 0.35, 0, z - r * 0.2), k = q[2] * r / 13; ctx.globalAlpha = Math.min(1, a === undefined ? D.ombre + 0.2 : a); poser(im("ombre", 40, 40), q[0], q[1], k, 0, 0.62); ctx.globalAlpha = 1; };
    const debris = (x, y, c, n, v, k) => { if (ALLEGE.cran) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = v * (0.35 + Math.random() * 0.75); parts.push({ x, y, vx: Math.cos(a) * u, vy: Math.sin(a) * u - v * 0.3, t: 0, m: 0.4 + Math.random() * 0.35, r: (1.4 + Math.random() * 2.4) * k, c: i % 4 ? c : "#FFFFFF", a: Math.random() * 6, w: (Math.random() - 0.5) * 14 }); } while (parts.length > 170) parts.shift(); };
    const mot = (x, y, m, c, k) => { bulles.push({ x: borne(x, 40, 320), y: Math.max(76, y), m, c, k: k || 1, t: 0 }); if (bulles.length > 9) bulles.shift(); };

    /* ----- ce que le cœur raconte ----- */
    function raconter() {
      for (const e of s.evts) {
        const q = proj(e.x, HV, Math.max(0, e.z)), c = Array.isArray(TEINTES[e.e]) ? TEINTES[e.e][0] : TEINTES[e.e] || C;
        if (e.k === "tir") recul = 1;
        else if (e.k === "mort") { const gros = e.r > 30; debris(q[0], q[1], c, gros ? 60 : 10, (gros ? 260 : 120) * q[2], q[2]); anneaux.push({ x: e.x, z: e.z, t: 0, c, r: gros ? 130 : 34 }); if (e.loin && !annonces.length) { mot(q[0], q[1] - 12, "Loin !", "#CFF3FF", 0.85); } if (gros) { flash(0.5); secousse = calme ? 0 : 0.4; vib("boum"); } else vib("ok"); if (e.serie && e.serie % 10 === 0 && e.serie > combo) { combo = e.serie; vedette("Série de " + e.serie, ["Geste sûr", "Asepsie parfaite", "Lot conforme", "Zone maîtrisée"][Math.min(3, e.serie / 10 - 1)], "#8DF0C4"); vib("bravo"); } }
        else if (e.k === "or") { debris(q[0], q[1], "#FFD84A", 22, 170 * q[2], 1); mot(q[0], q[1], "Gélule d'or", Y, 1.1); anneaux.push({ x: e.x, z: e.z, t: 0, c: "#FFD84A", r: 70 }); vib("bravo"); }
        else if (e.k === "cling") { debris(q[0], q[1] + 6, "#FFF6CF", 4, 90 * q[2], 0.8 * q[2]); }
        else if (e.k === "touche" || e.k === "pile") { debris(q[0], q[1], e.k === "pile" ? "#FFE45C" : c, e.k === "pile" ? 9 : 4, 110 * q[2], q[2]); if (e.k === "pile" && s.touchesP % 3 === 0) mot(q[0], q[1] - 18, "Pile !", Y, 0.9); }
        else if (e.k === "glace" || e.k === "brise") debris(q[0], q[1], "#E8FAFF", e.k === "brise" ? 26 : 5, 130 * q[2], q[2]);
        else if (e.k === "fuite" || e.k === "eclabousse") { secousse = calme ? 0 : 0.28; tDanger = horl; const y = proj(e.x, 0, 0); debris(y[0], y[1], e.k === "fuite" ? "#FF7A5C" : "#FFB03A", 16, 150, 1.1); mot(y[0], 470, e.k === "fuite" ? (e.serie >= 10 ? "Série rompue" : "Fuite !") : "Éclaboussé !", "#FFB0A0", 1.05); combo = 0; vib("rate"); }
        else if (e.k === "filtre") { mot(proj(e.x, 0, 0)[0], 470, "Retenue au filtre", "#8DF0C4", 1); anneaux.push({ x: e.x, z: 20, t: 0, c: "#6BE39A", r: 60 }); vib("tic"); }
        else if (e.k === "flux") flash(0.34);
        else if (e.k === "balaye") { vedette("Grand courant d'air", e.n + " d'un seul flux", "#BFF4FF"); vib("bravo"); }
        else if (e.k === "chaine") { mot(q[0], q[1] - 10, "Chaîne × " + (e.n + 1), "#FFB0EA", 1.15); anneaux.push({ x: e.x, z: e.z, t: 0, c: "#FFB0EA", r: 100 }); }
        else if (e.k === "crache" || e.k === "coulee") debris(q[0], q[1] + 8, "#FFB03A", 5, 80, q[2]);
        else if (e.k === "divise") debris(q[0], q[1], "#7FE08A", 5, 60, q[2]);
        else if (e.k === "leurre") { debris(q[0], q[1], "#B98CFF", 26, 170, 1); mot(q[0], q[1], "Sans ombre : un leurre", "#E5CCFF", 1); vib("rate"); }
        else if (e.k === "prise") { vedette(ARMES[e.a], { triple: "Trois gouttes en éventail", jet: "Traverse tout, seringue lourde", binome: "Le double contrôle : en miroir", filtre: "Retient deux fuites", froid: "Tout ralentit" }[e.a], COULA[e.a]); lueurPrise = 1; vib("bravo"); }
        else if (e.k === "lot") { vedette("Vague " + e.n + " sans fuite", "Lot conforme", "#8DF0C4"); vib("bravo"); }
        else if (e.k === "vague") { vedette("Vague " + e.n + " sur " + s.lots0, p.vagues[e.n - 1].filter(g => g[1] !== "or").map(g => NOMS[g[1]]).filter((x, i, L) => L.indexOf(x) === i).join(", ")); for (const g of p.vagues[e.n - 1]) if (AVIS[g[1]] && !VUS[g[1]]) { VUS[g[1]] = 1; avis = { t: 0, m: AVIS[g[1]] }; break; } }
        else if (e.k === "patron") { if (s.patron.phase !== 2) avis = { t: 0, m: p.patron === "peluche" ? "Le bouton doré compte triple" : "Tirez sur le nodule qui s'allume" }; else avis = { t: 0, m: "Le noyau est à nu : visez son milieu" }; vib("coup"); }
        else if (e.k === "melange") { if (!VUS.trio) { VUS.trio = 1; avis = { t: 0, m: "Un seul a une ombre : c'est lui" }; } }
        else if (e.k === "gagne") { flash(0.45); for (let i = 0; i < 5; i++) debris(60 + i * 60, 240, [Y, P, O, "#8DF0C4", B][i], 14, 230, 1.3); vib("fin"); }
      }
      s.evts.length = 0;
    }
    let lueurPrise = 0;

    /* ----- les contaminants ----- */
    function dFibre(e, q, k) { const c = TEINTES.fibre[e.id % 3], n = 12, L = [], a = e.age * 7 + e.id; for (let i = 0; i <= n; i++) { const u = i / n * 2 - 1; L.push([q[0] + (u * 17 + Math.sin(a + u * 3) * 2) * k, q[1] + Math.sin(a + u * 4.2) * 7.5 * k * (1 - 0.25 * Math.abs(u))]); } fil(ctx, L, "rgba(28,8,70,.92)", 7.6 * k); fil(ctx, L, c, 5 * k); fil(ctx, L.map(v => [v[0] - 0.8 * k, v[1] - 1.3 * k]), "rgba(255,255,255,.7)", 1.4 * k); }
    function dEnnemi(e) {
      const nage = calme ? 0 : Math.sin(e.age * 3 + e.id) * 2.5, q = proj(e.x, HV + nage, e.z), k = q[2] * 1.12, app = Math.min(1, e.age / 0.3), blanc = e.choc < 0.09 && !calme; ctx.globalAlpha = app;
      if (D.air && !e.patron && !D.noir) lueur(q[0], q[1], D.air, 0.62 * k, 0.16 * app); ctx.globalAlpha = app;
      if (e.e === "pous") poser(im("pous", 34, 34, e.id % 3), q[0], q[1], k, e.age * (e.id % 2 ? 1.3 : -1.3));
      else if (e.e === "miette") poser(im("miette", 28, 28, e.id % 3), q[0], q[1], k, e.age * 3);
      else if (e.e === "fibre") dFibre(e, q, k);
      else if (e.e === "grum") poser(im("grum", 46, 46, e.hp < e.hp0 ? 1 : 0), q[0], q[1], k, Math.sin(e.age * 1.4) * 0.3);
      else if (e.e === "spore") { const u = e.cyc % 2.5, o = u < 1.15 ? Math.max(0, 1 - u / 0.15) : Math.min(1, (u - 1.15) / 0.15), d = o * 9 * k; if (o > 0.3) lueur(q[0], q[1], "#FF8A3C", 0.75 * k, 0.7 * o); ctx.globalAlpha = app; poser(im("noyspore", 26, 26), q[0], q[1], k); poser(im("coque", 40, 40, 0), q[0] - d, q[1], k, -o * 0.35); poser(im("coque", 40, 40, 1), q[0] + d, q[1], k, o * 0.35); if (u > 0.85 && u < 1.15) { ctx.globalAlpha = 0.7; ctx.strokeStyle = "#FFD27A"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(q[0], q[1], 21 * k, 0, 6.3); ctx.stroke(); } }
      else if (e.e === "furt") { const ec = Math.abs(e.x - s.x) < 34 || e.saut > 1.35 ? 0.95 : D.noir ? 0.07 : 0.2; e.vis = (e.vis === undefined ? 0.5 : e.vis) + (ec - (e.vis === undefined ? 0.5 : e.vis)) * 0.12; ctx.globalAlpha = app * e.vis; poser(im("furt", 40, 40), q[0], q[1], k); }
      else if (e.e === "crach") { const g = 1 + 0.24 * (e.gonfle || 0); poser(im("crach", 50, 50), q[0], q[1], k * g, calme ? 0 : Math.sin(e.age * 2) * 0.12); poser(im("bec", 16, 16), q[0], q[1] + 7 * k * g, k * g * (1 + (e.gonfle || 0) * 0.5)); if (e.gonfle > 0) lueur(q[0], q[1] + 8 * k, "#FFB03A", 0.6 * k, e.gonfle * 0.9); }
      else if (e.e === "mito") { const u = e.div < 0.9 && e.gen < 2 ? 1 - e.div / 0.9 : 0; if (u > 0) { const t = calme ? 0 : Math.sin(e.age * 34) * u * 1.4; poser(im("mito", 32, 32), q[0] - (7 * u + t) * k, q[1], k * (1 - 0.12 * u)); poser(im("mito", 32, 32), q[0] + (7 * u + t) * k, q[1], k * (1 - 0.12 * u)); } else poser(im("mito", 32, 32), q[0], q[1], k * (1 + (calme ? 0 : Math.sin(e.age * 5) * 0.05))); }
      else if (e.e === "elec") { ctx.strokeStyle = "rgba(190,225,255,.85)"; ctx.lineWidth = 1.5; for (let j = 0; j < 3; j++) { const a0 = j * 2.1 + Math.floor(e.age * (calme ? 1 : 7)) * 1.7; ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = a0 + i * 0.28, r = (18 + (h1(i + j * 7 + Math.floor(e.age * (calme ? 1 : 9))) - 0.5) * 9) * k; ctx.lineTo(q[0] + Math.cos(a) * r, q[1] + Math.sin(a) * r); } ctx.stroke(); } lueur(q[0], q[1], "#5C8CFF", 0.85 * k, 0.5); ctx.globalAlpha = app; poser(im("elec", 34, 34), q[0], q[1], k); }
      else if (e.e === "squame") { const t = e.etat === 0 ? Math.cos(e.age * 2.1 + e.ph) : e.te < 0.45 ? 0 : 0; if (e.etat > 0) lueur(q[0], q[1], "#FF6A4A", 0.75 * k, 0.75); ctx.globalAlpha = app; poser(im("squame", 38, 28), q[0], q[1], k * (e.etat === 1 ? 1.12 : 1), e.etat === 2 ? 1.57 : t * 0.7, e.etat === 2 ? 0.8 : 0.5 + 0.5 * Math.abs(Math.sin(e.age * 2.1 + e.ph))); }
      else if (e.e === "bulle") { poser(im("bulle", 40, 40), q[0], q[1], k * (1 + (calme ? 0 : Math.sin(e.age * 4) * 0.04)), Math.sin(e.age) * 0.3); }
      else if (e.e === "or") { lueur(q[0], q[1], "#FFD84A", 0.9 * k, 0.8); ctx.globalAlpha = app; poser(im("or", 38, 34), q[0], q[1], k * 1.15, Math.sin(e.age * 4) * 0.4); }
      else if (e.e === "glace") { const z = proj(e.x, 14, e.z); poser(im("glace", 56, 56, 4 - Math.ceil(e.hp)), z[0], z[1], z[2] * 1.05); }
      else if (e.e === "peluche") {
        const f = e.r / 48, y = proj(e.x, e.r * 0.95 + (calme ? 0 : Math.abs(Math.sin(e.age * 3)) * 4), e.z), kk = y[2] * f, tr = e.roule && e.tr < 0.8 && !calme ? Math.sin(e.tr * 70) * 2 : 0; if (e.roule) lueur(y[0], y[1], "#FF5C7A", 2 * kk, 0.7); ctx.globalAlpha = 1; poser(im("peluche", 116, 116), y[0] + tr, y[1], kk, e.a * (e.roule ? 1 : 0.5)); 
        ctx.save(); ctx.translate(y[0] + tr, y[1] - 8 * kk); ctx.scale(kk * 1.5, kk * 1.5); yeux(ctx, 0, -6, 8, 6, e.roule || e.pv < s.patron.pv0 * 0.35); ctx.restore();
        const b = proj(e.x + e.bx, e.r * 0.6, e.z - e.r * 0.7); lueur(b[0], b[1], "#FFD84A", 0.7, 0.6); ctx.globalAlpha = 1; poser(im("bouton", 32, 32), b[0], b[1], b[2] * 1.15 * Math.max(0.75, f)); }
      else if (e.e === "nodule") { const o = e.ouvert ? 1 : 0; if (o) lueur(q[0], q[1], "#FFB02E", 1.3 * k, 0.9); ctx.globalAlpha = app; poser(im("nodule", 54, 54, o), q[0], q[1], k * (1 + (calme ? 0 : Math.sin(e.age * (o ? 9 : 2)) * 0.05))); }
      else if (e.e === "noyau") { const kk = proj(e.x, 40, e.z), f = (e.r / 38) * (1 + (e.gonfle && !calme ? Math.sin(e.age * 30) * 0.04 + 0.06 : Math.sin(e.age * 2.4) * 0.03)); ctx.globalAlpha = e.voile > 0 ? 0.55 : 1; poser(im("noyau", 96, 122), kk[0], kk[1], kk[2] * f, calme ? 0 : Math.sin(e.age * 1.7) * 0.07); }
      if (blanc && e.e !== "fibre") { ctx.globalAlpha = 0.5; ctx.globalCompositeOperation = "lighter"; const y = e.e === "peluche" ? proj(e.x, e.r, e.z) : q; poser(im("halo", 80, 80, "#FFFFFF"), y[0], y[1], e.r / 26 * y[2]); ctx.globalCompositeOperation = "source-over"; }
      ctx.globalAlpha = 1;
    }

    /* ----- la seringue : son chariot au logo, son corps de verre où l'on lit ce qu'il reste ----- */
    function dSeringue(x, vrai) {
      const b = proj(x, 14, 0), t = proj(x, 30, 62), dx = t[0] - b[0], dy = t[1] - b[1], a = Math.atan2(dx, -dy) + (vrai ? penche * 0.16 : -penche * 0.16), c = s.arme ? COULA[s.arme] : D.tir, r = calme ? 0 : recul * 3.5, danger = calme ? 0 : Math.max(0, 1 - (horl - tDanger) / 0.6);
      ombre(x, -8, 27, 0.75); lueur(b[0], b[1] - 8, c, 0.95 + 0.25 * lueurPrise, 0.4 + 0.5 * lueurPrise);
      ctx.save(); ctx.translate(b[0], b[1]); ctx.rotate(a); ctx.translate(0, r); if (!vrai) ctx.globalAlpha = 0.82;
      // le corps, du piston vers l'aiguille
      const L = 60, w = 12.5; rect(ctx, -w - 5, -19, 2 * w + 10, 5, rampe(ctx, -w, 0, w, 0, ["#6A6796", "#F5F4FC", "#8F8CB5"]), 2);
      ctx.fillStyle = rampe(ctx, -w, 0, w, 0, ["rgba(190,215,240,.92)", "rgba(255,255,255,.62)", "rgba(225,238,252,.5)", "rgba(130,160,205,.92)"]); ctx.beginPath(); ctx.roundRect(-w, -18 - L, 2 * w, L, [5, 5, 1, 1]); ctx.fill();
      const v = Math.max(0.02, liquide) * (L - 7); ctx.fillStyle = rampe(ctx, -w, 0, w, 0, [teinte(c, -0.42), teinte(c, 0.35), c, teinte(c, -0.5)]); ctx.beginPath(); ctx.roundRect(-w + 2, -18 - L + 3, 2 * w - 4, v, 3); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(0, -18 - L + 3 + v, w - 2, 2.2, 0, 0, 6.3); ctx.fill();
      rect(ctx, -w + 2, -18 - L + 4 + v, 2 * w - 4, 5, "#2B2450", 2); rect(ctx, -3, -18 - L + 9 + v, 6, Math.max(0, L - 9 - v), "rgba(140,140,180,.75)");
      ctx.strokeStyle = "rgba(38,7,109,.75)"; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 1; i < 7; i++) { const y = -18 - i * L / 7; ctx.moveTo(w - 1, y); ctx.lineTo(w - (i % 2 ? 6 : 9), y); } ctx.stroke(); rect(ctx, -w + 3, -18 - L + 5, 3.4, L - 10, "rgba(255,255,255,.75)", 1.7);
      ctx.beginPath(); ctx.roundRect(-w, -18 - L, 2 * w, L, [5, 5, 1, 1]); bord(ctx, 1.8, "rgba(28,8,70,.92)");
      const fers = s.arme === "triple" ? [-0.42, 0, 0.42] : [0]; for (const f of fers) { ctx.save(); ctx.translate(0, -18 - L); ctx.rotate(f); rect(ctx, -4, -7, 8, 8, c, 1.5); ctx.beginPath(); ctx.roundRect(-4, -7, 8, 8, 1.5); bord(ctx, 1.2); rect(ctx, -1.3, -21, 2.6, 15, rampe(ctx, -1.3, 0, 1.3, 0, ["#FFFFFF", "#8C8FB0"])); ctx.restore(); }
      ctx.restore(); ctx.save(); if (!vrai) ctx.globalAlpha = 0.82; poser(im("jeton", 58, 62, logoVu ? 1 : 0), b[0], b[1] + 3, 1); if (danger > 0) { ctx.globalAlpha = danger * 0.6; disque(ctx, b[0], b[1] + 3, 25, "#FF4A3A", 22); } ctx.restore();
      if (s.arme || s.filtre) { const q = s.arme ? s.reste / REG.duree : 1; ctx.strokeStyle = s.arme ? c : COULA.filtre; ctx.lineWidth = 3.4; ctx.lineCap = "round"; ctx.beginPath(); ctx.ellipse(b[0], b[1] + 3, 29, 26, 0, -1.57, -1.57 + 6.283 * q); ctx.stroke(); }
      if (recul > 0.5 && !s.fini) lueur(b[0] + Math.sin(a) * 100, b[1] - Math.cos(a) * 100, c, 0.32, (recul - 0.5) * 1.5);
    }
    function dFiole(f) { const q = proj(f.x, 26 + (calme ? 0 : Math.sin(f.t * 4) * 3), f.z), c = COULA[f.a], k = q[2] * 1.15; ombre(f.x, f.z, 15); lueur(q[0], q[1], c, k, 0.75); ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(k, k); ctx.rotate(calme ? 0 : Math.sin(f.t * 2.4) * 0.16);
      rect(ctx, -11, -13, 22, 28, rampe(ctx, -11, 0, 11, 0, [teinte(c, -0.35), "#FFFFFF", c, teinte(c, -0.45)]), 6); ctx.beginPath(); ctx.roundRect(-11, -13, 22, 28, 6); bord(ctx, 1.8); rect(ctx, -7, -21, 14, 9, rampe(ctx, -7, 0, 7, 0, ["#B47A10", "#FFF0A8", "#B47A10"]), 2.5); ctx.beginPath(); ctx.roundRect(-7, -21, 14, 9, 2.5); bord(ctx, 1.5); rect(ctx, -9, -6, 18, 15, C, 2);
      ctx.strokeStyle = N; ctx.lineWidth = 1.9; ctx.lineCap = "round"; ctx.beginPath(); if (f.a === "triple") { for (const u of [-5, 0, 5]) { ctx.moveTo(0, 7); ctx.lineTo(u, -3); } } else if (f.a === "jet") { ctx.lineWidth = 4; ctx.moveTo(0, 6); ctx.lineTo(0, -3); } else if (f.a === "binome") { ctx.moveTo(-4, 6); ctx.lineTo(-4, -3); ctx.moveTo(4, 6); ctx.lineTo(4, -3); } else if (f.a === "filtre") { for (const u of [-3, 1, 5]) { ctx.moveTo(-6, u); ctx.lineTo(6, u); } } else for (let i = 0; i < 3; i++) { const a = i * 1.047; ctx.moveTo(-Math.cos(a) * 6, 1.5 - Math.sin(a) * 6); ctx.lineTo(Math.cos(a) * 6, 1.5 + Math.sin(a) * 6); } ctx.stroke(); ctx.restore();
      if (f.z < 430) { const y = q[1] + 26 * k; rect(ctx, q[0] - 44, y - 8, 88, 16, "rgba(24,6,70,.86)", 8); texte(ctx, ARMES[f.a], q[0], y + 0.5, 11, "#FFFFFF"); } }
    function dRideau() {                                                          // le rideau à lanières : du plastique souple que l'air fait onduler
      const a = proj(-MX, 106, 300), b = proj(MX, 106, 300); rect(ctx, a[0], a[1] - 5, b[0] - a[0], 7, rampe(ctx, 0, a[1] - 5, 0, a[1] + 2, ["#F2F7FA", "#52687A"]), 2);
      for (let i = -3; i < 4; i++) { const x0 = 88 * (i - s.pale % 1), x1 = x0 + 31.7; if (x1 < -MX || x0 > MX) continue; const u0 = Math.max(-MX, x0), u1 = Math.min(MX, x1), o = calme ? 0 : Math.sin(horl * 2 + i * 2) * 4, A = proj(u0, 104, 300), Q = proj(u1, 104, 300), E = proj(u1 + o, 6, 300), F = proj(u0 + o, 6, 300); ctx.globalAlpha = 0.35; poly(ctx, [[F[0], F[1]], [E[0], E[1]], [E[0] + 8, E[1] + 14], [F[0] + 8, F[1] + 14]], "#08001E"); ctx.globalAlpha = 1; poly(ctx, [A, Q, E, F], rampe(ctx, A[0], 0, Q[0], 0, ["rgba(255,196,90,.9)", "rgba(255,240,190,.62)", "rgba(255,190,80,.72)", "rgba(190,110,30,.92)"])); poly(ctx, [A, Q, E, F]); bord(ctx, 1.3, "rgba(110,55,10,.8)"); fil(ctx, [[A[0] + 4, A[1] + 3], [F[0] + 4, F[1] - 3]], "rgba(255,255,255,.75)", 1.6); }
    }
    function dHelice() { const c = proj(0, 122, Z), k = c[2] * 100; roue += 0; ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(1, 0.7); ctx.beginPath(); ctx.arc(0, 0, k, 0, 6.3); ctx.clip(); ctx.rotate(calme ? 0.4 : horl * 1.5); for (let i = 0; i < 6; i++) { ctx.rotate(1.0472); ctx.fillStyle = i % 2 ? "#3E586A" : "#4B687C"; ctx.beginPath(); ctx.moveTo(4, -5); ctx.quadraticCurveTo(k * 0.6, -k * 0.34, k, -k * 0.12); ctx.lineTo(k, k * 0.2); ctx.quadraticCurveTo(k * 0.5, k * 0.12, 4, 5); ctx.fill(); } disque(ctx, 0, 0, 8, "#DDE9F0"); disque(ctx, 0, 0, 4, "#52687A"); ctx.restore(); }
    let voile = null;
    function dNoir() {                                                            // la coupure de courant : l'ombre partout, sauf dans le faisceau de la lampe
      const e = 0.25; if (!voile) voile = toile(W * e, H * e); const g = voile.getContext("2d"); g.setTransform(e, 0, 0, e, 0, 0); g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, W, H); g.fillStyle = "rgba(4,4,30," + (s.reussi ? 0.2 : 0.48) + ")"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "destination-out";
      const b = proj(s.x, 20, 20); for (const [l, a] of [[62, 0.45], [44, 0.5], [30, 0.6]]) { const f = proj(s.x - l, 0, Z), d = proj(s.x + l, 0, Z); g.fillStyle = "rgba(0,0,0," + a + ")"; g.beginPath(); g.moveTo(b[0] - 12, b[1] - 40); g.lineTo(f[0], f[1] - 40); g.lineTo(d[0], d[1] - 40); g.lineTo(b[0] + 12, b[1] - 40); g.fill(); } g.fillStyle = rond(g, b[0], b[1], 10, 95, ["rgba(0,0,0,.95)", "rgba(0,0,0,0)"]); g.fillRect(0, 0, W, H);
      for (const o of s.ondes.concat(anneaux)) { const q = proj(o.x, 20, o.z); g.fillStyle = rond(g, q[0], q[1], 2, 70 * q[2], ["rgba(0,0,0," + Math.max(0, 0.8 - o.t * 1.8) + ")", "rgba(0,0,0,0)"]); g.fillRect(0, 0, W, H); } ctx.imageSmoothingQuality = "high"; ctx.drawImage(voile, 0, 0, W, H);
      const f = proj(s.x, 0, Z), d = proj(s.x, 20, 60); if (!ALLEGE.cran) { ctx.globalCompositeOperation = "lighter"; const l = 34; poly(ctx, [[d[0] - 8, d[1] - 30], [f[0] - l * f[2] * 1.2, f[1] - 26], [f[0] + l * f[2] * 1.2, f[1] - 26], [d[0] + 8, d[1] - 30]], rampe(ctx, 0, f[1], 0, d[1], ["rgba(255,244,190,.05)", "rgba(255,244,190,.24)"])); ctx.globalCompositeOperation = "source-over"; }
    }
    function dSol() {                                                             // tout ce qui est posé à plat : visée, coulées, ombres
      if (!s.fini && !fiche) { for (const x of s.arme === "binome" ? [s.x, -s.x] : [s.x]) { ctx.lineWidth = 2; for (let i = 0; i < 12; i++) { const z = 60 + i * 44, a = proj(x + s.vent * 0.8 * z / REG.vg, 1, z), b = proj(x + s.vent * 0.8 * (z + 20) / REG.vg, 1, z + 20); ctx.globalAlpha = 0.5 * (1 - i / 14); ctx.strokeStyle = C; ctx.lineWidth = 2.4 * a[2]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } ctx.globalAlpha = 1; } }
      for (const c of s.coulees) { const l = c.l, A = proj(c.x - l, 1, 480), Q = proj(c.x + l, 1, 480), E = proj(c.x + l, 1, -40), F = proj(c.x - l, 1, -40); if (c.t < 1.05) { ctx.globalAlpha = 0.25 + 0.3 * (calme ? 0.6 : 0.5 + 0.5 * Math.sin(c.t * 14)); poly(ctx, [A, Q, E, F], "#FF5C4A"); ctx.globalAlpha = 0.9; ctx.setLineDash([9, 7]); poly(ctx, [A, Q, E, F]); bord(ctx, 2, "#FFD2C4"); ctx.setLineDash([]); ctx.globalAlpha = 1; } else { const u = Math.min(1, (c.t - 1.05) / 0.16), m = Math.max(0, 1 - (c.t - 1.25) / 0.35), z1 = 480 - 520 * u, J = proj(c.x + l, 1, z1), K = proj(c.x - l, 1, z1); ctx.globalAlpha = Math.min(1, m); const bords = [[], []]; for (let i = 0; i <= 14; i++) { const z = 480 + (z1 - 480) * i / 14; for (const k of [0, 1]) { const q = proj(c.x + (k ? 1 : -1) * (l + Math.sin(i * 1.9 + k * 2 + c.x) * 4), 2, z); bords[k].push([q[0], q[1]]); } } const T = bords[0].concat(bords[1].reverse()); lueur((J[0] + K[0]) / 2, J[1] - 20, "#A6FF5C", 1.6, m * 0.7); ctx.globalAlpha = Math.min(1, m); poly(ctx, T.map(q => [q[0], q[1] + 5]), "#1E4420"); poly(ctx, T, rampe(ctx, F[0], 0, E[0], 0, ["#4FA03E", "#A8EE62", "#8FDC50", "#3C8434"])); poly(ctx, T); bord(ctx, 1.8, "#1E4420"); for (let i = 0; i < 9; i++) { const z = 470 + (z1 - 470) * (i + 0.5) / 9, q = proj(c.x + (h1(i + c.x) - 0.5) * l * 1.3, 4, z), k = (2.5 + h1(i) * 4) * q[2]; disque(ctx, q[0], q[1], k, "rgba(225,255,170,.85)", k * 0.7); } fil(ctx, bords[0].map(q => [q[0] + 5, q[1]]), "rgba(255,255,255,.6)", 2); ctx.globalAlpha = 1; } }
      for (const e of s.E) { if (e.faux) continue; const nu = e.e === "furt" && D.noir; ombre(e.x, e.z, e.patron ? e.r * 1.05 : e.r, nu ? 0.95 : undefined); if (e.e === "furt") { const q = proj(e.x, 0, e.z); ctx.globalAlpha = 0.75; ctx.strokeStyle = "#C4CEFF"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(q[0] + 3, q[1], 14 * q[2], 8.5 * q[2], 0, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; } }
      for (const c of s.crachats) ombre(c.x, c.z, 9);
      for (const o of anneaux) { const u = o.t / 0.42, q = proj(o.x, 2, Math.max(-10, o.z)); lueur(q[0], q[1], o.c, o.r / 26 * q[2] * (0.6 + u * 0.5), (1 - u) * 0.8, 0.62); ctx.globalAlpha = (1 - u) * 0.85; ctx.strokeStyle = o.c; ctx.lineWidth = 3 * (1 - u) + 0.5; ctx.beginPath(); ctx.ellipse(q[0], q[1], o.r * q[2] * (0.35 + u), o.r * q[2] * (0.35 + u) * 0.62, 0, 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    function dTirs() {
      const c = s.arme ? COULA[s.arme] : D.tir;
      if (s.arme === "jet" && !s.fini && !fiche) { const A = proj(s.x, 26, 95), Q = proj(s.x, 26, Math.max(100, s.jetZ || Z)); for (const [w, k, a] of [[13, c, 0.4], [7.5, c, 0.9], [3, "#FFFFFF", 1]]) { ctx.globalAlpha = a; poly(ctx, [[A[0] - w, A[1]], [Q[0] - w * Q[2], Q[1]], [Q[0] + w * Q[2], Q[1]], [A[0] + w, A[1]]], k); } ctx.globalAlpha = 1; lueur(Q[0], Q[1], c, 0.8, 0.9); }
      for (const t of s.tirs) { if (t.z < 96) continue; const q = proj(t.x, HV, t.z), o = proj(t.x, 0, t.z); lueur(o[0], o[1], c, 0.34 * q[2], 0.5, 0.6); lueur(q[0], q[1], c, 0.5 * q[2], 0.75); if (!ALLEGE.cran) { const b = proj(t.x, HV, t.z - 34); ctx.globalAlpha = 0.45; ctx.strokeStyle = c; ctx.lineWidth = 3.6 * q[2]; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.globalAlpha = 1; } poser(im("goutte", 16, 24, c), q[0], q[1], q[2] * 1.25, Math.atan2(t.vx, REG.vg)); }
    }
    function dFlux() { if (s.flux <= 0) return; const u = 1 - s.flux / 0.75, z = u * (Z + 40); for (let i = 0; i < 4; i++) { const zz = z - i * 26; if (zz < 0 || zz > Z) continue; const a = proj(-MX, 0, zz), b = proj(MX, 0, zz), h = proj(0, 62, zz); ctx.globalAlpha = (0.62 - i * 0.14); ctx.fillStyle = rampe(ctx, 0, h[1], 0, a[1], ["rgba(210,250,255,0)", "rgba(190,245,255,.95)"]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(180, a[1] - 20 * a[2], b[0], b[1]); ctx.lineTo(b[0], h[1]); ctx.quadraticCurveTo(180, h[1] - 20 * a[2], a[0], h[1]); ctx.fill(); } ctx.globalAlpha = 1; }

    /* ----- le bandeau, le bouton du flux, les annonces ----- */
    function bandeau() {
      ctx.fillStyle = rampe(ctx, 0, 0, 0, 44, ["rgba(38,7,109,.97)", "rgba(28,6,84,.9)"]); ctx.beginPath(); ctx.roundRect(4, 4, W - 8, 38, 10); ctx.fill(); ctx.strokeStyle = "rgba(255,255,255,.16)"; ctx.lineWidth = 1; ctx.stroke();
      const nb = Math.max(s.viesMax, s.vies); for (let i = 0; i < nb; i++) { const x = 13 + (i % 5) * 15, y = nb > 5 ? (i < 5 ? 9 : 24) : 16, on = i < s.vies; ctx.globalAlpha = on ? 1 : 0.25; rect(ctx, x, y, 12, 12, on ? rampe(ctx, x, y, x + 12, y + 12, ["#FFFFFF", "#9CE8D0", "#3FB890"]) : "#6A5A9A", 3); if (on) { ctx.fillStyle = "#0F6B4E"; ctx.fillRect(x + 5, y + 2.5, 2, 7); ctx.fillRect(x + 2.5, y + 5, 7, 2); } ctx.globalAlpha = 1; } if (s.filtre) texte(ctx, "+" + s.filtre, 96, 16, 12, COULA.filtre);
      const x = 112, w = 156; if (p.patron) { const P0 = s.patron, u = P0 ? Math.max(0, P0.pv / P0.pv0) : 1; texte(ctx, p.patron === "peluche" ? "LE PELUCHEUX" : "SA MAJESTÉ BIOFILM", x + w / 2, 15, 10, "#FFD2E8"); rect(ctx, x, 24, w, 9, "rgba(0,0,0,.45)", 4.5); if (u > 0.02) rect(ctx, x + 1, 25, (w - 2) * u, 7, rampe(ctx, x, 0, x + w, 0, ["#FF5C7A", "#FFB03A", "#FFE45C"]), 3.5); }
      else { texte(ctx, s.vague < 0 ? "PRÊT" : "VAGUE " + (s.vague + 1) + " SUR " + s.lots0, x + w / 2, 15, 10, "#D9CCFF"); const l = (w - 4 * (s.lots0 - 1)) / s.lots0; let fait = 0; for (let i = 0; i < s.lots0; i++) { const tot = p.vagues[i].reduce((a, g) => a + (g[1] === "or" ? 0 : effectif(g[2], g[3] || 1, p.dens)), 0), u = borne((s.tues - fait) / tot, 0, 1); fait += tot; const xx = x + i * (l + 4); rect(ctx, xx, 24, l, 9, "rgba(0,0,0,.45)", 4.5); if (u > 0.05) rect(ctx, xx + 1, 25, (l - 2) * u, 7, s.soldes[i] && !s.fuiteVague[i] ? "#8DF0C4" : rampe(ctx, 0, 25, 0, 32, ["#FFF0A0", "#ECB93C"]), 3.5); } }
      const g = 1 + (calme ? 0 : 0.25 * Math.max(0, 1 - (horl - (s.tSerie || -9)) / 0.2)); if (s.serie !== s.serieVue) { if (s.serie > (s.serieVue || 0)) s.tSerie = horl; s.serieVue = s.serie; } ctx.save(); ctx.translate(320, 18); ctx.scale(g, g); texte(ctx, "× " + s.serie, 0, 0, 17, s.serie >= 30 ? "#8DF0C4" : s.serie >= 10 ? Y : C); ctx.restore(); texte(ctx, "SÉRIE", 320, 33, 8, "#D9CCFF");
      if (p.vent) { const v = s.vent / 46, n = Math.round(Math.abs(v) * 3); rect(ctx, 138, 47, 84, 17, "rgba(38,7,109,.82)", 8.5); texte(ctx, n ? (v < 0 ? "‹".repeat(n) + "  vent" : "vent  " + "›".repeat(n)) : "vent nul", 180, 55.5, 11, n > 1 ? "#FFC08A" : C); }
      // Le bouton du coup de flux.
      const u = s.jauge / REG.plein, plein = u >= 1, bat = plein && !calme ? 1 + Math.sin(horl * 7) * 0.05 : 1; if (plein) lueur(FX, FY, "#8DE8FF", 1.1, 0.75); ctx.save(); ctx.translate(FX, FY); ctx.scale(bat, bat); disque(ctx, 1, 3, FR, "rgba(8,0,40,.5)"); disque(ctx, 0, 0, FR, plein ? rampe(ctx, -20, -24, 20, 24, ["#F2FDFF", "#7FDCF5", "#2A8FC0"]) : rampe(ctx, -20, -24, 20, 24, ["#5A46A0", "#3A2584", "#241062"])); ctx.strokeStyle = "rgba(255,255,255,.22)"; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(0, 0, FR - 3, 0, 6.3); ctx.stroke(); if (u > 0) { ctx.strokeStyle = plein ? "#FFFFFF" : "#7FDCF5"; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(0, 0, FR - 3, -1.57, -1.57 + 6.283 * u); ctx.stroke(); }
      ctx.strokeStyle = plein ? "#0E3E66" : "rgba(255,255,255,.55)"; ctx.lineWidth = 2.6; for (const x of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(x, 6); ctx.bezierCurveTo(x - 5, 1, x + 5, -4, x, -10); ctx.stroke(); } texte(ctx, "FLUX", 0, 14.5, 8.5, plein ? "#0E3E66" : "rgba(255,255,255,.7)"); ctx.restore();
      if (plein && !tactile) texte(ctx, "espace", FX - 47, FY + 14, 10, C);
      if (s.arme || s.froid > 0) { const a = s.arme || "froid", q = s.arme ? s.reste / REG.duree : s.froid / (REG.duree - 2), m = ARMES[a]; rect(ctx, 8, 566, 104, 24, "rgba(24,6,70,.88)", 12); rect(ctx, 10, 568, Math.max(20, 100 * q), 20, COULA[a] + "55", 10); texte(ctx, m, 60, 578.5, 11.5, "#FFFFFF"); }
      if (s.vol < 3.5 && !s.arme && !s.fini && s.vague >= 0) { const q = proj(s.x, 0, 0); rect(ctx, borne(q[0] - 42, 6, 270), 556, 84, 17, "rgba(120,20,30,.88)", 8.5); texte(ctx, "Presque vide", borne(q[0], 48, 312), 564.8, 10.5, "#FFE0D8"); }
    }
    function avisTexte() {
      let y = 100; for (const a of annonces) { const u = a.t / 1.7, k = calme ? 1 : 0.7 + 0.3 * Math.min(1, a.t / 0.18) + 0.08 * Math.sin(Math.min(1, a.t / 0.3) * Math.PI); ctx.save(); ctx.globalAlpha = Math.min(1, a.t / 0.12, (1 - u) * 9); ctx.translate(180, y); ctx.scale(k, k); ctx.font = "800 19px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(24,6,70,.95)"; ctx.lineWidth = 6; ctx.strokeText(a.m, 0, 0); ctx.fillStyle = a.c; ctx.fillText(a.m, 0, 0); if (a.st) { ctx.font = "800 12.5px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.lineWidth = 4.5; ctx.strokeText(a.st, 0, 19); ctx.fillStyle = "#FFFFFF"; ctx.fillText(a.st, 0, 19); } ctx.restore(); y += 42; }
      if (avis) { const ya = p.vent ? 66 : 48; ctx.globalAlpha = Math.min(1, avis.t / 0.2, (4 - avis.t) * 3); ctx.font = "800 12.5px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; const l = ctx.measureText(avis.m).width + 26; rect(ctx, 180 - l / 2, ya, l, 25, "rgba(24,6,70,.92)", 12.5); ctx.strokeStyle = Y; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(180 - l / 2, ya, l, 25, 12.5); ctx.stroke(); texte(ctx, avis.m, 180, ya + 13, 12.5, "#FFF6CF"); ctx.globalAlpha = 1; }
      for (const b of bulles) { const u = b.t / 0.95; ctx.globalAlpha = Math.min(1, (1 - u) * 3); ctx.font = "800 " + 13 * b.k + "px 'Bricolage Grotesque','Trebuchet MS',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round"; ctx.strokeStyle = "rgba(24,6,70,.92)"; ctx.lineWidth = 4; const y = b.y - (calme ? 0 : u * 24); ctx.strokeText(b.m, b.x, y); ctx.fillStyle = b.c; ctx.fillText(b.m, b.x, y); ctx.globalAlpha = 1; }
    }
    function dFiche() {
      ctx.fillStyle = "rgba(14,2,48,.6)"; ctx.fillRect(0, 0, W, H); ctx.fillStyle = rampe(ctx, 0, 84, 0, 500, ["#3A1A92", "#26076D"]); ctx.beginPath(); ctx.roundRect(18, 76, 324, 420, 20); ctx.fill(); ctx.strokeStyle = Y; ctx.lineWidth = 2.4; ctx.stroke(); texte(ctx, "Aucune particule ne passe", 180, 104, 20, Y);
      const L = [["La seringue tire toute seule", tactile ? "Glissez le doigt n'importe où pour la déplacer" : "Souris, ou flèches gauche et droite"], ["Elle se vide si vous arrosez", "Chaque goutte utile la remplit : visez"], ["Jauge pleine : coup de flux", tactile ? "Bouton rond, en bas à droite : tout recule" : "Clic ou espace : tout recule"], ["Attrapez les fioles", "Chacune change votre façon de tirer"]];
      L.forEach((l, i) => { const y = 148 + i * 64; disque(ctx, 54, y, 23, "rgba(255,255,255,.12)"); ctx.save(); ctx.translate(54, y);
        if (i === 0) { ctx.drawImage(im("jeton", 58, 62, logoVu ? 1 : 0).c, -17, -18, 34, 36); fil(ctx, [[-22, 0], [-27, 0]], Y, 3); fil(ctx, [[22, 0], [27, 0]], Y, 3); } else if (i === 1) { rect(ctx, -7, -16, 14, 30, "rgba(255,255,255,.85)", 3); rect(ctx, -5, -14, 10, 14, "#3FB7FF", 2); poser(im("goutte", 16, 24, "#3FB7FF"), 13, -8, 0.8); } else if (i === 2) { disque(ctx, 0, 0, 16, "#7FDCF5"); for (const x of [-6, 0, 6]) { ctx.strokeStyle = "#0E3E66"; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x, 8); ctx.bezierCurveTo(x - 4, 2, x + 4, -3, x, -9); ctx.stroke(); } } else { rect(ctx, -9, -8, 18, 22, rampe(ctx, -9, 0, 9, 0, ["#7A4AD0", "#FFFFFF", "#B98CFF"]), 5); rect(ctx, -6, -15, 12, 8, Y, 2); } ctx.restore(); texte(ctx, l[0], 88, y - 9, 14.5, "#FFFFFF", "left"); texte(ctx, l[1], 88, y + 10, 11.2, "#D9CCFF", "left"); });
      texte(ctx, "Mieux scorer : toucher loin, tenir la série,", 180, 396, 11.8, "#FFD9F2"); texte(ctx, "peu de gouttes perdues, des vagues sans fuite", 180, 412, 11.8, "#FFD9F2"); const k = calme ? 1 : 1 + Math.sin(horl * 4) * 0.02; ctx.save(); ctx.translate(180, 456); ctx.scale(k, k); rect(ctx, -104, -19, 208, 38, Y, 19); texte(ctx, "Touchez pour commencer", 0, 1, 15, N); ctx.restore();
    }

    function dessiner(dt) {
      res = cv.width / W; if (!decor || rDecor !== res || logoVu !== logoOk()) { logoVu = logoOk(); if (rDecor !== res || logoVu) decor = peindre(p.lieu, res); rDecor = res; }
      ctx.save(); if (secousse > 0) ctx.translate(Math.sin(horl * 71) * secousse * 14, Math.cos(horl * 57) * secousse * 9);
      ctx.drawImage(decor, 0, 0, W, H); if (D.helice) dHelice();
      if (!ALLEGE.cran) { ctx.fillStyle = D.poudre; for (let i = 0; i < 26; i++) { const t = calme ? 0 : horl * (8 + h1(i) * 16), z = Z - (h1(i + 5) * 620 + t) % 620, q = proj((h1(i + 9) - 0.5) * 320 + Math.sin(horl * 0.6 + i) * (calme ? 0 : 12) + (p.vent ? ((horl * s.vent * 0.4) % 60) : 0), 40 + h1(i + 2) * 120, z); ctx.globalAlpha = 0.28 + 0.4 * h1(i + 14); ctx.beginPath(); ctx.arc(q[0], q[1], (0.8 + h1(i + 3) * 1.4) * q[2], 0, 6.3); ctx.fill(); } ctx.globalAlpha = 1; }
      if (p.vent && !calme) { ctx.strokeStyle = "rgba(255,240,210,.35)"; ctx.lineWidth = 1.6; for (let i = 0; i < 9; i++) { const v = s.vent, x = ((h1(i) * 400 + horl * v * 5) % 400 + 400) % 400 - 200, q = proj(x, 50 + h1(i + 4) * 60, 60 + i * 60), l = v * 0.8 * q[2]; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.quadraticCurveTo(q[0] + l / 2, q[1] - 3, q[0] + l, q[1] + 1); ctx.stroke(); } }
      dSol(); const L = s.E.slice().sort((a, b) => b.z - a.z); let rid = !p.pales; for (const e of L) { if (!rid && e.z < 300) { dRideau(); rid = true; } dEnnemi(e); } if (!rid) dRideau();
      if (D.noir) dNoir(); dTirs(); for (const c of s.crachats) { const q = proj(c.x, HV, c.z); lueur(q[0], q[1], "#FF7A3C", 0.75 * q[2], 0.8); poser(im("crachat", 22, 22), q[0], q[1], q[2] * 1.15); } for (const f of s.fioles) dFiole(f); dFlux();
      if (s.arme === "binome") dSeringue(-s.x, false); if (s.filtre) { const a = proj(-MX, 0, 34), b = proj(MX, 46, 34); ctx.globalAlpha = 0.18 + 0.12 * s.filtre; ctx.fillStyle = rampe(ctx, 0, b[1], 0, a[1], ["#D8FFE8", "#3FB890"]); ctx.fillRect(a[0], b[1], b[0] - a[0], a[1] - b[1]); ctx.strokeStyle = "#D8FFE8"; ctx.lineWidth = 1; ctx.beginPath(); for (let x = a[0]; x < b[0]; x += 12) { ctx.moveTo(x, b[1]); ctx.lineTo(x, a[1]); } ctx.stroke(); ctx.globalAlpha = 1; } dSeringue(s.x, true);
      for (const q of parts) { const u = q.t / q.m; ctx.globalAlpha = 1 - u * u; ctx.fillStyle = q.c; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.a); ctx.fillRect(-q.r, -q.r * 0.7, q.r * 2, q.r * 1.4); ctx.restore(); } ctx.globalAlpha = 1;
      if (s.froid > 0) { ctx.globalAlpha = Math.min(1, s.froid) * 0.55; ctx.fillStyle = rond(ctx, 180, 300, 170, 380, ["rgba(190,240,255,0)", "rgba(215,248,255,.95)"]); ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
      const dg = s.fini ? 0 : s.vies <= 2 ? 0.34 : 0, d2 = Math.max(dg, Math.max(0, 1 - (horl - tDanger) / 0.5) * 0.6); if (d2 > 0.02) { ctx.fillStyle = rond(ctx, 180, 320, 190, 400, ["rgba(255,40,40,0)", "rgba(255,40,40," + d2 + ")"]); ctx.fillRect(0, 0, W, H); }
      if (eclair > 0.01) { ctx.globalAlpha = Math.min(0.55, eclair); ctx.fillStyle = "#F4FBFF"; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; } ctx.restore();
      if (fiche) return dFiche(); bandeau(); avisTexte();
      if (s.fini) { const u = Math.min(1, tFin / 0.3); ctx.globalAlpha = u; rect(ctx, 40, 250, 280, 74, s.reussi ? "rgba(20,96,72,.95)" : "rgba(116,22,42,.95)", 18); ctx.strokeStyle = s.reussi ? "#8DF0C4" : "#FFB0A0"; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(40, 250, 280, 74, 18); ctx.stroke(); texte(ctx, s.reussi ? (p.patron ? "Patron vaincu" : "Zone propre") : "Zone contaminée", 180, 277, 23, "#FFFFFF"); texte(ctx, s.reussi ? (s.fuites ? "Lot libéré" : "Lot libéré, sans une fuite") : "Trop de fuites, lot refusé", 180, 303, 13, s.reussi ? "#CFFFE8" : "#FFE0D8"); ctx.globalAlpha = 1; }
    }

    /* ----- la boucle : le temps réel, avancé par petits pas fixes, même sur un appareil lent ----- */
    let avant = performance.now(), reste = 0, lentT = 0, ips = 60;
    const arret = boucle(() => {
      const t = performance.now(), brut = Math.min(0.25, (t - avant) / 1000); avant = t; horl += brut; if (brut > 0.001) ips += (1 / brut - ips) * Math.min(1, brut * 2.5);
      if (!ALLEGE.fige && horl > 1.5) { lentT = ips < 40 ? lentT + brut : 0; if (lentT > 2 && ALLEGE.cran < 2) { ALLEGE.cran++; lentT = 0; } }
      if (ALLEGE.cran) { const w = Math.round(parseFloat(cv.style.width) * DEFINITION[ALLEGE.cran]); if (w && cv.width > w + 1) { cv.width = w; cv.height = Math.round(w * H / W); ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0); } }
      if (!fiche && !s.fini) { reste += brut; const x0 = s.x; let n = 0; while (reste >= PAS && n++ < 40) { reste -= PAS; pas(s); if (s.fini) break; } penche += (borne((s.x - x0) / Math.max(0.004, brut) / 400, -1, 1) - penche) * Math.min(1, brut * 10); raconter(); const v = score(s); if (v !== dit) { dit = v; if (opt.onScore) try { opt.onScore(v); } catch (e) {} } if (s.fini) finir(); } else if (s.fini) tFin += brut;
      liquide += (s.vol / REG.volume - liquide) * Math.min(1, brut * 14); recul = Math.max(0, recul - brut * 9); lueurPrise = Math.max(0, lueurPrise - brut * 1.6); secousse = Math.max(0, secousse - brut); eclair = Math.max(0, eclair - brut * 2.4);
      for (const q of parts) { q.t += brut; q.vy += 230 * brut; q.x += q.vx * brut; q.y += q.vy * brut; q.a += q.w * brut; } for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].m) parts.splice(i, 1);
      for (const b of bulles) b.t += brut; while (bulles.length && bulles[0].t > 0.95) bulles.shift(); for (const o of anneaux) o.t += brut; for (let i = anneaux.length - 1; i >= 0; i--) if (anneaux[i].t > 0.42) anneaux.splice(i, 1); for (const a of annonces) a.t += brut; while (annonces.length && annonces[0].t > 1.7) annonces.shift(); if (avis && (avis.t += brut) > 4) avis = null;
      dessiner(brut);
    });
    function finir() { clos = true; mem.reserve = reserveApres(s); minuterie = setTimeout(() => { arret(); liberer(); retirer(); opt.onFin({ reussi: s.reussi, score: score(s), detail: detail(s), stats: stats(s) }); }, 1500); }
    try { cv.focus({ preventScroll: true }); } catch (e) {}
    const stop = () => { clos = true; clearTimeout(minuterie); arret(); liberer(); retirer(); };
    stop.partie = s; stop.allege = ALLEGE; Object.defineProperty(stop, "eclats", { get: () => eclats }); Object.defineProperty(stop, "fiche", { get: () => fiche });      // pour le banc d'essai seulement
    return stop;
  }
  PharmacoArcadeNiveaux.tir.jouer = jouer;
})();
