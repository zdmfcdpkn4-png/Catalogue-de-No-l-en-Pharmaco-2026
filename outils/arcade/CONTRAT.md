# Jeux de la salle d'arcade : contrat commun
Demande du pharmacien, 23 décembre : plus de diversité dans chaque jeu, des variantes, de vrais niveaux de difficulté croissante, des parties qui s'allongent quand on réussit, plus de profondeur et de réalisme. **C'est le score qui compte, plus la note.** Des statistiques sont gardées pour chaque joueur. La salle ouvre le 6 janvier 2027, tous les jeux du concours clos.


**Style arcade avant tout** (pharmacien, 24 décembre : « Objectif est de rester sur un style arcade »). En cas de doute entre simulation et arcade, choisissez l'arcade :
- on comprend et on joue en cinq secondes, un ou deux gestes, l'action démarre tout de suite, aucun temps mort de plus de deux secondes ;
- des commandes vives et généreuses, des mouvements amplifiés, chaque réussite se voit aussitôt (points qui sautent, série qui monte, mot bref, éclats, ralenti court sur les grands moments) ;
- couleurs franches, contrastes, silhouettes lisibles au premier coup d'œil ; le réalisme sert la lumière et la profondeur, jamais la lenteur ni la complexité des règles ;
- du risque et de la récompense à chaque instant, une montée de tension en fin de niveau, l'envie de rejouer ; les règles du vrai sport se simplifient sans regret.

## Règles à ne pas enfreindre
- **Ne touchez pas à `jeux.js`** : le concours l'utilise jusqu'au 4 janvier au soir. Aucun réglage `REGL_…` modifié, même provisoirement.
- Tout votre travail tient dans `arcade/jeux/<nom>.js` et, au besoin, `arcade/jeux/<nom>/` (images en webp, 150 Ko au plus). Recopiez-y ce que vous gardez de votre bloc de `jeux.js`, puis faites-le évoluer librement. Votre étalon et votre banc : `outils/arcade/<nom>-*.js`.
- Partez de `claude/jeux-carrousel` (fusionnez-la dans votre branche habituelle, sans réécrire l'historique). Poussez sur votre branche seulement. Pas de pull request, pas de publication.
- Création originale : ni nom, ni personnage, ni niveau, ni apparence d'un jeu existant. Humour de pharmacotechnie, jamais moqueur. Français, sans tiret cadratin.
- Téléphone d'abord (390 px, au doigt), puis iPad et ordinateur (clavier et souris). Mouvement réduit respecté : ni secousse, ni éclair. Jamais plus de trois éclats par seconde.
- Aucun appel serveur, aucun son d'office, aucun enregistrement sur l'appareil : la salle s'en charge.
- Pas de note sur 10, nulle part, dessin compris.

## Ce que le fichier doit inscrire
```js
(() => {
  const { W, monter, boucle, texte, trait, vib } = PharmacoSocle;   // arcade/socle.js : canevas de 360 de large, plein écran géré
  PharmacoArcadeNiveaux.<nom> = {
    // deux à six statistiques du joueur ; additionnées sur la partie, ou le maximum si max: 1
    stats: [{ cle: "strikes", nom: "Strikes" }, { cle: "serie", nom: "Plus longue série", max: 1 }],
    // n part de 0 et n'a pas de fin : au-delà de vos niveaux dessinés, la difficulté continue de monter doucement
    niveau: n => ({ titre: "La réserve", objectif: "Renverser 40 flacons", nouveau: "Des flacons lestés" }),
    jouer(el, { niveau, fiche, memoire, onScore, onFin }) {
      // onScore(points du niveau en cours), à chaque changement : la barre dit en direct combien il manque pour dépasser le rival du tableau
      // fiche : true au premier niveau d'une partie seulement (montrez alors vos règles, chrono en pause)
      // memoire : objet vide au départ, gardé d'un niveau à l'autre (vies, bonus, équipement)
      // à la fin, une seule fois :
      onFin({ reussi: true, score: 1840, detail: "46 flacons, 3 strikes", stats: { strikes: 3, serie: 2 } });
      return () => { /* arrêt immédiat : boucle, minuteries, écouteurs ; onFin n'est alors pas appelé */ };
    },
  };
})();
```
`titre` : 34 signes au plus. `objectif` : 60 au plus. `nouveau` : seulement quand le niveau apporte quelque chose, 60 signes au plus ; c'est l'annonce affichée avant le niveau.
La salle affiche le titre et l'objectif au-dessus du jeu, puis entre deux niveaux le score, le détail et l'annonce du suivant : ne les redessinez pas.

## Caméra, affichage et vitesse des sports (demande du pharmacien, 24 décembre)
Vaut pour la natation, l'athlétisme, les haies et le ski, et, pour l'affichage et la vitesse, pour les sports en construction (saut à ski, bobsleigh, kayak, surf, escalade).
- **Caméra.** Sprint, haies, courses d'élan et sauts : profil 2,5D légèrement incliné, pour lire la distance avant la haie ou la planche et aligner les rivaux. Natation : trois quarts plongeante, isométrique légère, pour lire les lignes d'eau, la glisse et les écarts (un tiers des niveaux reste en profil, demande antérieure). Ski et descentes : caméra arrière basse, qui laisse voir venir les portes et les virages.
- **Jauges près du sportif.** Souffle, rythme, impulsion, endurance : un arc discret autour de lui, jamais dans un coin ni le long d'un bord.
- **Trois couleurs, partout les mêmes** : vert, geste parfait ; orange, moyen ; rouge, perte de vitesse ou faute. Toujours doublées d'une forme ou d'une position (cran, coche, croix), pour les joueurs daltoniens.
- **Bords propres.** En haut, seulement le chrono, le classement et la marque à battre. Pas de phrase d'aide permanente : un mot bref près du sportif, et les cartes de règles pour le reste.
- **Chacun se repère.** Une couleur vive et un repère au sol (cercle ou sillage) pour le joueur, une couleur propre à chaque rival.
- **Vitesse.** Lignes de couloir contrastées, traces dans la neige, traînées d'écume. Au départ canon ou au geste parfait : éclair bref, particules, micro-secousse de caméra (rien de tout cela en mouvement réduit). Ni flou de mouvement appuyé, ni secousses répétées.

## Règles illustrées, une par niveau (demande du pharmacien, 24 décembre)
« Développer des règles de jeu simples et illustrées pour chaque jeu et niveau. » La salle les présente partout de la même façon (`arcade/regles.js`) : avant le premier niveau, dans l'écran entre deux niveaux, et par le bouton « Règles ». Chaque jeu fournit ses cartes :
```js
regles: n => [{ titre: "Lâchez à l'anneau", texte: "L'anneau se ferme : levez le doigt.", dessin(ctx, L, H, s) { /* scène de 160 x 120, s secondes, en boucle */ } }],
```
- **Niveau 1 : deux à quatre cartes, un geste par carte.** Niveaux suivants : une ou deux cartes, ce qui change ou ce qui compte à ce niveau (obstacle, règle, but). Au-delà des niveaux dessinés, une carte suffit. Jamais la même carte partout.
- `titre` : 22 signes au plus, un verbe d'action. `texte` : 60 au plus, une phrase, un mot simple par idée. Quelqu'un qui n'a jamais joué doit comprendre en trois secondes, même sans lire.
- **Le dessin montre l'action** : le doigt (rond clair cerclé de violet, plus petit quand il appuie, avec sa trace), l'objet du jeu tel qu'il est à l'écran (réutilisez vos fonctions de dessin), et l'effet obtenu ; coche verte ou croix rouge pour opposer bon et mauvais geste, jamais la couleur seule. Fond peint sur toute la toile, boucle de 2 à 4 secondes, ni éclair ni secousse, lisible à 170 px de large. Aucun texte dans le dessin, sauf un chiffre ou un mot. À s = 1,2 l'image doit se comprendre seule : c'est celle du mouvement réduit.
- `dessin` ne dépend que de ses arguments (pas de partie en cours, pas de hasard, aucune minuterie) et coûte 2 ms au plus. Il marche si le logo n'est pas chargé.
- **Quand `regles` existe, la salle envoie toujours `fiche: false` : le jeu ne dessine alors plus aucune fiche, à aucun niveau**, et commence aussitôt, sans compter le temps avant le premier geste s'il y a un chrono. Gardez l'ancienne fiche seulement pour `fiche: true` (démo).
- Banc : `node outils/essai-arcade-regles.js <nom> <dossier>`, zéro KO, puis regardez la planche.

## Score et niveaux
- Score d'un niveau : entier, à l'unité, **1 000 x (1 + niveau / 2) quand l'objectif est tout juste atteint**, trois fois plus pour une performance exceptionnelle. La salle coupe au-dessus de 3 000 x (1 + niveau / 2). Même échelle pour les vingt-deux bornes.
- **Un score en proportion de la performance** (demande du pharmacien, 31 décembre : « que les scores aient une cohérence avec les points remportés lors de l'épreuve […] une proportionnalité du score avec la performance, qu'il n'y ait pas trop d'effet de marche pour limiter les scores identiques »). Modèle : `aviron.js` (`marquer`, `verser`, `repartir`, `enVue`). Mesure : `node outils/arcade/marches.js <jeu> 1,4,8 60`.
  - *Il se gagne en jouant.* À chaque geste, le compteur rejoint les neuf dixièmes de ce que vaut déjà l'épreuve (`enVue`, qui compte la place, le chrono, la précision au rythme tenu). La fin ne paie que le reste : 20 % du score au plus, ligne par ligne, et la somme des « + » affichés est exactement le score. Visé : `fin` et `gros gain` à 20 % au plus (35 % quand l'épreuve n'a que deux ou trois essais).
  - *Pas de marche entre manqué et réussi.* Un niveau manqué garde tout ce qu'il a gagné, même au-delà de 1 000 : seule la médaille demande la réussite. Visé : `échec haut` à 800 au moins, et proche de `réussite basse`. Une réussite vaut toujours au moins 1 000 x coefficient.
  - *Pas de marche dans le barème.* Une prime par paliers (rang, nombre de fautes, tout ou rien) devient une pente, ou se double d'une mesure fine : centième, distance au but, précision. Visé : `marche` à 100 au plus.
  - *Pas de scores jumeaux.* Points à l'unité, jamais arrondis à la dizaine. Visé : `égalités` à 2 % au plus au niveau 1, 1 % ensuite, pour les quatre profils.
  - *Rien d'autre ne bouge* : médianes des quatre profils à 3 % près (donc médailles et étoiles), difficulté, durée, règles.
- `reussi` : à vous d'en juger (score, tableau nettoyé, course gagnée, qualification). Niveau manqué : le score partiel compte, la partie s'arrête. Vous pouvez aussi gérer des vies dans `memoire`.
- Le temps peut s'allonger dans un niveau (bonus de temps mérités), avec un plafond. Visez 40 à 90 s par niveau, une première manche réussie par presque tout le monde, une partie de 2 à 4 min pour un joueur moyen, 8 à 10 min pour un très bon ; ces durées cèdent devant la montée en complexité (FINITION.md, partie 8).
- Au moins huit niveaux dessinés, et du **nouveau** tous les deux ou trois niveaux : autre lieu, autre règle, autre adversaire, autre épreuve. Pas seulement plus vite.
- Repères communs à toutes les bornes : brevet de bronze dès que le niveau 3 est atteint (même perdu), d'argent au 5, d'or au 8 (un très bon joueur, pas tout le monde) ; le grand chelem additionne le meilleur niveau de chaque borne, dix au plus. Vos niveaux doivent donc avoir la même dureté que ceux des autres jeux.
- Cibles d'étalonnage (joueurs simulés) : premier niveau réussi à 85 % ou plus par le maladroit, pas de mur (aucun niveau 2 ou 3 sous 25 % pour lui, aucune chute brutale entre deux niveaux) ; le moyen atteint le niveau 3 dans 90 % des parties, le 5 dans la moitié, le 8 dans 10 à 20 %.
- Exemples livrés et acceptés : `arcade/jeux/flipper.js`, `natation.js`, `bowling.js`, `labyrinthe.js`, `tennis.js` (décor en profondeur, `onScore`, étalon). Générateur aléatoire des étalons : `Math.imul` ou mulberry32, jamais `g * 1103515245` (il boucle).
- Étalonnez avec des joueurs simulés (maladroit, moyen, adroit), et dites que ce sont des simulations.

## Multiplicateur, bonus et médailles (conseils du pharmacien, 24 décembre)
Trois piliers lisibles : le chrono ou la marque, un multiplicateur de précision, des bonus de risque. Vaut pour les courses et sports de vitesse ; les autres jeux gardent leur série s'ils en ont une, et peuvent adopter le multiplicateur.
- **Score brut** = part du chrono (ou de la marque) x multiplicateur moyen + bonus - pénalités. Puis **ramené à l'échelle commune** : objectif tout juste atteint, 1 000 x coefficient du niveau ; **parcours parfait, 2 500 x** ; plafond 3 000 x. Sans cela, une natation de 60 s écraserait un sprint de 15 s au tableau.
- **Multiplicateur affiché près du sportif, de x1 à x4**, par paliers de 0,5 à chaque geste parfait de suite. Faute franche : retour à x1. Geste moyen : il ne bouge pas. Souffle dans le rouge : divisé par deux.
- **Bonus de risque annoncés d'un mot** au moment où ils tombent : départ canon, passage au ras, virage juste sur la ligne, parcours sans faute. Une prise de risque réussie doit toujours rapporter plus qu'un geste prudent.
- **Départ canon** : fenêtre à régler sur un doigt et un écran, environ 0,12 à 0,35 s après le signal. Avant 0,10 s, faux départ.
- **Pénalités** visibles et comprises : haie renversée, porte manquée (temps ajouté), et le multiplicateur retombe.
- **Médailles, données par la salle**, rien à faire dans les jeux : bronze, niveau réussi ; argent, 60 % du parfait (1 500 x coefficient) ; or, 80 % (2 000 x) ; platine, 98 % (2 450 x). Cibles : le joueur moyen obtient surtout bronze et argent, l'adroit or une fois sur trois environ, le platine reste rare (moins de 5 % des niveaux de l'adroit).
- **Élan** : après l'or ou le platine, la salle passe `elan: true` à `jouer` ; le niveau suivant démarre alors à x1,5 au lieu de x1.

## Retours du pharmacien après essai (23 décembre), valables pour tous les jeux
- Il aime l'esprit des cinq premiers (bowling, labyrinthe, tennis, flipper, natation) : gardez-le.
- **Profondeur et réalisme** : perspective, volumes, matières, ombres portées, lumière propre à chaque lieu (source visible, reflets, contre-jour), arrière-plan à plusieurs plans. Un lieu nommé (coucher de soleil, nuit, chambre froide) doit se reconnaître sans lire son titre. Des **effets de lumière** quand quelque chose arrive (touche, réussite, bonus), jamais plus de trois éclats par seconde, coupés en mouvement réduit.
- **Le logo de la pharmacotechnie** (`img/menu-pharmacogames.webp`, chargé comme dans `bowling.js`) sur l'objet principal du jeu : balle, bille, jeton, maillot, volant… Le jeu reste jouable si l'image ne se charge pas.
- **Rien ne se bloque** : balle, bille ou personnage immobile, objet hors d'atteinte. Prouvez-le par une longue simulation et prévoyez un déblocage rapide (2 s au plus) et visible.
- **Pas de triche** : le tableau est commun. Marteler une touche ou l'écran, à cadence fixe ou au hasard, ne doit pas réussir le premier niveau plus d'une fois sur cinq, ni dépasser 1 200 points ; même exigence au doigt, à la souris et au clavier. Mettez ce « marteleur » dans votre étalon.
- **Appareil lent** : `boucle` borne chaque image à 50 ms, donc sous 20 images/s le jeu ralentit et devient plus facile. Mesurez le temps réel et avancez par petits pas fixes (exemple : `flipper.js`) ; allégez seul le décor sous 40 images/s pendant 2 s.
- **Un niveau validé ouvre le suivant**, avec une vraie montée ; un niveau manqué arrête la partie.
- **Marge de progression au score** : réussir de justesse donne 1 000 x coef, un joueur moyen vers 1 400 à 1 800, un adroit vers 2 000 à 2 500 ; les 3 000 restent rares. Au moins deux façons de mieux scorer qu'on découvre en rejouant (série, précision, risque, temps gagné, enchaînement), dites dans la fiche ou le détail du bilan.

## Le pavé : une croix et un à trois boutons (`PharmacoSocle.pave`, 27 décembre)
Quand l'employer : `FINITION.md`, partie 9. Dessiné dans la toile du jeu, au style de la borne des pastilles, qui s'en sert elle-même.
```js
const pad = PharmacoSocle.pave({ cv, H, directions: 8, boutons: [            // H : la hauteur donnée à monter() ; directions 4 (par défaut) ou 8 ; un à trois boutons, quatre pour le duel (en losange, touches J, K, L et I)
  { mot: "Saute", picto: "sauter", couleur: "jaune" }, { mot: "Vrille", picto: "vriller", couleur: "orange", tenue: 0.8 }],   // tenue : la jauge ronde se remplit seule en 0,8 s
  filtre: g => clos });                                                      // facultatif : rendre vrai avale le geste (partie finie, fiche ouverte)
const arret = boucle(dt => {
  for (const e of pad.pas(dt)) {                                             // UNE fois par image, avant le pas du jeu
    if (e.k === "relache" && e.b === 1 && !e.annule) vriller(e.duree);       // aussi : cran (d, x, y), appui (b, t), refus (b, bouton éteint)
  }
  avancer(pad.x, pad.y);                                                     // vecteur tenu, longueur 1 ou 0 ; pad.cran : 0 en haut, puis sens des aiguilles, -1 au repos
  if (auSol && pad.prendre(0)) sauter();                                     // appui des 120 dernières ms, donné une seule fois : un appui un peu tôt compte
  pad.regler(0, auSol ? { mot: "Saute", etat: "conseille" } : { mot: "Salto", etat: "pret" });     // etat : eteint, pret, conseille ; jauge: 0 à 1, zone: [début, fin]
  dessiner(); pad.dessiner(ctx, dt);                                         // par-dessus le décor, sous les messages
});
return () => { arret(); pad.liberer(); liberer(); };                         // et pad.liberer() avant onFin
```
- `pad.tenu(i)` : durée de l'appui en cours, en secondes, 0 si levé. `pad.lacher()` : tout rendre. `pad.haut` : ordonnée où commence le pavé, rien d'important dessous (un tiers de la hauteur au plus). `pad.vide()` : oublier les gestes en attente, au début d'un essai.
- Le premier bouton est le grand, au repos du pouce : l'action principale. Quatre boutons (le duel, demande du pharmacien) : en losange, tous de même taille ; dans l'ordre, bas, droite, gauche, haut, touches J, K, L et I. Mots de neuf lettres au plus. `picto` : un nom de `PICTOS`, ou une fonction `(ctx, taille)` centrée en 0, 0. Un tableau `boutons` plus court aux premiers niveaux suffit : les places suivent.
- `e.annule` : le téléphone a repris le toucher (appel, geste du système) ; ne pas compter ce relâché comme un geste du joueur. `e.t` : `performance.now()` de l'appui, pour juger un rythme.
- `glisse: true` : un doigt glissé au-dessus du pavé dirige aussi. Sans cela, les touchers de l'aire de jeu restent au jeu, qui doit ignorer ce qui tombe sous `pad.haut`. `croix: false` : boutons seuls.
- Clavier fourni : flèches, ZQSD ou WASD ; J, K, L ; espace et entrée pour le premier bouton. Ne pas les écouter une seconde fois dans le jeu.
- Carte de règles, le pavé joue tout seul : `PharmacoSocle.pave.demo(ctx, s, { x: 5, y: 38, l: 150, directions: 8, boutons, T: 3, suite: [{ t: .2, d: .7, cran: 1 }, { t: 1, d: .5, b: 0 }] })` rend `{ cran, b, u }`, pour animer la scène du même geste.
- Banc et planche des états : `node outils/arcade/pave-essai.js <dossier>`.

## Vérifier et livrer
- `node outils/essai-arcade-jeu.js <nom> <dossier> tel` puis `ordi` : zéro KO. Regardez les captures.
- Jouer à la main : servir la racine du dépôt, puis `outils/arcade/demo.html?jeu=<nom>&niveau=4`.
- Livraison par `send_message` à la session « Pharmacogames : carrousel de l'après-fêtes » (`session_019FvqNopkZZPYAVU6yBwWwp`) : branche, commit, liste des niveaux en une ligne chacun, statistiques, résultats des bancs, ce qui n'est pas vérifié. Elle intègre dans la salle, l'orchestration publie. **Livraison souhaitée le 2 janvier au plus tard** ; une version à huit niveaux solides vaut mieux qu'une version à quinze fragiles.

## Pistes par jeu (à améliorer, pas à suivre à la lettre)
| Jeu | Pistes |
|---|---|
| bowling | Pistes différentes (paillasse, couloir en pente, chambre froide qui glisse) ; dispositions de flacons à renverser en un ou deux lancers ; flacons lestés ; obstacles ; bouteille d'or qui double la série. |
| flipper | Tables successives (préparatoire, réserve, stérilisateur) ; missions à enchaîner ; multibille ; cibles qui se relèvent ; patron de table à vaincre ; bille de secours gagnée. |
| tennis | Tournoi : adversaires au style propre (fond de court, volleyeur, lifteur), surfaces qui changent le rebond ; amorti, lob, service à placer ; jeu décisif en finale. |
| labyrinthe | **Toutes les étiquettes ramassées : nouveau labyrinthe.** Plans de plus en plus grands ou à étages, sas à badge, tunnels, zones à pression, germes au comportement distinct, bonus de décontamination, lumière coupée. |
| natation | **Plusieurs épreuves** : crawl, brasse, dos, papillon (rythme et souffle propres à chacune), puis quatre nages, relais, eau libre ; séries, demi-finale, finale avec qualification au temps ou à la place. |
| basket | Lieux et angles, planche, rebond, pilulier mobile, série chaude, concours à distance, défenseur, tir au buzzer. |
| penalty | Gardiens au caractère propre, mur, coup franc, vent, cible imposée, séance de tirs au but à élimination. |
| volley | Adversaires, réception, passe, smash en trois temps, contre, filet plus haut, double. |
| haies | Lieux successifs (couloir, quai, chambre froide), obstacles nouveaux, glissade, bonus, chariot poursuivant, changement de main de la caisse. |
| etageres | Rayonnages différents, tapis roulants, monte-charge, échelles qui cassent, colis fragiles, livraison multiple, patron. |
| pastilles | Salles différentes, murs spéciaux, bonus de portée, germes nouveaux, réaction en chaîne, gros germe final. |
| twirling | Chorégraphies, nouvelles figures, deux seringues, changement de tempo, scène et public, finale. |
| tour | Formes et poids différents, vent, boîtes fragiles, balance, hauteur à atteindre, étages à thème, équilibre réaliste. |
| seringue | Flacons multiples, ordre imposé, dosages, rideaux, rebond, cibles qui s'éloignent, contre-la-montre. |
| minigolf | Parcours nouveaux à chaque niveau : pentes, ponts, téléporteurs, aimants, eau, moulins ; par à tenir. |
| halterophilie | Concours complet : choix de la charge, trois essais, catégories, adversaires, arraché et épaulé-jeté, dernier essai pour le titre. |
| handball | Postes différents, défenses 6-0 et 5-1, contre-attaque, jet de sept mètres, passe au pivot, supériorité numérique. |
| velo | Étapes : plaine, col, contre-la-montre, sprint, pavés ; aspiration, attaque, ravitaillement, classement général. |
| biathlon | Sprint, poursuite, individuel, départ groupé, relais ; neige, brouillard, vent qui tourne ; adversaires visibles. |
| tir | Vagues, particules nouvelles (qui se divisent, blindées, furtives), bonus d'armement, patron de fin de série. |
| badminton | Tournoi, adversaires, effets, double, volant de rechange, point d'or. |
| plongeon (nouveau) | Bornes ajoutées le 24 décembre pour arriver à 25. Tremplin, haut vol, synchronisé, grand saut en plein air ; figures à enchaîner, difficulté choisie, entrée sans éclaboussure, jury. |
| athletisme (nouveau) | Un décathlon de pharmacotechnie : sauts, lancers, sprint, relais, chacun avec son geste ; pas de haies (déjà prises). |
| gelule (nouveau) | Bornes ajoutées le 24 décembre, 27 en tout. Vol en tunnel, vu de derrière : tubulures puis vaisseaux ; éviter, franchir des portes, libérer la dose au bon endroit. |
| blisters (nouveau) | Un comprimé rebondit et fait éclater des plaquettes d'alvéoles ; bonus, plaquettes piégées, formes et règles qui changent. Ni batteurs ni bille (déjà au flipper). |
| chariots (nouveau) | Course de chariots dans l'hôpital, vue de derrière : dérapages, raccourcis, objets, adversaires. À distinguer du vélo et de l'échappée. |
| ski (nouveau) | Sports d'hiver et d'été ajoutés le 24 décembre, 33 bornes en tout. Ski alpin vu de derrière : slalom, géant, descente, bosses, nuit ; carres et trajectoire. Pas de ski de fond (déjà au biathlon). |
| sautski (nouveau) | Saut à ski : élan, impulsion, équilibre en vol dans le vent, réception ; vue de profil et de dos. À distinguer du plongeon (figures) et du tremplin de l'athlétisme. |
| bobsleigh (nouveau) | Poussée puis pilotage dans un couloir de glace ; luge et skeleton en variantes. À distinguer des chariots (pas d'adversaires sur la piste) et de la gélule. |
| kayak (nouveau) | Eau vive vue de trois quarts : courants à lire, portes en descente et en remontée, rouleaux. |
| surf (nouveau) | Vague de profil : départ, virages, tube, figures aériennes ; une plage et une houle par niveau. |
| escalade (nouveau) | Choisir ses prises, gérer ses forces et son équilibre : bloc, vitesse, falaise, surplomb. |
| curling (nouveau) | Ajoutés le 24 décembre, 38 bornes en tout. Viser, doser, donner l'effet, balayer ; manches contre un adversaire, plus tactique que rapide. À distinguer du bowling et du minigolf. |
| gym (nouveau) | Gymnastique : sol, saut, barre fixe, anneaux, poutre, trampoline, un geste par agrès. À distinguer du plongeon (figures dans l'eau) et du twirling. |
| boxe (nouveau) | Assaut à la touche vu de profil entre deux athlètes humains casqués (demande du pharmacien, 27 décembre) : lire le gant qui part, esquiver, enchaîner. Jamais de sang, de blessure ni de K.-O. |
| caisses (nouveau) | Rangement de caisses qui tombent, création du site : ni le nom, ni les pièces, ni les couleurs, ni la grille, ni la musique du jeu connu de ce genre. À distinguer de tour et d'etageres. |
| serpent (nouveau) | Le serpent de la coupe d'Hygie : il grandit en ramassant ses flacons ; règles et lieux propres au site. À distinguer de labyrinthe. |
| duel (nouveau) | Ajouté le 24 décembre, refait le 27 à la demande du pharmacien : duel de profil entre héros humains costumés à super-pouvoirs, tous inventés ; manette à quatre boutons, un bouton par action, combos de deux ou trois boutons affichés pendant le combat (quatre au plus en fin de championnat), pouvoirs et pièces de pharmacie lancés en vrais projectiles, deux niveaux d'entraînement puis un championnat jusqu'à la finale, décors fantastiques. Ni sang ni blessure : les perdants s'assoient, étourdis. À distinguer de boxe : ici distance, sauts, garde, pouvoirs et combos. |
| escrime (nouveau) | Sports ajoutés le 24 décembre pour les circuits Pro et Élite des coupes, 47 bornes en tout. Escrime de profil : distance, feinte, parade, riposte ; fleurets mouchetés, masques. À distinguer de duel (mascottes, coups variés). |
| judo (nouveau) | Saisir, déséquilibrer, projeter au bon moment ; mannequins ou mascottes rembourrées, jamais de blessure. À distinguer de boxe et de duel. |
| hockey (nouveau) | Hockey sur glace vu de derrière et de haut : conduire le palet, passer, feinter, tirer ; la bande sert. À distinguer du handball et du penalty. |
| patinage (nouveau) | Patinage de vitesse : poussées en rythme, aspiration, trajectoire à la corde, peloton. À distinguer du vélo et du sprint. |
| aviron (nouveau) | Cadence de l'équipage, cap, lignes d'eau, remontée finale. À distinguer de la natation et du kayak. |
| voile (nouveau) | Régate : lire le vent et les risées, régler la voile, virer de bord, passer les bouées. Aucun autre jeu ne se joue au vent. |
| rugby (nouveau) | Course ballon en main : crochets, passes en arrière, plaquages rembourrés, essai puis transformation. À distinguer du penalty et du handball. |
| arc (nouveau) | Tir à l'arc : tension, souffle, vent, distance, cibles mobiles. À distinguer de seringue, du biathlon et du tir de la finale. |

`tir` et `badminton` sont les deux jeux de la finale : le pharmacien joue au concours, ne lui montrez rien d'eux avant le 25 décembre.

## Ce que la salle affiche pour tous les jeux (`arcade/bilan.js`, 24 décembre)
- **Bandeau** : niveau, objectif, score du niveau en grand, quatre étoiles (1 000, 1 500, 2 000 et 2 450 x coefficient ; la quatrième est le platine) et rival. Le score vient d'`onScore` : appelez-le souvent, en montant pendant la partie, et ne redessinez pas le score dans le jeu.
- **Version courte pour les coupes** : une borne dont un niveau dépasse deux minutes accepte `court: true` dans `jouer`, et en second argument de `niveau(n, { court })` et `regles(n, { court })` : une minute environ, même échelle de points (modèle : `athletisme.js`).
- **Les étoiles vivent pendant la partie** (retour du pharmacien, 27 décembre : « elles restent éteintes, puis évoluent à la fin ») : elles se remplissent l'une après l'autre, de gauche à droite, et la jauge du dessous avec elles. Si une part du score n'est versée qu'à l'arrivée (prime d'objectif, temps gagné, sans-faute), passez une seconde valeur : `onScore(v, e)`, où `e = v + avancement x primes attendues au rythme tenu` ; à l'arrivée `e = score`, et si le niveau est manqué `e = v`. Elle monte régulièrement, sans recul brusque. Exposez-la sous `_coeur.enVue(s)` ; modèle : `labyrinthe.js`. **`e` ne fait que remplir l'étoile en transparence ; seuls les points acquis, `v`, l'allument, et une étoile allumée ne se reprend jamais** (28 décembre : au bobsleigh, l'étoile promise disparaissait à l'arrivée). Un objectif tenu sans retour possible verse donc sa prime tout de suite dans `v`, sans attendre l'arrivée, et `v` ne recule pas. Contrôle : `node outils/arcade/etoiles-vives.js <jeu>`.
- **Cadre de borne** : lueur aux couleurs de l'image, pied avec les titres des cartes de `regles(n)` (deux ou trois mots chacun), effet vieil écran au choix du joueur.
- **Rideau** entre niveaux, moins d'une seconde : le jeu ne démarre qu'à l'ouverture.
- **Fin de niveau** : étoiles, score, écart au record, trois premières statistiques non nulles de `stats` (mettez les plus parlantes en tête), niveau suivant et ses cartes. Un appui passe l'animation.
- **Sons** (facultatifs, tout jeu doit marcher sans) : `window.PharmacoBilan && PharmacoBilan.serie(k)` joue la note de la k-ième réussite d'affilée, qui monte ; `PharmacoBilan.coeur()` un battement grave, une fois par seconde dans les cinq dernières ; `PharmacoBilan.note(fréquence, délai, durée, volume, type)` une note libre et courte. Coupés avec le son de la salle.

## Sons d'une borne (`arcade/son.js`, `arcade/sons.js`, 26 décembre)
- **Une seule voie** : dans la boucle d'évènements du jeu, `if (window.PharmacoArcadeSon) PharmacoArcadeSon.evt(nom, { combo, force, cote });` avec vos propres noms d'évènements ; `combo` : série en cours, `force` de 0 à 1, `cote` de -1 (gauche) à 1 (droite). Appel depuis le dessin ou les gestes, jamais depuis le cœur. Ni évènement DOM, ni option de plus dans `jouer`.
- **Facultatif, à chaque image** : `PharmacoArcadeSon.etat({ serie, chrono, vitesse, fatigue, puissance, ecart })`, seulement ce que le jeu possède. `chrono` en secondes restantes (99 sans chrono ou partie finie : sinon le tic-tac continue), `vitesse` dans l'unité du jeu, `ecart` de -1 à 1, `fatigue` et `puissance` de 0 à 1.
- **Les sons eux-mêmes sont dans la table de `sons.js`** (lieu, foule, seuils de série, recettes, évènements), pas dans le jeu. Champ `attente` : ambiance écrite mais inactive. Une borne sans ambiance garde ses sons d'avant ; `evt` n'y fait rien.
- **Borne à ambiance** : au même instant, un `evt` connu de la table l'emporte sur la vibration, qui l'emporte sur `note` et `serie`. Une vibration du socle seule (`tic`, `ok`, `coup`, `bravo`, `boum`, `rate`, `fin`) joue le son que la table lui donne ; `vib("rate")` s'entend toujours (sauf dans les six premières bornes, badminton, hockey, boxe, surf, gelule, labyrinthe, qui nomment leurs fautes par `evt`).
- **Seuils** : à fixer d'après les séries des joueurs simulés de l'étalon, pas au jugé. Faute, danger et chrono restent toujours lisibles, et tout signal sonore a son équivalent à l'écran.
- Écouter : `outils/arcade/ecoute.html`. Mesurer : `node outils/essai-arcade-son.js` (toutes les bornes, une minute et demie environ ; `rendu` ou `alertes` suivis de noms de bornes pour aller plus vite).
