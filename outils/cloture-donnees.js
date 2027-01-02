/* Réponse FICTIVE de /api/enigme (detail: true) au 5 janvier, pour la maquette et le banc du film de clôture : aucun vrai joueur.
   donneesCloture({ groupe, moi, nb }) : groupe restreint ou non, rang du joueur identifié (-1 : personne), nombre de joueurs. */
(() => {
  const NOMS = ["Gélulix", "Hottentic", "Fiolette", "Bain-Marie", "Pipetine", "Pastillou", "Vortexa", "Compressor", "Béchérel", "Spatulon", "Ampoulette", "Gradué", "Mortimer", "Seringa", "Ludomycine", "Opercule", "Flaconnette", "Titrator", "Bulle", "Sachetine", "Tamisoux", "Étiquette", "Parafilm", "Agitatrice", "Dosette", "Burette", "Filtrix", "Capsulon", "Lyophile", "Centrifugette", "Cuvette", "Pilulier", "Erlenmeyer", "Goupillon", "Verrine", "Calibrix", "Tubulure", "Poudrette", "Excipient", "Stérilia"];
  const R = (i, k) => { const x = Math.sin(i * 91.7 + k * 37.3 + 4.1) * 9973.13; return x - Math.floor(x); };
  const JEUX = { 1: "bowling", 3: "tir", 5: "flipper", 6: "tennis", 8: "labyrinthe", 10: "basket", 11: "pastilles", 13: "volley", 15: "haies", 16: "étagères", 18: "twirling", 20: "tour", 21: "seringue", 23: "minigolf", 12: "biathlon", 14: "haltérophilie", 17: "handball", 19: "vélo", 22: "natation", 25: "badminton" };
  const QUIZ = [2, 4, 7, 9, 12, 14, 17, 19, 22, 24], PD = { 1: 9, 6: 9, 11: 9, 15: 9, 20: 9, 25: 12 }, BT = { 21: 20, 23: 20, 24: 20, 25: 40 };
  globalThis.donneesCloture = (o = {}) => {
    const n = o.nb || (o.groupe ? 6 : 24), EP = [];
    for (let j = 1; j <= 25; j++) { if (QUIZ.includes(j)) EP.push({ id: "q" + j, f: "q", titre: "Cinq questions du " + j, jour: j, max: 20 }); if (JEUX[j]) EP.push({ id: "j" + j, f: "j", titre: "Jeu d'adresse : " + JEUX[j], jour: j, max: 20 }); if (PD[j]) EP.push({ id: "c" + j, f: "c", titre: "Pharmadoku du " + j, jour: j, max: PD[j] }); if (BT[j]) EP.push({ id: "b" + j, f: "b", titre: "Blind test du " + j, jour: j, max: BT[j] }); }
    EP.forEach(e => { e.statut = "close"; });
    const enq = [31, 27, 34, 22, 29];
    let L = Array.from({ length: n }, (_, i) => { const ev = {}, t = .94 - i / n * .62; for (const e of EP) { const fo = R(i, e.jour + 50) > .95 - i / n * .5; if (fo) continue; const forme = .5 + .5 * Math.sin(e.jour / 25 * 6 + i * 1.7); ev[e.id] = { p: Math.round(e.max * Math.max(0, Math.min(1, t * (.62 + .45 * forme) + (R(i, e.jour) - .5) * .5))), ok: 1, sur: 1 }; const x = ev[e.id], k = x.p / e.max; if (e.f === 'q') { x.sur = 5; x.ok = Math.round(5 * k); } if (e.f === 'j') { x.t = 1 + Math.floor(R(i, e.jour + 9) * 3); } if (e.f === 'c') { x.sur = e.max > 9 ? 4 : 3; x.ok = Math.round(x.sur * k); } if (e.f === 'b') { x.sur = e.max / 2; x.ok = Math.min(x.sur, Math.round(x.sur * k * 1.15)); const a = Math.round(x.ok * .55), b2 = Math.round(x.ok * .3); x.v = [a, Math.min(b2, x.ok - a), Math.max(0, x.ok - a - b2)]; } }
      const b = i % 5, pe = o.groupe ? Math.round(12 + R(i, 9) * 20) : R(i, 3) > .12 ? enq[b] : 0, s = Object.values(ev).reduce((a, x) => a + x.p, 0);
      const fam = k => EP.filter(e => e.f === k && ev[e.id]).reduce((a, e) => a + ev[e.id].p, 0);
      return { p: NOMS[i % NOMS.length] + (i >= NOMS.length ? i : ""), a: [i % 41, (i * 7 + 2) % 20, (i * 5 + 1) % 38, 0, i % 4 === 3 ? (i * 3 + 2) % 38 : 0], b: o.groupe ? undefined : b, pts: s + pe, pe, pqq: fam('q'), pct: fam('c'), pbt: fam('b'), pj: fam('j'), pq: fam('q') + fam('c') + fam('b'), cl: 20, ev }; });
    L.sort((a, b) => b.pts - a.pts || a.p.localeCompare(b.p, "fr")); if (o.exaequo && L.length > 4) { const k = L[1].pts - L[2].pts; L[2].pts += k; L[2].pe += k; }
    L.forEach((x, i) => { x.rang = i && x.pts === L[i - 1].pts ? L[i - 1].rang : i + 1; });
    const moi = o.moi === undefined ? 5 : o.moi, TIT = ["Les Flacons vengeurs", "Les Doses pures", "Les Zélés du sas", "Hotte couture", "Les Agités du bocal"];
    const B = o.groupe ? [] : [0, 1, 2, 3, 4].map(b => { const M = L.filter(x => x.b === b), moy = M.length ? Math.round(M.reduce((s, x) => s + x.pts - x.pe, 0) / M.length * 10) / 10 : 0; return { b, n: M.length, actifs: M.length, moy, enq: enq[b], tot: Math.round((moy + enq[b]) * 10) / 10, titre: TIT[b], embleme: [0, 1, 3, 9, 4][b] }; });
    return { jour: 36, groupe: o.groupe || undefined, prenom: moi >= 0 && L[moi] ? L[moi].p : undefined, profil: moi >= 0 && L[moi] ? { a: L[moi].a, b: L[moi].b } : undefined, portes: Array.from({ length: 25 }, (_, i) => ({ n: i + 1, etat: "close" })), classement: L, brigades: B, epreuves: EP };
  };
})();
