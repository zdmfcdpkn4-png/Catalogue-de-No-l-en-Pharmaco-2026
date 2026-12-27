# Équité et progression des bornes d'arcade

Demande du pharmacien : « globalement l'objectif est d'avoir pour tous les jeux une sensation arcade avec un scoring et un temps qui va permettre de s'améliorer dans le temps pour une multitude de joueurs ».

Hors de ce tableau, en refonte ailleurs : tennis, surf, hockey, gelule, plongeon, gym, biathlon, handball, athletisme, rugby, ski, kayak.

## Comment c'est mesuré
- `node outils/arcade/equite.js <jeu>` : les joueurs simulés de l'étalon rejouent le même niveau sur trente graines. **Ce sont des profils inventés, l'expert compris, pas de vrais joueurs** : les écarts entre bornes et entre versions comptent plus que les valeurs.
- **Étendue due à la graine** : largeur entre le 10e et le 90e centile des moyennes par graine, le bruit propre du joueur retiré (analyse de variance). Points ramenés au niveau 1 (objectif 1 000, parfait 2 500, plafond 3 000). Au-dessous d'une centaine de points, l'écart se confond avec le bruit de mesure.
- **Égalités** : chance que deux parties du même profil finissent au même score. Les scores sont arrondis à la dizaine (le serveur l'exige) : 1 à 2 % est donc le plancher, plus quand les scores sont resserrés. Le « centième » se lit alors dans ces dizaines.
- Borne lente à simuler : moins de parties, l'outil le dit.

## Même épreuve pour tous
`PharmacoSocle.graineNiveau(clé, niveau, tirage)` (`arcade/socle.js`) donne une graine fixe par borne et par niveau ; `opt.graine` garde la priorité. La ligne `TIRAGES` de chaque borne retient, pour les douze premiers niveaux au moins, le tirage le plus proche de la médiane de trente tirages au hasard (points et réussite, joueurs moyen et adroit) : `equite.js <jeu> choisir`, puis `verifier` avec un autre bruit de joueur. Au-delà, le tirage 0, non contrôlé. **Après tout réglage de difficulté d'une borne, refaire `choisir`.**
L'étendue après correction vaut 0 par construction là où le tirage est fixe.

## Tableau, une ligne par borne

| Borne | Tiré au hasard | Étendue due à la graine avant correction (points ramenés au niveau 1, moyen/adroit, niveaux 1, 3, 5, 8) | Médianes maladroit / moyen / adroit / expert | Égalités et plafond | Le temps | Raisons des points visibles | Correction, ou raison du hasard gardé | Verdict |
|---|---|---|---|---|---|---|---|---|
| La flèche à ventouse (arc) | place et ordre des cibles, vent, tirs du rival, fenêtre dorée | 147/104, 351/0, 193/162, 85/52 ; réussite du moyen selon la graine : 63 à 94 % (niv. 3), 44 à 82 % (5), 63 à 88 % (8), et de 26 à 99 % au niv. 7 | niv. 1 : 1205/1640/2295/2360 ; 3 : 455/1315/2205/2345 ; 5 : 810/1278/2072/2033 ; 8 : 559/1179/2186/2274 | niv. 1 : égalités 7,4 puis 3,7 % (adroit), 17,5 puis 9,8 % (expert) ; ailleurs 1,6 % au plus ; plafond 0 | non, sauf le niv. 5 (vingt secondes) et la prime du tir enchaîné | oui : points et raison (« Varié », « Anneau x2 », « Flèche sur flèche ») | tirage fixe et médian par niveau ; la précision des pleins cœurs départage le haut du tableau | bien (niv. 1 encore serré, niv. 5 ne distingue pas l'expert de l'adroit) |
| Le bowling des flacons (bowling) | phase des deux curseurs (position, angle) à chaque lancer et heure de départ des obstacles ; pistes et manches fixes | P10 à P90, moyen/adroit : 0/0, 84/143, 118/0, 86/131 ; réussite selon la graine : niv. 3 moyen 83 à 100 %, adroit 100 à 100 % ; niv. 5 moyen 67 à 92 %, adroit 100 à 100 % ; niv. 8 moyen 8 à 42 %, adroit 100 à 100 % ; inchangée, laissée au hasard : 143 au pire avant, sous la cible de 150 | niv. 1 : 1215 / 1580 / 2160 / 2320 ; niv. 3 : 833 / 1440 / 1965 / 2035 ; niv. 5 : 790 / 1233 / 1867 / 1973 ; niv. 8 : 500 / 900 / 1807 / 2027 | égalités aux mêmes niveaux (%), adroit 5,4 - 1,6 - 1,8 - 1,1 avant, 1,7 - 1,6 - 1,8 - 1,1 après ; expert 12,8 - 2,3 - 2 - 1,1 avant, 3 - 2,3 - 2 - 1,1 après ; plafond après : adroit 0 - 0 - 0 - 0, expert 0 - 0 - 0 - 0,5 | non : 180 s de visée au plus, sans points pour le temps restant | flacons renversés, strike et spare en toutes lettres, total sur 300 en direct ; pas les points d'arcade | laissé au hasard : figer la phase des curseurs ferait gagner une cadence apprise par cœur, et le hasard pèse peu. Marge de score allongée aux quatre premières pistes : le plafond n'est plus atteint | bien |
| La parade des seringues (twirling) | rien : partition fixe par niveau (ordre, mains, rythme) | 0 par construction (l'outil affiche de 0 à 82, son propre bruit de mesure) | niv. 1 : 1370 / 1830 / 2200 / 2280 ; niv. 3 : 720 / 1700 / 2330 / 2430 ; niv. 5 : 310 / 967 / 2223 / 2377 ; niv. 8 : 240 / 696 / 2113 / 2287 | égalités aux mêmes niveaux (%), adroit 3,8 - 1,2 - 0,5 - 0,4 avant, 3,1 - 1,5 - 0,5 - 0,4 après ; expert 10,2 - 2,6 - 1,4 - 1,1 avant, 6,3 - 2,9 - 1 - 1 après ; plafond après : adroit 0 - 0 - 0 - 0, expert 0 - 0 - 0 - 0 | non : la durée est celle de la musique, le joueur n'agit pas dessus | mots de verdict, tours, rappel et total « bonus » en direct, mais pas les points de chaque figure | le hasard était déjà absent ; un « Parfait » paie selon sa finesse et le haut du barème se resserre (platine de l'adroit : 20 % puis 1 % au niveau 3) ; réussite inchangée | bien |

Pas encore livrées : aviron, badminton, basket, blisters, bobsleigh, boxe, caisses, chariots, curling, duel, escalade, escrime, etageres, flipper, haies, halterophilie, judo, labyrinthe, minigolf, natation, pastilles, patinage, penalty, pharmadoku, sautski, seringue, serpent, borne mystère A, tour, velo, voile, volley.

## Ce qui demande plus qu'une retouche

Propositions, de la plus utile (5) à la moins utile (1). Rien de cela n'est fait.

- **3** Tir à l'arc : le temps ne compte qu'au niveau 5 ; une petite prime au tir décoché vite et juste donnerait une raison de plus de progresser.
- **3** Twirling : Faire voler les points de chaque figure à côté du verdict, au lieu du seul total « bonus ».
- **2** Tir à l'arc : au niveau 5 (vingt secondes chrono), l'expert simulé ne dépasse pas l'adroit ; relever le gain des cibles lointaines ou enchaînées.
- **2** Bowling : Donner quelques points au temps de visée restant, pour que la vitesse départage deux totaux égaux sur 300.
