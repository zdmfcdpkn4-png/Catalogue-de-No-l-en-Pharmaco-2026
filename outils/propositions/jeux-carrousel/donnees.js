// Titres, formats, phrases et symboles repris de jeux.js et enigme.js (les cinq derniers résumés pour la maquette).
const JEUX = [
 {
  "n": "bowling",
  "t": "Le bowling des flacons",
  "s": "10 séries",
  "p": "Renversez les dix flacons, série après série : strike ou vaisselle !",
  "d": "<circle cx=\"8\" cy=\"16\" r=\"5\" fill=\"#EC7739\"/><circle cx=\"6.6\" cy=\"14.4\" r=\"0.8\" fill=\"#26076D\" stroke=\"none\"/><circle cx=\"9\" cy=\"14\" r=\"0.8\" fill=\"#26076D\" stroke=\"none\"/><rect x=\"15\" y=\"9\" width=\"6\" height=\"12\" rx=\"1.6\" fill=\"#FFFBF2\"/><path d=\"M15 14.5h6\"/><rect x=\"16.4\" y=\"5.5\" width=\"3.2\" height=\"3.5\" fill=\"#26076D\"/>"
 },
 {
  "n": "flipper",
  "t": "Le flipper du préparatoire",
  "s": "5 étiquettes",
  "p": "Deux batteurs, une bille têtue : collez les cinq étiquettes !",
  "d": "<path d=\"M2.5 13.5l7.5 4.6-1.2 2.2-7-3.6z\" fill=\"#EC7739\"/><path d=\"M21.5 13.5l-7.5 4.6 1.2 2.2 7-3.6z\" fill=\"#EC7739\"/><circle cx=\"12\" cy=\"7.5\" r=\"3.4\" fill=\"#ECD567\"/>"
 },
 {
  "n": "tennis",
  "t": "Le tennis de paillasse",
  "s": "match aux points",
  "p": "Un match contre l'automate, un comprimé en guise de balle.",
  "d": "<ellipse cx=\"9.5\" cy=\"9\" rx=\"5.6\" ry=\"6.6\" fill=\"#FFFBF2\"/><path d=\"M6 4.5v9M9.5 2.6v12.8M13 4.5v9M4.4 7h10.2M4.4 11h10.2\" stroke-width=\"1\"/><path d=\"M13.2 14.4l5.6 6.4\" stroke-width=\"2.8\"/><circle cx=\"19\" cy=\"6\" r=\"2.5\" fill=\"#ECD567\"/>"
 },
 {
  "n": "labyrinthe",
  "t": "Le labyrinthe de la ZAC",
  "s": "chasse aux étiquettes",
  "p": "Le logo roule dans la ZAC : raflez les étiquettes sans croiser un germe.",
  "d": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" fill=\"#FFFBF2\"/><path d=\"M7 7h10v10H9.5v-6H14v3\"/>"
 },
 {
  "n": "basket",
  "t": "Le basket du pilulier",
  "s": "48 comprimés",
  "p": "Visez le pilulier qui se balade d'étagère en étagère.",
  "d": "<circle cx=\"12\" cy=\"5.2\" r=\"3.7\" fill=\"#EC7739\"/><path d=\"M6 11.5l2.6 9h6.8l2.6-9z\" fill=\"#FFFBF2\"/><path d=\"M9.4 11.5l1.3 9M14.6 11.5l-1.3 9M7 15h10\" stroke-width=\"1\"/><ellipse cx=\"12\" cy=\"11.5\" rx=\"6.4\" ry=\"1.7\" fill=\"#ECD567\"/>"
 },
 {
  "n": "penalty",
  "t": "Penalty au préparatoire",
  "s": "10 tirs",
  "p": "Dix tirs au bouchon face à l'automate : un but, un point.",
  "d": "<path d=\"M3 20V6h18v14\" stroke-width=\"2.4\"/><path d=\"M7.5 6v9M12 6v6M16.5 6v9M3 10.5h18\" stroke-width=\"1\"/><circle cx=\"12\" cy=\"17.5\" r=\"3.2\" fill=\"#FFFBF2\"/><circle cx=\"12\" cy=\"17.5\" r=\"1\" fill=\"#26076D\" stroke=\"none\"/>"
 },
 {
  "n": "volley",
  "t": "Le volley des poches",
  "s": "match aux points",
  "p": "Renvoyez la poche par-dessus le pied à perfusion, sans qu'elle tombe chez vous.",
  "d": "<circle cx=\"12\" cy=\"12\" r=\"9.5\" fill=\"#ECD567\"/><path d=\"M12 2.5c-1.5 3.5-1 7 1.5 10M13.5 12.5c3.5-1 6-.5 7.5 1.5M13.5 12.5c-1 3.5-3.5 6-7 7M3 9.5c3 1.5 6 1.5 9-.5\" stroke-width=\"1.4\"/>"
 },
 {
  "n": "haies",
  "t": "Le sprint du couloir",
  "s": "course d'obstacles",
  "p": "Portez la caisse le plus loin possible : le préparateur court tout seul.",
  "d": "<path d=\"M6.5 9l-2 12M17.5 9l2 12M2.5 21h4M17.5 21h4\"/><rect x=\"3\" y=\"5\" width=\"18\" height=\"4.4\" rx=\"1\" fill=\"#FFFBF2\"/><path d=\"M7.5 5v4.4M12 5v4.4M16.5 5v4.4\" stroke=\"#EC7739\" stroke-width=\"2.6\" stroke-linecap=\"butt\"/><rect x=\"3\" y=\"5\" width=\"18\" height=\"4.4\" rx=\"1\"/>"
 },
 {
  "n": "etageres",
  "t": "Les étagères de la réserve",
  "s": "livraisons",
  "p": "Le lot urgent attend en haut du rayonnage : montez, livrez, repartez d'en bas.",
  "d": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"1.5\" fill=\"#FFFBF2\"/><path d=\"M3 9.2h18M3 15.2h18\"/><rect x=\"5.5\" y=\"5\" width=\"4\" height=\"4.2\" fill=\"#EC7739\"/><rect x=\"12\" y=\"11.4\" width=\"5.5\" height=\"3.8\" fill=\"#B9A6F0\"/><rect x=\"6.5\" y=\"17\" width=\"3.6\" height=\"4\" fill=\"#ECD567\"/><rect x=\"14.5\" y=\"5.8\" width=\"3\" height=\"3.4\" fill=\"#E5B4D9\"/>"
 },
 {
  "n": "pastilles",
  "t": "Les pastilles effervescentes",
  "s": "sas à nettoyer",
  "p": "Le sas de décartonnage déborde : posez vos pastilles, puis filez !",
  "d": "<circle cx=\"7.5\" cy=\"8.5\" r=\"4.6\" fill=\"#E5B4D9\"/><path d=\"M4.6 11.4l5.8-5.8\" stroke-width=\"1.1\"/><circle cx=\"16.5\" cy=\"8.5\" r=\"4.6\" fill=\"#ECD567\"/><path d=\"M13.6 11.4l5.8-5.8\" stroke-width=\"1.1\"/><circle cx=\"12\" cy=\"16.5\" r=\"4.6\" fill=\"#EC7739\"/><path d=\"M9.1 19.4l5.8-5.8\" stroke-width=\"1.1\"/>"
 },
 {
  "n": "twirling",
  "t": "La parade des seringues",
  "s": "en rythme",
  "p": "La seringue tournoie comme un bâton de majorette : rattrapez-la dans le gant.",
  "d": "<path d=\"M4.5 9.5c2.5-4.5 5.5 1.5 8.5-1.500s3-4 6.5-2\" stroke=\"#EC7739\" stroke-width=\"2.2\"/><path d=\"M5.5 19.500L18.5 5.5\" stroke-width=\"2.2\"/><circle cx=\"5\" cy=\"20\" r=\"2.2\" fill=\"#FFFBF2\"/><circle cx=\"19\" cy=\"5\" r=\"2.2\" fill=\"#FFFBF2\"/>"
 },
 {
  "n": "tour",
  "t": "La tour de garde",
  "s": "empilage",
  "p": "Empilez les boîtes de la réserve, haut et droit !",
  "d": "<rect x=\"6.5\" y=\"15.5\" width=\"11\" height=\"6\" rx=\"1\" fill=\"#EC7739\"/><rect x=\"8\" y=\"9.8\" width=\"8.5\" height=\"5.7\" rx=\"1\" fill=\"#ECD567\"/><rect x=\"10\" y=\"4.6\" width=\"5.5\" height=\"5.2\" rx=\"1\" fill=\"#E5B4D9\"/><path d=\"M3.5 21.500h17\"/>"
 },
 {
  "n": "seringue",
  "t": "Droit au septum",
  "s": "18 seringues",
  "p": "Dix-huit seringues, sans aiguille, à lancer sur le septum du flacon que promène l'automate.",
  "d": "<g transform=\"rotate(45 12 12)\"><path d=\"M12 .5v4M9.3 .5h5.400M12 18.500v5\"/><rect x=\"8.7\" y=\"5.5\" width=\"6.6\" height=\"13\" rx=\"1.2\" fill=\"#FFFBF2\"/><rect x=\"8.7\" y=\"11.5\" width=\"6.6\" height=\"7\" rx=\"1.2\" fill=\"#EC7739\"/><path d=\"M7 5.500h10\"/></g>"
 },
 {
  "n": "minigolf",
  "t": "Le minigolf de la paillasse",
  "s": "5 trous",
  "p": "Cinq trous, un comprimé à rentrer en le moins de coups possible.",
  "d": "<ellipse cx=\"8\" cy=\"19.5\" rx=\"5.5\" ry=\"2\" fill=\"#26076D\"/><path d=\"M8 19V3\"/><path d=\"M8 3.200l9 3.3-9 3.300z\" fill=\"#EC7739\"/><circle cx=\"18.5\" cy=\"17.5\" r=\"2.7\" fill=\"#FFFBF2\"/>"
 },
 {
  "n": "halterophilie",
  "t": "Le total du préparatoire",
  "s": "3 manches",
  "p": "Développé, squat, soulevé de terre : trois barres, un seul total.",
  "d": "<path d=\"M5 12h14\"/><rect x=\"2.4\" y=\"6.5\" width=\"3.6\" height=\"11\" rx=\"1.2\" fill=\"#EC7739\"/><rect x=\"18\" y=\"6.5\" width=\"3.6\" height=\"11\" rx=\"1.2\" fill=\"#EC7739\"/><rect x=\"6.8\" y=\"8.6\" width=\"2.6\" height=\"6.8\" rx=\".9\" fill=\"#ECD567\"/><rect x=\"14.6\" y=\"8.6\" width=\"2.6\" height=\"6.8\" rx=\".9\" fill=\"#ECD567\"/>"
 },
 {
  "n": "handball",
  "t": "Le tir en suspension",
  "s": "90 secondes",
  "p": "Sautez au-dessus de la défense et logez le ballon dans la lucarne.",
  "d": "<path d=\"M3 20V5.5h18V20\" fill=\"#FFFBF2\"/><path d=\"M3 10h18M9 5.5V10M15 5.5V10\" stroke-width=\"1.1\"/><circle cx=\"12\" cy=\"16\" r=\"3.8\" fill=\"#EC7739\"/><path d=\"M9.4 14.6q2.6 1.4 5.2 0\" stroke-width=\"1.1\"/>"
 },
 {
  "n": "velo",
  "t": "L'échappée du préparatoire",
  "s": "90 secondes",
  "p": "Pédalez en cadence, passez les cols et livrez à temps.",
  "d": "<circle cx=\"5.8\" cy=\"16\" r=\"4\" fill=\"#FFFBF2\"/><circle cx=\"18.2\" cy=\"16\" r=\"4\" fill=\"#FFFBF2\"/><path d=\"M5.8 16l3.6-7.5h6.2l2.6 7.5M9.4 8.5l3.4 7.5H5.8\" stroke=\"#EC7739\"/><path d=\"M8 8.5h3M15.6 8.5l-.8-2.6h2.6\"/>"
 },
 {
  "n": "biathlon",
  "t": "Le biathlon du préparatoire",
  "s": "3 boucles",
  "p": "À ski contre la montre, puis au tir, couché et debout.",
  "d": "<rect x=\"2.5\" y=\"4\" width=\"19\" height=\"7.6\" rx=\"2\" fill=\"#FFFBF2\"/><circle cx=\"6\" cy=\"7.8\" r=\"1.5\" fill=\"#26076D\" stroke=\"none\"/><circle cx=\"9.9\" cy=\"7.8\" r=\"1.5\" fill=\"#26076D\" stroke=\"none\"/><circle cx=\"13.8\" cy=\"7.8\" r=\"1.5\" fill=\"#26076D\" stroke=\"none\"/><circle cx=\"17.9\" cy=\"7.8\" r=\"1.5\" fill=\"#ECD567\" stroke-width=\"1.1\"/><path d=\"M3 21.5L21 15M3 15l18 6.5\" stroke=\"#EC7739\" stroke-width=\"2.2\"/>"
 },
 {
  "n": "natation",
  "t": "Le 100 mètres bain-marie",
  "s": "100 mètres crawl",
  "p": "Quatre longueurs, trois culbutes et trois concurrents à distancer.",
  "d": "<circle cx=\"16.5\" cy=\"7.6\" r=\"2.6\" fill=\"#EC7739\"/><path d=\"M4.5 12.5l5.5-3.4 4 3.2\"/><path d=\"M2 16.5c2.4-2 4.6-2 7 0s4.6 2 7 0 3.6-2 6 0M2 21c2.4-2 4.6-2 7 0s4.6 2 7 0 3.6-2 6 0\" stroke=\"#3F8FC4\"/>"
 },
 {"n": "pharmadoku", "t": "Pharmadoku", "s": "enquêtes", "p": "Une affaire neuve à chaque partie : qui était seul avec la victime ?", "d": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" fill=\"#FFFBF2\"/><path d=\"M9 3v18M15 3v18M3 9h18M3 15h18\" stroke-width=\"1.2\"/><circle cx=\"6\" cy=\"12\" r=\"2\" fill=\"#EC7739\"/><circle cx=\"12\" cy=\"6\" r=\"2\" fill=\"#ECD567\"/><circle cx=\"18\" cy=\"18\" r=\"2\" fill=\"#E5B4D9\"/>"}
];
