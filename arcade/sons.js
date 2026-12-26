/* Ambiances sonores des bornes de la salle d'arcade (demande du pharmacien, 26 décembre) : une table, un jeu par entrée, lue par arcade/son.js.
   Tout est synthétisé, créations originales, aucun fichier. Une recette est une liste de composants :
     s(de, vers, ms, volume, options)         sinus qui glisse de « de » à « vers » (Hz) ; f : "t" triangle, "c" carré adouci
     b(de, vers, resserrement, ms, volume)    bruit filtré autour d'une fréquence qui glisse
     c(volume)                                clic de 2 ms, l'attaque du contact
   options : a, montée en ms ; t, retard en ms. Le moteur ramène chaque son au même volume perçu : « volume » ne règle que le mélange interne.
   Une ambiance :
     lieu, foule (0 à 1), seuils [élan, chauffe, fièvre] en longueur de série, tient (s sans réussite avant de redescendre d'un palier),
     depart (battement de la boucle où la musique commence), relief [Hz, dB], timbre des points, couche (matière des couches de musique),
     coeur : "danger" quand PharmacoBilan.coeur() bat pour un poursuivant et non pour le chrono,
     sons { nom: { r: recette, n: écart de volume en dB, v: variantes, d: hauteur variable de ± d } },
     evts { nom de l'évènement du jeu: { s: son ou [sons], p: 1 note de série, x: "faute" | "danger" | "parade" | "signal" | "fin", foule: 1 brève, 2 ovation,
            n: écart en dB, haut: 1 monte d'une octave au plus avec la série, creux: dB de musique en moins, frappe: 1 reçoit le grain de la fièvre, fort: évènement joué à sa place à pleine force } } ; un évènement absent de la table reste muet ou garde le son du jeu. */
window.PharmacoArcadeSons = (() => {
  const s = (de, vers, ms, v, o) => Object.assign({ k: "s", de, vers, ms, v }, o), b = (de, vers, q, ms, v, o) => Object.assign({ k: "b", de, vers, q, ms, v }, o), c = v => ({ k: "c", v });
  const x = (r, n, v, d) => ({ r, n: n || 0, v: v || 1, d: d === undefined ? .03 : d });
  // Matières communes. La frappe type : clic, corps de 220 à 48 Hz en 70 ms, bruit de 1 à 3 kHz ; chaque jeu y ajoute sa résonance.
  const eclabousse = (ms, v) => [b(1900, 700, .7, ms, v, { a: 14 }), b(420, 260, .9, ms * 1.3, v * .8, { a: 20 })];
  const LIEUX = { // bandes de bruit en boucle de 4 s : [Hz, resserrement, volume, houles par boucle, creux de la houle, phase]
    parquet: [[180, .8, 1, 1, .2, 0], [900, .7, .25, 2, .4, .5]], glace: [[140, .9, 1, 1, .25, 0], [2600, 1.6, .16, 3, .7, .2]], herbe: [[500, .6, .5, 1, .4, 0], [3000, 1.2, .16, 2, .6, .4]],
    eau: [[300, .7, 1, 1, .65, 0], [1300, .6, .5, 1, .85, .12], [3200, .9, .14, 2, .8, .3]], vent: [[420, 2.2, 1, 1, .7, 0], [900, 3, .5, 3, .8, .3]], atelier: [[120, 2.5, 1, 0, 0, 0], [700, .8, .22, 4, .5, 0]],
    conduit: [[160, 1.2, 1, 5, .75, 0], [620, 1.4, .4, 5, .7, .1]], zac: [[240, 5, .8, 0, 0, 0], [1000, .7, .35, 1, .12, 0]],
  };
  const A = {
    badminton: { lieu: "parquet", foule: 1, seuils: [2, 4, 7], tient: 12, depart: 0, relief: [2200, 2], timbre: "bois", couche: "bois",
      sons: {
        corde: x([c(.9), s(220, 90, 60, .5), b(2500, 1500, 1.2, 45, .8), s(1240, 1190, 60, .3), s(1910, 1850, 40, .18)], 0, 4, .04), smash: x([c(1), s(220, 48, 90, 1), b(2300, 1000, 1, 70, .9), s(1240, 1100, 80, .3), s(1910, 1700, 60, .2)], 3, 4, .03),
        renvoi: x([c(.5), s(200, 110, 45, .4), b(1900, 1300, 1.4, 40, .6), s(980, 940, 50, .25)], -5, 4, .04), service: x([c(.5), b(2100, 1700, 1.6, 40, .6), s(1080, 1050, 45, .3)], -5, 3, .04),
        crisse: x([s(1500, 1950, 55, .5, { a: 12, f: "t" }), b(2600, 3200, 4, 50, .4, { a: 10 })], -9, 4, .06), elan: x([b(700, 2300, 1.6, 85, 1, { a: 45 })], -8, 3, .06), sol: x([c(.4), s(260, 150, 40, .7), b(1000, 700, 1.4, 40, .5)], -6, 3, .05),
      },
      evts: { frappe: { s: "corde", frappe: 1, fort: "smash" }, smash: { s: "smash", frappe: 1, creux: 1 }, frappeA: { s: "renvoi" }, service: { s: "service" }, saut: { s: ["crisse", "elan"] }, arme: { s: "elan" }, sol: { s: "sol" }, pour: { p: 1, foule: 1 }, bien: { p: 1, foule: 1 }, touche: { s: "smash", p: 1, foule: 1, frappe: 1 }, perdu: { x: "faute" }, rate: { s: "elan" }, pret: { x: "signal" }, clos: { x: "fin" } } },
    hockey: { lieu: "glace", foule: 1, seuils: [2, 4, 7], tient: 14, depart: 48, relief: [3200, 2.5], timbre: "verre", couche: "verre",
      sons: {
        crosse: x([c(.9), s(220, 70, 70, .7), b(1700, 1000, 1.6, 45, .7), s(690, 670, 60, .35), s(1130, 1100, 40, .22)], 0, 4, .04), canon: x([c(1), s(220, 48, 80, 1), b(2200, 1000, 1.1, 60, .9), s(690, 640, 80, .4), s(1130, 1080, 60, .3)], 3, 4, .03),
        passe: x([c(.4), b(1200, 2100, 2, 70, .7, { a: 8 }), s(690, 680, 35, .3)], -6, 4, .05), carre: x([b(3000, 1500, 1.3, 90, 1, { a: 22 }), b(900, 600, 1.2, 60, .4, { a: 15 })], -7, 4, .06), bande: x([c(.7), s(180, 90, 80, .9), b(850, 500, 1.2, 70, .7)], -3, 3, .05),
        poteau: x([c(.8), s(1187, 1187, 460, .55), s(1763, 1761, 320, .4), s(2931, 2925, 140, .18), s(220, 80, 60, .5)], 1, 2, .02), jambiere: x([c(.3), s(200, 75, 90, 1), b(700, 450, 1.1, 80, .7)], -1, 3, .05), filet: x([b(1500, 700, .8, 130, .8, { a: 8 }), s(160, 80, 60, .5)], -4, 3, .04), sirene: x([s(220, 220, 620, .6, { f: "c", a: 30 }), s(294, 294, 620, .5, { f: "c", a: 30 })], -3),
      },
      evts: { passe: { s: "passe" }, recu: { s: "passe", n: -4 }, crochet: { s: "carre" }, arme: { s: "carre", n: -5 }, tir: { s: "crosse", frappe: 1, fort: "canon" }, canon: { s: "canon", frappe: 1, creux: 1 }, effet: { s: "passe", n: -5 }, bande: { s: "bande" }, touche: { s: "bande", n: -5 }, but: { s: ["filet", "sirene"], p: 1, foule: 2, creux: 2 }, cible: { s: "bande", p: 1, foule: 1, frappe: 1 }, coin: {}, mult: {}, or: { x: "signal" }, dribble: { s: "carre", p: 1 }, saut: { s: "carre" }, pose: { s: "carre", n: -4 }, congere: { s: ["jambiere", "carre"] }, recup: { x: "parade", foule: 1 }, arret: { s: "jambiere", x: "faute", foule: 1 }, contre: { s: "jambiere" }, poteau: { s: "poteau", foule: 1, creux: 2 }, bache: { s: "jambiere", x: "faute" }, dehors: { s: "bande", x: "faute" }, coupe: { x: "faute" }, perdu: { x: "faute" }, encaisse: { x: "faute" }, siffle: { x: "danger" }, annonce: { x: "danger" }, terni: { s: "carre", n: -3 } } },
    boxe: { lieu: "atelier", foule: .8, seuils: [3, 9, 18], tient: 7, depart: 96, relief: [900, 2], timbre: "bulle", couche: "caoutchouc",
      sons: {
        gant: x([c(.5), s(220, 60, 85, 1), b(1200, 750, 1.2, 60, .8), s(340, 430, 100, .3, { a: 4 })], 0, 5, .05), upper: x([c(.8), s(240, 46, 150, 1), b(1500, 600, 1, 100, .9), s(300, 620, 190, .4, { a: 6 })], 3, 3, .03), toc: x([c(.4), s(420, 390, 60, .6), b(900, 700, 2, 40, .4)], -5, 4, .05),
        esquive: x([b(700, 2400, 1.5, 85, 1, { a: 40 })], -6, 4, .06), sac: x([c(.5), s(200, 70, 90, 1), b(1500, 900, 1.2, 60, .8)], 0, 4, .05), fuite: x([b(1800, 3200, 2, 220, .8, { a: 15 }), s(500, 260, 200, .3, { f: "t" })], -4, 2, .04), gong: x([c(.5), s(523, 521, 900, .5), s(784, 780, 700, .35), s(1319, 1310, 380, .2)], 0),
      },
      evts: { direct: { s: "gant", p: 1, n: -1, frappe: 1 }, uppercut: { s: "upper", p: 1, foule: 1, frappe: 1, creux: 1 }, enchaine: { x: "signal", foule: 2 }, toc: { s: "toc" }, esquive: { s: "esquive" }, parfait: { x: "parade", foule: 1 }, garde: { s: "sac", n: -3 }, nette: { x: "parade" }, recu: { s: "fuite", x: "faute" }, cible: { s: "sac", p: 1, frappe: 1 }, pile: { s: "sac", p: 1, foule: 1, frappe: 1 }, manque: { x: "faute" }, gonfle: { x: "danger" }, allume: { x: "danger", n: -4 }, souffle: { s: "fuite", x: "faute" }, lue: { x: "signal" }, objectif: { x: "signal", foule: 2 }, pompe: { x: "signal" }, propre: { x: "signal" }, dehors: { s: "fuite", foule: 2 }, gong: { s: "gong" }, victoire: { x: "fin", foule: 2 }, defaite: { x: "faute" }, vide: { s: "esquive" }, feinte: { x: "danger" }, riposte: { x: "danger" }, ouvert: {}, mult: {}, forme: {}, style: {}, referme: {} } },
    surf: { lieu: "eau", foule: .5, seuils: [2, 4, 7], tient: 10, depart: 112, relief: [600, 2], timbre: "bulle", couche: "verre",
      sons: {
        vire: x([b(700, 2400, 1, 90, 1, { a: 40 }), b(2800, 1800, .8, 160, .3, { a: 30 })], -4, 4, .06), gerbe: x(eclabousse(260, 1), 0, 4, .05), plouf: x([s(170, 55, 200, 1), ...eclabousse(420, 1)], 2, 2, .04), pagaie: x([b(500, 1100, 1, 90, 1, { a: 45 })], -7, 4, .07),
        grain: x([s(587, 1175, 70, .7, { a: 6 })], -8, 1, 0), gronde: x([s(73, 60, 900, 1, { a: 120, f: "t" }), b(300, 700, .8, 1100, 1, { a: 400 })], 1), tube: x([b(420, 900, 1.6, 700, 1, { a: 260 }), s(147, 220, 600, .4, { a: 200 })], -4),
      },
      evts: { rame: { s: "pagaie" }, vite: { s: "pagaie" }, debout: { s: "vire", p: 1 }, figure: { s: "vire" }, relance: { s: "vire", n: -4 }, pose: { s: "gerbe", p: 1, foule: 1 }, sorti: { s: "gerbe", p: 1, foule: 2, creux: 1 }, tube: { s: "tube" }, tremplin: { s: "vire" }, dessous: { s: "gerbe", p: 1 }, recule: { p: 1 }, grain: { s: "grain" }, suivi: { x: "signal", foule: 1 }, defi: { x: "signal", foule: 1 }, depasse: { p: 1, foule: 1 }, pleinpot: { x: "signal", foule: 2 }, monstre: { s: "gronde", x: "danger" }, avis: { x: "danger" }, ecroule: { s: "plouf", x: "danger" }, mousse: { s: "gerbe", n: -3 }, gigote: { x: "danger" }, tard: { x: "faute" }, glissade: { x: "faute" }, chute: { s: "plouf", x: "faute" }, remonte: { s: "vire" }, finie: { x: "signal", foule: 1 }, perdue: { x: "faute" }, fin: { x: "fin" } } },
    gelule: { lieu: "conduit", foule: 0, seuils: [3, 7, 12], tient: 7, depart: 64, relief: [1400, 2], timbre: "verre", couche: "bulle", coeur: "danger",
      sons: {
        porte: x([s(300, 760, 85, .6, { a: 30 }), b(700, 2000, 2, 80, .6, { a: 35 })], -5, 4, .05), bulle: x([s(330, 990, 90, .8, { a: 10 }), s(500, 1300, 70, .4, { a: 5, t: 45 })], -2, 4, .06), grain: x([s(784, 1175, 50, .7, { a: 3 })], -10, 1, 0), flacon: x([s(1175, 1568, 80, .6, { a: 3 }), s(784, 784, 110, .4)], -6, 1, 0),
        choc: x([c(.8), s(220, 48, 110, 1), b(1200, 600, 1.2, 80, .8), s(610, 560, 90, .3)], 1, 3, .04), dose: x([c(.5), s(440, 1175, 120, .7, { a: 8 }), b(900, 2600, 1.4, 140, .5, { a: 20 })], 0, 3, .03), frole: x([b(900, 2400, 2.4, 60, 1, { a: 28 })], -8, 4, .06),
      },
      evts: { serie: { p: 1 }, porte: { s: "porte" }, centre: { s: "porte", n: 2 }, grain: { s: "grain" }, flacon: { s: "flacon" }, frole: { s: "frole" }, choix: { s: "porte" }, piste: { s: "porte", n: -3 }, dose: { s: "dose" }, parfaite: { s: "dose", x: "signal" }, vague: { s: "porte", n: 3 }, valve: { s: "porte", n: 3 }, bon: { s: "dose" }, porteur: { s: "bulle" }, tout: { x: "signal" }, plein: { x: "signal" }, pleinfin: {}, pop: { s: "bulle" }, lance: { s: "bulle" }, secret: { s: "bulle", x: "signal" }, objet: { s: "bulle" }, pell: { s: "bulle" }, seme: { x: "parade" }, choc: { s: "choc", x: "faute" }, mordu: { s: "choc", x: "faute" }, brule: { s: "frole", x: "faute" }, acide: { x: "faute" }, perdu: { x: "faute" }, ratee: { x: "faute" }, annonce: { x: "danger" }, ev: {}, gloire: { x: "signal" }, clou: { x: "signal" }, fin: { x: "fin" } } },
    labyrinthe: { lieu: "zac", foule: 0, seuils: [5, 15, 30], tient: 2.6, chute: 1.4, depart: 32, relief: [1100, 1.5], timbre: "bois", couche: "bois",
      sons: {
        etiquette: x([c(.3), s(784, 800, 34, .7), b(2300, 1900, 3, 22, .4)], -7, 4, .01), germe: x([s(420, 130, 130, .8, { f: "t" }), b(1500, 500, 1.4, 120, .8)], 0, 3, .05), sas: x([b(700, 1900, 1.2, 180, 1, { a: 70 }), s(294, 440, 120, .3, { a: 30 })], -5, 2, .03), spray: x([b(2300, 1500, .9, 260, 1, { a: 25 })], -4, 2, .04), badge: x([s(880, 880, 60, .6), s(1175, 1175, 110, .6, { t: 70 })], -4, 1, 0),
      },
      evts: { etiquette: { s: "etiquette", haut: 1, n: -4 }, elim: { s: "germe", p: 1, frappe: 1 }, lingette: { s: "spray", x: "signal" }, uv: { s: "spray" }, tenue: { s: "badge" }, sablier: { s: "badge" }, badge: { s: "badge" }, passe: { s: "sas" }, etage: { s: "sas" }, prise: { s: "germe", x: "faute" }, sprint: { x: "danger" }, temps: { x: "faute" }, lot: { x: "fin" } } },
    // Prévue, pas encore branchée (« attente ») : la session du flipper retire ce champ et ajoute sa ligne evt(nom, { combo, force, cote }).
    flipper: { attente: 1, lieu: "atelier", foule: .6, seuils: [3, 6, 12], tient: 8, depart: 16, relief: [1800, 2], timbre: "cuivre", couche: "verre",
      sons: {
        batteur: x([c(.8), s(220, 80, 50, .9), b(1300, 900, 1.6, 30, .6)], -4, 4, .04), bumper: x([c(.9), s(220, 48, 70, 1), b(1900, 1100, 1.2, 40, .7), s(780, 740, 70, .4, { f: "t" })], 0, 5, .05), cible: x([c(.6), s(930, 920, 90, .5), s(1480, 1470, 60, .3)], -3, 4, .04), bande: x([c(.4), s(260, 160, 50, .8)], -8, 4, .05), rampe: x([b(500, 2400, 1.6, 90, .8, { a: 40 }), s(392, 784, 90, .4, { a: 30 })], -2, 2, .03), chute: x([s(392, 98, 420, .8, { f: "t" })], 0),
      },
      evts: { batteur: { s: "batteur" }, bumper: { s: "bumper", p: 1, n: -2, frappe: 1 }, cible: { s: "cible", p: 1, frappe: 1 }, bande: { s: "bande" }, rampe: { s: "rampe", p: 1, foule: 1 }, mission: { x: "signal", foule: 1 }, jackpot: { x: "signal", foule: 2 }, multibille: { x: "signal", foule: 2 }, patron: { x: "parade", foule: 2 }, danger: { x: "danger" }, perdue: { s: "chute", x: "faute" }, fin: { x: "fin" } } },
  };
  return { LIEUX, A };
})();
