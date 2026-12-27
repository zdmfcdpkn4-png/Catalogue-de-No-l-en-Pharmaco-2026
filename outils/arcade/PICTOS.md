# Pictogrammes des jauges et des gestes
Demande du pharmacien, 26 décembre 2026. Dessins et aides : `arcade/socle.js` (`picto`, `gestes`, `PICTOS`). Un sens a le même signe partout, un signe n'a qu'un sens.

- `picto(ctx, nom, x, y, taille, couleur, { vif, fond, miroir })` : centre en x, y ; 13 à 16 points ; `fond` (pastille violette) pour un signe posé sur le décor, sans `fond` sur un bandeau déjà violet ; `vif` quand la jauge est critique.
- `const gs = gestes(opt.memoire, opt.niveau)`, puis à chaque image `gs(ctx, nom, attendu, x, y, taille, couleur)` : six secondes au plus, trois fois au premier niveau, une seule fois ensuite (1,2 s vues au moins) pour un geste jamais fait dans la partie ; effacé aussitôt que le geste attendu change.
- Planche : `node outils/arcade/pictos-planche.js <dossier>`. Captures : `pictos-essai.js` et `pictos-gestes.json` (gestes écrits), `pictos-partie.js` (le pilote du jeu joue).
- `lifte` et `coupe` sont prêts pour le tennis, posés nulle part. Cadence : `pictos-cadence.js <copie sans les signes> <jeux>`.

- Actions, pour les boutons du pavé (`picto: "nom"`) : `sauter` (jambes repliées au-dessus du sol), `reception` (pieds au sol), `frapper` (poing et choc), `saisir` (main refermée sur une barre), `esquiver` (le coup passe, le corps s'écarte), `garde` (le bouclier des jauges, même sens), `vriller` (corps et ruban autour), `grouper` (corps en boule), `ouvrir` (corps qui se déplie), `passer` (balle vers un autre), `tirer` (balle vers le but), `feinter` (faux départ en tirets, vrai départ fléché). Dans un jeu où l'on tire aussi une corde ou un adversaire, `tirer` ne convient pas : c'est le tir au but.

## Inventaire (47 bornes)
Vu : J, en jouant (pilote du jeu et captures) ; C, sur les cartes de règles et dans le code seulement, à regarder en jeu avant la pose. « Se devine » : avis de la session, aucun joueur novice n'a été observé.

Versions : toutes les lignes marquées J ont été regardées sur la version de claude/jeux-carrousel du 26 décembre au soir, sauf pharmadoku.

| Borne | Vu | Jauges et commandes | Se devine ? | Signe et place |
|---|---|---|---|---|
| gym | J | bulle de poutre ; élan (3 crans) ; portée du sol ; hauteur et force aux anneaux ; tempo aux arçons et anneau du trampoline (mots) | non, sauf FORCE et TEMPO | **posé** : équilibre, élan, rythme, hauteur, force (remplace le mot) ; gestes au-dessus de la consigne |
| curling | J | force du tir (fronde) ; cadence du balai ; chaleur de la glace | non | **posé** : force au pied de l'arc, température et rythme au bord des leurs ; glisser vers le bas, lâcher, glisser de côté |
| patinage | J | balancier ; angle en virage ; réserve de poussée | non | **posé** : rythme sous l'arc, angle au pied, énergie dans l'anneau (la flèche reste quand il est plein) ; alterner, tenir, lâcher, glisser vers le haut |
| arc | J | cercle de visée qui se referme ; vent (chevrons) | cercle oui, vent non | **posé** : vent à gauche des chevrons ; glisser vers le bas, viser, lâcher |
| boxe | J | air des gants ; souffle (mot) ; conseils dessinés | oui | **posé** : souffle, mot et signe au niveau 1, signe seul ensuite. Gestes déjà dessinés : rien |
| athletisme | J | rythme des pas et instants du geste ; angle ; pliage de la perche ; vent | en partie | **posé** : tenir, lever, toucher au cœur des deux boutons ronds, avec leur mot ; angle ou force au centre pendant le cadran ; pieds gauche et droit dessinés dans les boutons |
| aviron | J | cycle de rame ; souffle (arc fin) ; cadence (bagues du curseur) ; cap | non | **posé** : souffle au pied de son arc (et sur les cartes), rythme au bout du cycle ; glisser de côté à côté de la barre. « Tenez, Lâchez » en mots : rien |
| badminton | J | arc de l'instant de frappe (coche) ; vent (manche à air) ; coups nommés | en partie | **posé** : rythme, à l'extérieur du pied de l'arc (et sur les cartes) |
| basket | J | arc du saut (coche au sommet, mots) ; série | en partie | **posé** : hauteur, à l'extérieur du pied de l'arc (et sur les cartes) |
| biathlon | J | cœur ; effort ; au tir, souffle et vent (fanion) | en partie | **posé** : pouls et énergie de la bibliothèque, à la même place, battement et couleurs gardés. Tir : rien |
| bobsleigh | J | rythme de poussée ; élan ; écart à la ligne ; km/h, mots | en partie | **posé** : rythme en haut de la piste des repères, élan au bout de son arc, précision sous l'écart à la ligne |
| bowling | J | position puis angle, consigne écrite ; boutons « effet » | oui | rien |
| chariots | J | dose de dérapage (seringue, consigne écrite) ; bulle du chargement ; aspiration (mot) | en partie | **posé** : élan à gauche de la dose, équilibre à gauche de la bulle. Aspiration écrite : rien |
| duel | J | tubes de souffle ; seringue d'élan (mot) ; coups annoncés (flèches) | non pour les tubes | **posé** : souffle au pied des deux tubes. Élan écrit, flèches déjà dessinées : rien |
| escalade | J | souffle (arc, seulement quand il compte) ; anneau de prise ; multiplicateur | non | **posé** : souffle en haut de l'arc, avec lui seulement. Prises et gestes déjà dessinés : rien |
| escrime | J | tension (anneau du multiplicateur) ; parades (flèches) | non pour la tension | **posé** : énergie au bord de l'anneau dès qu'il se remplit. Flèches et doigt déjà là : rien |
| gelule | J | enveloppe (barre du haut) ; élan (mot, chevrons) | non pour l'enveloppe | **posé** : protection à gauche de la barre. Élan écrit : rien |
| halterophilie | J | niveau à bulle ; JAMBES et souffle (écrits) ; anneau du geste | en partie | **posé** : équilibre au bout du niveau. Le reste est écrit : rien |
| handball | J | arc du saut ; viseur ; aide en mots | en partie | **posé** : hauteur, à l'extérieur du pied de l'arc (et sur les cartes). Traits de passe, trou et croix au sol clairs : rien |
| hockey | J | manette sous le pouce qui prend la couleur du viseur, anneau qui se resserre, chevrons du côté libre | oui | `viser` près de la manette, `lacher` au contact de l'anneau, `toucher` sur l'équipier, `cotes` quand un défenseur arrive ; pastilles de frappe (poignet, frappé, effet, levé) au dessin de `PharmacoSocle.pave.bouton`, celle qui sert est cerclée |
| judo | J | anneau de déséquilibre ; jauge au sol ; durée de la tenue | non | **posé** : équilibre au bord de l'anneau, temps au pied du liseré doré. Doigt fantôme déjà là : rien |
| kayak | J | souffle (arc) ; multiplicateur (crans et chiffre) ; lampe (halo) | non pour le souffle | **posé** : souffle au pied de l'arc (et sur les cartes). Le reste se lit : rien |
| minigolf | J | force (« DOSE ») ; consigne écrite | oui | rien |
| penalty | J | arc de frappe ; frappes nommées et dessinées ; vent (manche à air) | en partie | **posé** : force au bout droit de l'arc (et sur les cartes) ; à gauche, elle tomberait sur le tireur |
| plongeon | J | partition au-dessus du pavé : anneau du geste en cours, mêmes signes que la croix et les boutons ; mot du geste aux deux premiers essais | oui | sans doigt : le pavé commun (`PharmacoSocle.pave`) montre où appuyer, bouton utile éclairé, branche utile de la croix cerclée. **posé** : `sauter`, `ouvrir`, `vriller`, au pavé comme dans la partition ; flèches et entrée tête la première dessinées dans le jeu (`glyphe`, `pion`), `reception` montrant une arrivée debout |
| rugby | J | force du coup de pied ; vent (manche à air) ; mêlée (anneau et mot) | en partie | **posé** : force au bout de l'arc. Manche à air et mêlée claires : rien |
| sautski | J | bulle sous les skis ; vent (cadran, manche à air, mot) ; attente au départ (arc fin) | en partie | **posé** : équilibre à côté de l'éprouvette (et sur les cartes), temps sur l'arc fin quand il en reste peu. Vent clair : rien |
| ski | J | arc : dérapage en piste, équilibre dans les bosses, instant du lâcher aux crêtes ; km/h | non | **posé** : dérapage (seulement quand on dérape) ou équilibre, à côté de l'arc. Crêtes : zone verte et coche, pas de signe « lâcher », il pousserait à lâcher trop tôt |
| surf | J | distance à la mousse ; vitesse (arc à étoile) ; équilibre en longboard | non | **posé** : vague du côté de la mousse, élan au pied de la vitesse, équilibre au bout de l'arc du nez (et sur les cartes) |
| tour | J | niveau à bulle du bas ; vent (manche à air) ; hauteur et série (mots) | non pour la bulle | **posé** : équilibre à gauche du niveau. Fléau et manche à air clairs : rien |
| twirling | J | anneaux à toucher ; série et figures (mots) | oui | rien |
| velo | J | cadran : jambes (couronne), cadence, vitesse engagée ; ATTAQUE | non pour les jambes | **posé** : énergie au pied de la couronne (et sur les cartes). Cadence : la flèche dit déjà quoi faire : rien |
| voile | J | arc : vent dans la voile, gîte, ou instant du virement ; nœuds | non | **posé** : vent ou équilibre, à côté de l'arc. Virement : zone verte et coche : rien |
| volley | J | arc du saut ; arc du contre | en partie | **posé** : hauteur au saut, rythme au contre, à l'extérieur du pied de l'arc (et sur les cartes) |
| natation | J | souffle et rythme (deux arcs) ; bulle du dos ; cibles des pouces | non | **posé** : souffle et rythme (élan en eau libre) de la bibliothèque, à la place des bulles et des chevrons ; au dos, glisser de côté au bout de la bulle |
| haies | J | arc d'impulsion (coche) ; multiplicateur ; signes au sol et boutons | oui | rien : le sol dit déjà quoi faire (sauter, passer dessous, ça bouge) et l'arc quand |
| seringue | J | souffle ; arc d'effort (coche) ; mots « Levez » | non pour le souffle | **posé** : souffle de la bibliothèque à la place de la petite vague (et sur les cartes) ; croix gardée dans le rouge. Effort clair : rien |
| flipper | J | réserve du lanceur ; mission et série, en mots | en partie | **posé** : force au pied de la réserve, pendant qu'on arme. Le reste est écrit : rien |
| blisters, caisses, serpent | J | compteurs nommés | oui | rien |
| etageres, pastilles, labyrinthe | J | croix et boutons nommés, compteurs | oui | rien |
| tennis | J | arc de l'instant de frappe ; geste de l'effet (mot et doigt aux niveaux 2 et 3, épreuves de la corde) ; multiplicateur | en partie | **posé** : rythme au pied de l'arc, ou en haut quand le multiplicateur est en bas ; lifté ou coupé à côté du doigt qui montre le geste, jusqu'à ce qu'il soit acquis, et sur les cartes de l'effet. L'effet que l'adversaire craint n'est dit nulle part dans le jeu : pas de signe, il donnerait une aide nouvelle |
| pharmadoku | non joué | grille de logique, pas de jauge au canevas | sans objet | rien |

### À part (ne pas montrer au pharmacien)
| tir | J | réserve (liquide visible, « Presque vide ») ; bouton « flux » nommé et dessiné ; série et vagues (mots) | oui | rien |
