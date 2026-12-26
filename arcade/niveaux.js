/* Mode arcade : la durée d'un niveau et ce qui durcit d'un niveau à l'autre, jeu par jeu.
   d(n) : durée du niveau en secondes ; r(n) : réglages du jeu pour ce niveau (n = 0 au premier), posés dans PharmacoJeux._coeur[cle]
   le temps du niveau puis remis à l'identique : jeux.js n'est pas modifié. c : score brut à atteindre, niveau par niveau
   (étalonné par etalon-niveaux.js) ; au-delà, l'objectif reste celui du dernier niveau, réglages au plus dur. */
(function (root) {
  const b = (x, a, z) => Math.max(a, Math.min(z, x)), dec = x => Math.round(x * 1000) / 1000;
  const SG = [[46, 60, 0, .75, 0, 1], [42, 75, 0, .85, 0, -2], [40, 80, 22, .8, 1.2, 2], [37, 80, 32, .85, 1.4, -2.5], [36, 75, 34, .8, 1.3, 3], [33, 80, 38, .9, 1.5, -2]];
  const N = {
    bowling: { cle: "REGL", d: () => 50, r: n => ({ sl: 34 + 1.5 * n, sv: dec(2 + .1 * n), hate: dec(.06 + .008 * n) }) },
    flipper: { cle: "REGL_FLIPPER", d: () => 40, r: n => ({ g: 760 + 45 * n, vmax: 900 + 40 * n, perte: 30 + 4 * n }) },
    tennis: { cle: "REGL_TENNIS", d: () => 45, r: n => ({ v0: 270 + 14 * n, robot: 160 + 11 * n, erreur: b(26 - 1.5 * n, 10, 26) }) },
    labyrinthe: { cle: "REGL_LABY", d: () => 35, r: n => ({ germe: dec(3.5 + .2 * n), fige: dec(b(4.6 - .3 * n, 2, 5)) }) },
    basket: { cle: "REGL_BASKET", d: () => 30, r: n => ({ v0: 55 + 13 * n, vmax: 120 + 12 * n, demi: 44 - 1.8 * n, dmin: 26 }) },
    penalty: { cle: "REGL_PENALTY", d: () => 30, r: n => ({ tirs: 5, vit: 20 + 14 * n, reac: dec(b(.24 - .015 * n, .08, .3)), rg: dec(16.5 + .8 * n) }) },
    volley: { cle: "REGL_VOLLEY", d: () => 45, r: n => ({ robot: 145 + 11 * n, reflexe: dec(b(.33 - .018 * n, .12, .4)), erreur: b(12 - .8 * n, 3, 12) }) },
    haies: { cle: "REGL_HAIES", d: n => dec(25 + n / 100), r: n => ({ v0: 175 + 13 * n, vmax: 255 + 14 * n, ecart: 285 - 6 * n }) },
    etageres: { cle: "REGL_ETAGERES", d: () => 40, r: n => ({ bobine: 84 + 7 * n, cadence: dec(2.7 - .15 * n), presse: dec(1.9 - .1 * n) }) },
    pastilles: { cle: "REGL_PASTILLES", d: () => 45, r: n => ({ germe: dec(1.2 + .2 * n), flair: 3 + Math.floor(n / 2), pGerme: dec(.1 + .015 * n) }) },
    twirling: { cle: "REGL_TWIRLING", d: () => 30, r: n => { const k = 1.12 - .045 * n, x = v => dec(v * k); return { juste: dec(b(.2 - .008 * n, .11, .2)), dA: x(1.1), dB: [x(.8), x(.95), x(1.4)], eC: [x(.48), x(.54), x(.6)], eD: [x(.4), x(.44), x(.5)] }; } },
    tour: { cle: "REGL_TOUR", d: () => 30, r: n => ({ w0: dec(1.9 + .17 * n), wmax: dec(3 + .22 * n), tol: 30 - 1.5 * n }) },
    seringue: { cle: "REGL_SERINGUE", d: () => 32, r: n => ({ series: 3, niv: [0, 1, 2].map(i => { const k = Math.min(5, i + Math.floor(n / 2)), q = SG[k], f = 1 - .02 * n; return { ser: i, r: Math.round(q[0] * f), ax: q[1], ay: q[2], wx: dec(q[3] * (1 + .05 * n)), wy: q[4], vent: q[5], raf: n > 5 ? 1 : 0, wraf: 1.6 }; }) }) },
    minigolf: { cle: "REGL_MINIGOLF", d: n => b(80 - 5 * n, 40, 80), r: n => ({ vcap: 330 - 12 * n, rt: dec(13.6 - .3 * n) }) },
    halterophilie: { cle: "REGL_HALTEROPHILIE", d: () => 90, r: n => ({ barres: 2, marge: dec(1.5 - .03 * n), fen: dec(b(.32 - .02 * n, .14, .32)), houle1: dec(.8 + .12 * n), large: dec(b(.46 - .02 * n, .28, .5)) }) },
    handball: { cle: "REGL_HANDBALL", d: () => 40, r: n => ({ react0: dec(b(.42 - .025 * n, .16, .42)), vd0: dec(1.9 + .18 * n), R0: dec(.25 + .015 * n), garde0: dec(.14 + .03 * n) }) },
    velo: { cle: "REGL_VELO", d: () => 45, r: n => ({ vert: [76 + n, 106 - n], grace: dec(b(1 - .07 * n, .3, 1)), reserve: 5600 - 250 * n }) },
    biathlon: { cle: "REGL_BIATHLON", d: n => 150 - 4 * n, r: n => ({ fen: [dec(.82 + .012 * n), dec(1.18 - .012 * n)], seances: [{ nom: "couché", duree: 20, r: dec(4.6 - .2 * n), souffle: 3, tremble: 4 + .6 * n, roulis: 1, roulisT: .7, vent: dec(.5 + .25 * n) }, { nom: "debout", duree: 22, r: dec(6.6 - .25 * n), souffle: 5, tremble: 8 + n, roulis: 4.5, roulisT: .4, vent: dec(2 + .3 * n) }] }) },
    tir: { cle: "REGL", d: () => 60, r: n => ({ chute: 85 + 5 * n, pas: dec(.9 - .02 * n), acc: dec(3 + .1 * n), portee: dec(b(2 - .1 * n, 0, 2)) }) },
    badminton: { cle: "REGL_BADMINTON", d: () => 45, r: n => ({ robot: 190 + 13 * n, erreur: dec(b(.17 - .012 * n, .05, .2)), reflexe: dec(b(.24 - .012 * n, .1, .3)), malice: dec(b(.2 + .05 * n, .2, .7)) }) },
    natation: { cle: "REGL_NATATION", d: n => 90 - 2 * n, r: n => ({ fen: [dec(.82 + .012 * n), dec(1.24 - .015 * n)], o2Nage: dec(7 + .5 * n), zone: dec(2.4 - .08 * n) }) },
  };
  const DUR = {"bowling": "La seringue de garde balaie plus vite et plus large", "flipper": "La bille tombe plus vite", "tennis": "L'automate court plus vite et se trompe moins", "labyrinthe": "Les germes accélèrent", "basket": "Le pilulier file et rétrécit", "penalty": "Le gardien réagit plus tôt et couvre plus large", "volley": "L'automate court plus vite et se trompe moins", "haies": "La course accélère, les obstacles se rapprochent", "etageres": "Les bobines roulent plus vite et plus nombreuses", "pastilles": "Les germes accélèrent et vous repèrent de plus loin", "twirling": "Le tempo monte, la fenêtre se resserre", "tour": "Le palan balance plus vite", "seringue": "Le septum rétrécit et bouge davantage", "minigolf": "Moins de temps, trou plus exigeant", "halterophilie": "Barre plus lourde, équilibre plus instable", "handball": "Défense et gardien plus vifs", "velo": "Zone verte plus étroite, moins de réserve", "biathlon": "Cibles plus petites, plus de vent, moins de temps", "tir": "Les particules tombent plus vite et plus serrées", "badminton": "L'automate court plus vite, se trompe moins et smashe plus", "natation": "Rythme plus strict, souffle plus court"};
  for (const k in DUR) N[k].dur = DUR[k];
  const MAX = 9; // les réglages ne durcissent plus après le dixième niveau
  for (const k of Object.keys(N)) { const r = N[k].r, d = N[k].d; N[k].r = n => r(Math.min(n, MAX)); N[k].d = n => d(Math.min(n, MAX)); }
  const C = {bowling:[31,39,49,62,63,63,64,64,66,67],flipper:[130,170,240,340,370,410,460,500,580,670],tennis:[3,3,4,4,4,4,4,4,4,4],labyrinthe:[56,60,65,70,71,72,73,74,75,77],basket:[5,8,11,17,22,29,38,49,56,64],penalty:[260,330,430,550,560,560,570,570,590,600],volley:[2,2,3,3,3,3,3,3,3,3],haies:[200,300,450,660,820,1050,1300,1600,1750,1900],etageres:[95,120,160,200,220,240,260,280,290,290],pastilles:[200,230,270,330,360,390,430,480,510,540],twirling:[20,31,50,78,100,140,180,230,250,280],tour:[350,430,520,630,730,840,970,1100,1150,1150],seringue:[340,410,500,620,640,660,680,700,710,730],minigolf:[200,340,580,650,740,750,770,780,800,810],halterophilie:[550,610,680,820,990,990,1000,1000,1000,1050],handball:[840,1050,1250,1550,1650,1750,1850,2000,2050,2050],velo:[510,610,710,840,930,1000,1150,1250,1250,1300],biathlon:[1000,1100,1150,1550,2050,2100,2100,2100,2150,2150],tir:[430,450,460,480,490,500,510,530,530,540],badminton:[190,270,380,530,580,630,690,750,770,800],natation:[1050,1250,1450,1700,2000,2000,2050,2050,2050,2100]};
  for (const k in C) N[k].c = C[k];
  // Score d'un niveau : 1 000 points quand l'objectif est tout juste atteint, au prorata en dessous et au-dessus (3 000 au plus),
  // multipliés par le niveau (x1, x1,5, x2…). La même échelle pour tous les jeux.
  const cible = (nom, n) => { const c = N[nom].c; return c[Math.min(n, c.length - 1)]; };
  const coef = n => 1 + n / 2;
  const points = (nom, n, brut) => Math.round(Math.min(3, brut / cible(nom, n)) * 100 * coef(n)) * 10;
  // Tennis et volley rendent « pourcentage x 100 + points gagnés » : seuls les points gagnés comptent ici.
  const brutDe = (nom, x) => (nom === "tennis" || nom === "volley" ? x % 100 : x);
  const A = { N, MAX, cible, coef, points, brutDe };
  if (typeof module !== "undefined" && module.exports) module.exports = A; else root.PharmacoArcade = A;
})(typeof window !== "undefined" ? window : globalThis);
