# La finition « natation » : la référence de la salle d'arcade

Le pharmacien a jugé la natation « super » et demande sa finition ailleurs. Voici ce qui fait la différence, à transposer (jamais à recopier tel quel).
À lire avec `CONTRAT.md`. Pour voir la référence : `node outils/arcade/natation-essai.js <dossier> tel 1,4`, et `arcade/jeux/natation.js`.

## 0. Le but, avant tout le reste
Le pharmacien : « globalement l'objectif est d'avoir pour tous les jeux une sensation arcade avec un scoring et un temps qui va permettre de s'améliorer dans le temps pour une multitude de joueurs ».
- **Facile à entrer, long à maîtriser** : on comprend et on s'amuse en cinq secondes ; le centième essai apporte encore des points. Un niveau raté donne envie de recommencer tout de suite, parce qu'on sait pourquoi.
- **À armes égales** : un même niveau propose le même parcours à tout le monde et à chaque essai (tracé, portes, ordre des cibles, vent, comportement de base des rivaux). Le tableau est commun : la différence vient du joueur, jamais du tirage. Ce qui doit varier (adversaire d'un match, casse-tête) garde la même difficulté et les mêmes points possibles.
- **Le temps compte, et se maîtrise** : chrono au centième quand c'est une course, temps restant qui rapporte ailleurs. Plusieurs façons de gagner du temps, chacune visible au moment où elle agit.
- **Un score qui sépare** : débutant, moyen, bon et expert ont des scores nettement différents, et deux experts ne finissent pas à égalité. Pas de plafond atteint par un bon joueur ordinaire ; des écarts fins (centième, précision, prise de risque) se lisent dans le score.
- **Le progrès se voit** : pendant la partie, l'écart à son record ; à la fin, ce qui a rapporté, ce qui a coûté, et une seule chose à améliorer la prochaine fois. La salle affiche déjà le record, les médailles et le rang : ne pas les refaire dans le jeu.
- **Accessible d'abord** : quand la cible du maladroit et celle du moyen se contredisent, on protège le débutant. Repères : maladroit 85 % au niveau 1, au moins 25 % jusqu'au 6, pente douce ensuite ; moyen, 50 à 90 % atteignent le 5 et 15 à 35 % le 8. C'est le score, plus que l'élimination, qui départage. Platine : moins de 5 % pour l'adroit, 5 à 15 % pour l'expert.
- **Un vrai doigt** : un écran ajoute un retard. Rejouer les profils avec 40 et 80 ms ; au besoin, recentrer le juge sur l'écart moyen des derniers gestes du joueur (exemple : `surf.js`), ce qui enlève le retard constant sans aider l'irrégulier.
- **À prouver dans l'étalon** : quatre profils (maladroit, moyen, adroit, expert), leurs scores au même niveau (médianes bien séparées, égalités rares), et un joueur moyen qui s'améliore d'essai en essai quand sa précision progresse.

## 1. Le corps
- Un athlète en volume, grand à l'écran (30 à 40 % de la largeur), entier, jamais couvert par un texte ou une jauge.
- De vraies articulations : la longueur des os ne varie pas à l'image. Des genoux pointés vers la caméra font croire à des jambes qui s'étirent (défaut corrigé à l'haltérophilie : plier dans le plan de l'image).
- Appuis au sol sans glisser, élan, poids, suivi du geste ; adversaires au même niveau de soin que le joueur.

## 2. La commande
- Sous le pouce, dans le tiers bas : cible large, visible, qui répond dans l'image même de l'appui.
- Un seul temps à saisir à la fois. On comprend le geste sans lire la règle.
- Le doigt fait ce que l'œil attend : direct, jamais inversé, sans tirage au hasard sur un geste réussi. Un geste juste donne toujours le même résultat.

## 3. La réponse
- Chaque geste reçoit tout de suite un verdict : un mot (« Pile ! »), une couleur, un son, une trace dans le décor (éclaboussure, neige, copeaux).
- La série se voit : multiplicateur et pastilles à remplir près de l'action. La récompense de la série change l'image (vague, turbo, traînée), pas seulement un chiffre.
- Les points gagnés s'envolent de l'endroit où ils ont été gagnés, avec leur raison (« Lucarne +80 »), puis rejoignent le total. On sait toujours ce qui rapporte, ce qui coûte, et ce qu'il reste à faire.

## 4. L'enjeu
- La barre du haut dit où l'on en est, qui est devant, ce qu'il faut battre. Les rivaux ont un nom et une étiquette.
- La silhouette de son propre meilleur passage quand c'est une course.
- Un moment fort par niveau, annoncé, et une fin tendue.

## 5. La fluidité
- Le temps du jeu coule. Ralenti rare (point décisif, exploit), jamais à chaque geste, avec entrée et sortie progressives. Pas d'arrêt sur image en plein échange.
- Vitesse continue pour tout ce qui bouge, caméra comprise : ni saut, ni changement brusque d'une image à l'autre. Mesurer, ne pas estimer.
- L'horloge de l'image n'est jamais avancée dans un évènement du doigt (défaut corrigé au surf, voir `surf-fluide.js`).
- Au moins 25 images par seconde, processeur bridé quatre fois. Un téléphone bridé à 30 ne doit pas perdre sa finesse.

## 6. Ce qui ne bouge pas
Mouvement réduit, clavier et souris, 390 px d'abord, aucun flash ni clignotement, aucun martelage payant, multiplicateur x4 au plus, échelle des scores et difficulté du contrat, créations originales, français sans tiret cadratin.

## 7. Les figures : la carte et la partition (plongeon, gymnastique, surf)
Demande du pharmacien : « proposer une liste de figure avec des difficultés et la séquence à réaliser avec une aide visuel lors de la réalisation jauge bouton ». Même présentation partout, pour ne l'apprendre qu'une fois.
- **La carte**, avant l'essai : quatre à six figures, de la plus sûre à la plus osée. Sur chacune : dessin, nom, coefficient, difficulté en pastilles (1 à 5) et sa séquence en signes (deux à six gestes). Le conseil du moment est marqué. On choisit d'un toucher ; à la fin du délai, la conseillée part. Une figure déjà réussie porte sa meilleure note.
- **Une figure = une séquence à elle** : deux figures ne se font jamais avec les mêmes gestes. Plus de difficulté : plus de gestes, plus vite, fenêtres plus serrées ; jamais un geste nouveau sans carte de règles.
- **Quatre signes seulement** : toucher (rond plein), tenir (rond avec une barre qui se remplit), glisser (flèche dans le bon sens), lâcher (rond qui s'ouvre). Utiliser `picto()` quand le signe existe.
- **La partition**, pendant l'essai : une bande sous le pouce, dans le tiers bas. Le geste en cours est grand, avec son anneau qui se resserre ou sa jauge à zone verte et cœur doré ; les suivants attendent à droite, plus petits ; les faits gardent leur verdict (doré, vert, orange, croix). Le corps de l'athlète montre l'effet de chaque geste au même instant. Le temps ralentit à peine, et en douceur, pour les figures longues.
- **La note** : chaque geste vaut une part visible de la note ; les juges lèvent leurs cartons ; note x coefficient = points, écrit en toutes lettres une fois. Un geste raté coûte sa part et se voit dans le corps ; la figure continue, sauf chute.
- L'aide s'efface avec la maîtrise : aux derniers niveaux, les gestes suivants n'apparaissent qu'au moment utile. Jamais au niveau 1 ni au 2.

## 8. La montée en complexité (retour du pharmacien sur iPhone, 27 décembre)
« Vérifie la montée en complexité pour les niveaux en gardant la jouabilité », « ajouter des nouvelles possibilités avec les nouveaux niveaux », « plus les niveaux sont complets, plus il y a d'étapes et de durée ou de vitesse, pour créer des écarts de score ». Changer le décor, le titre ou un seuil ne suffit pas : cela ne se voit pas en jouant.
- **Trois leviers, tous visibles** : le nombre d'étapes (épreuves, portes, figures, vagues), qui grandit nettement du niveau 1 au 10, au moins du simple au double ; de nouvelles fonctions pour le joueur (un coup, un geste, un bouton, un objet), une au moins tous les deux niveaux jusqu'au 8, gardée ensuite et combinée aux précédentes ; la vitesse ou la précision demandée.
- **Une idée neuve à la fois**, dans une situation simple d'abord, avec sa carte de règles, puis mêlée au reste. La commande de base du niveau 1 ne change jamais.
- **Durée** : 35 à 50 s au niveau 1, 80 à 120 s à partir du 8. Le chrono suit le nombre d'étapes et n'étrangle jamais.
- **Le score suit** : chaque étape et chaque fonction neuve apporte ses points, donc un niveau riche offre plus d'occasions de se départager.
- **Quatre étoiles à écarts réguliers** (demande du pharmacien, 27 décembre) : 1 000, 1 500, 2 000 et 2 450 x coefficient. Les repères de barème écrits ci-dessous et dans les étalons (2 250 après une ou deux petites erreurs, 2 450, 2 500) restent valables : ils donnent maintenant trois étoiles avec de la marge. À vérifier jeu par jeu : un joueur moyen qui réussit bien un niveau doit voir la deuxième étoile s'allumer souvent.
- **Les trois étoiles se méritent, et s'obtiennent** : un passage sans faute donne au moins 2 500 x coefficient ; l'or (2 250) reste possible avec une ou deux petites erreurs. Défaut trouvé au penalty : six lucarnes parfaites sur six donnaient 2 250 tout juste, la moindre nuance faisait perdre la troisième étoile.
- **Le platine reste rare sans toucher à l'or** : il commence à 2 450, le sans-faute à 2 500. Seule la tranche entre 2 250 et 2 500 se resserre : la première vraie erreur fait passer sous 2 440, deux petites erreurs restent au-dessus de 2 250. Le sans-faute demande plusieurs qualités à la fois (précision, série, temps), pas seulement aucun raté. Repère : adroit sous 10 %, expert 5 à 20 % ; plus large au niveau 1.
- **Avant l'objectif, sous 1 000 x coefficient** : les gains de chaque réussite sont calculés pour y rester, puis la prime d'objectif, affichée et nommée, complète jusqu'à 1 000 si besoin. Un niveau manqué n'allume jamais d'étoile.
- **Le score du haut et celui du jeu ne font qu'un** (retour du pharmacien au tir à l'arc : « le score se bloque sur 1 000 puis n'évolue plus sur les flèches suivantes ») : chaque réussite fait monter le score du haut tout de suite, avant comme après l'objectif, sans palier où il reste figé. Le « + points » qui s'envole dans le jeu est exactement ce que gagne le score du haut, dans la même unité ; aucun second total aux chiffres différents. Cause à l'arc : l'objectif se compte en flèches, le barème en points cachés, et un plancher à 1 000 comblait l'écart. À vérifier au banc : après chaque réussite, le score affiché a augmenté.
- **À prouver dans l'étalon** : une commande `montee` qui imprime pour chaque niveau étapes, fonctions actives (les neuves marquées), vitesse, durée médiane, score d'un pilote sans faute, score avec une puis deux petites erreurs. Deux niveaux voisins qui ne diffèrent que par un seuil sont un défaut.
- La jouabilité prime : les repères du débutant (partie 0) tiennent toujours.

## 9. Le pavé : une croix et un à trois boutons
Demande du pharmacien : pour les sports à figures, à enchaînements ou de combat, « un pavé de flèches multidirectionnelles et de 1 à 3 boutons colorés avec icône ou mot », « apparence comme les pastilles effervescentes ».
- Un seul composant pour toute la salle : `PharmacoSocle.pave` (arcade/socle.js), au dessin de la borne des pastilles. Ne jamais en refaire un.
- La croix à gauche dirige (déplacement, sens de la figure, garde haute ou basse) ; les boutons à droite agissent. Une couleur = une famille de gestes, la même partout : jaune l'action principale, orange la puissance ou le risque, bleu la défense ou la récupération.
- Chaque bouton porte un pictogramme et un mot court, qui change selon le moment (« Saute », puis « Vrille »). Le bouton utile maintenant s'éclaire ; un bouton sans effet s'éteint. Un bouton au niveau 1, le deuxième puis le troisième arrivent avec les niveaux.
- Un enchaînement = croix puis bouton, deux à quatre appuis, montré en signes par la partition (partie 7). Jamais deux boutons à presser en même temps, jamais de martelage.
- Le pavé prend au plus un tiers de la hauteur et ne couvre ni l'athlète ni l'adversaire. Clavier : flèches ou ZQSD, puis J, K, L.
