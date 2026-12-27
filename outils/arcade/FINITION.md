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
