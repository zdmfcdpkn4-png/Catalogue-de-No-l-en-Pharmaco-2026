# La finition « natation » : la référence de la salle d'arcade

Le pharmacien a jugé la natation « super » et demande sa finition ailleurs. Voici ce qui fait la différence, à transposer (jamais à recopier tel quel).
À lire avec `CONTRAT.md`. Pour voir la référence : `node outils/arcade/natation-essai.js <dossier> tel 1,4`, et `arcade/jeux/natation.js`.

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
