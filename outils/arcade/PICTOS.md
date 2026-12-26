# Pictogrammes des jauges et des gestes
Demande du pharmacien, 26 décembre 2026. Dessins et aides : `arcade/socle.js` (`picto`, `gestes`, `PICTOS`). Un sens a le même signe partout, un signe n'a qu'un sens.

- `picto(ctx, nom, x, y, taille, couleur, { vif, fond, miroir })` : centre en x, y ; 13 à 16 points ; `fond` (pastille violette) pour un signe posé sur le décor, sans `fond` sur un bandeau déjà violet ; `vif` quand la jauge est critique.
- `const gs = gestes(opt.memoire, opt.niveau)`, puis à chaque image `gs(ctx, nom, attendu, x, y, taille, couleur)` : six secondes au plus, trois fois au premier niveau, une seule fois ensuite (1,2 s vues au moins) pour un geste jamais fait dans la partie ; effacé aussitôt que le geste attendu change.
- Planche : `node outils/arcade/pictos-planche.js <dossier>`. Captures : `pictos-essai.js` et `pictos-gestes.json` (gestes écrits), `pictos-partie.js` (le pilote du jeu joue).
- `lifte` et `coupe` sont prêts pour le tennis, posés nulle part. Cadence : `pictos-cadence.js <copie sans les signes> <jeux>`.

## Inventaire (47 bornes)
Vu : J, en jouant (pilote du jeu et captures) ; C, sur les cartes de règles et dans le code seulement, à regarder en jeu avant la pose. « Se devine » : avis de la session, aucun joueur novice n'a été observé.

Versions : les cinq jeux posés sont décrits dans leur version fusionnée le 26 décembre. Les autres ont été regardés avant cette fusion, qui en a refondu vingt : aviron, badminton, biathlon, escalade, escrime, flipper, gelule, halterophilie, handball, hockey, judo, kayak, natation, pastilles, plongeon, rugby, seringue, surf, velo, volley. Leurs lignes sont à reprendre en jeu avant la pose.

| Borne | Vu | Jauges et commandes | Se devine ? | Signe et place |
|---|---|---|---|---|
| gym | J | bulle de poutre ; élan (3 crans) ; portée du sol ; hauteur et force aux anneaux ; tempo aux arçons et anneau du trampoline (mots) | non, sauf FORCE et TEMPO | **posé** : équilibre, élan, rythme, hauteur, force (remplace le mot) ; gestes au-dessus de la consigne |
| curling | J | force du tir (fronde) ; cadence du balai ; chaleur de la glace | non | **posé** : force au pied de l'arc, température et rythme au bord des leurs ; glisser vers le bas, lâcher, glisser de côté |
| patinage | J | balancier ; angle en virage ; réserve de poussée | non | **posé** : rythme sous l'arc, angle au pied, énergie dans l'anneau (la flèche reste quand il est plein) ; alterner, tenir, lâcher, glisser vers le haut |
| arc | J | cercle de visée qui se referme ; vent (chevrons) | cercle oui, vent non | **posé** : vent à gauche des chevrons ; glisser vers le bas, viser, lâcher |
| boxe | J | air des gants ; souffle (mot) ; conseils dessinés | oui | **posé** : souffle, mot et signe au niveau 1, signe seul ensuite. Gestes déjà dessinés : rien |
| athletisme | C | rythme des pas ; angle ; force ; vent ; rotation du disque | en partie | rythme, angle, force, vent, effet au pied des arcs |
| aviron | J | cycle de rame ; souffle (arc fin) ; cadence (bagues du curseur) ; cap | non | **posé** : souffle au pied de son arc (et sur les cartes), rythme au bout du cycle ; glisser de côté à côté de la barre. « Tenez, Lâchez » en mots : rien |
| badminton | J | smash prêt (mot) ; vent (mot, chevrons) ; quatre gestes nommés | oui | rien, ou vent à la place du mot |
| basket | J | arc du tir (instant du lâcher) ; série (points) | en partie | lâcher au niveau 1 ; série |
| biathlon | J | cœur ; éclair ; vent au tir | en partie | pouls, énergie et vent de la bibliothèque |
| bobsleigh | J | rythme de poussée ; élan ; écart à la ligne ; km/h, mots | en partie | **posé** : rythme en haut de la piste des repères, élan au bout de son arc, précision sous l'écart à la ligne |
| bowling | J | position, direction, force ; boutons « effet » | à confirmer | force ; boutons gardés |
| chariots | J | bulle du chargement ; dérapage ; boutons nommés | en partie | équilibre |
| duel | J | tubes de souffle ; seringue d'élan (mot) ; coups annoncés (flèches) | non pour les tubes | **posé** : souffle au pied des deux tubes. Élan écrit, flèches déjà dessinées : rien |
| escalade | J | souffle (arc, seulement quand il compte) ; anneau de prise ; multiplicateur | non | **posé** : souffle en haut de l'arc, avec lui seulement. Prises et gestes déjà dessinés : rien |
| escrime | C | ligne à parer ; feinte tenue | en partie | garde ; gestes |
| gelule | J | élan (mot, chevrons) ; enveloppe (mot) | oui | rien, chevrons à accorder |
| halterophilie | C | tirage ; équilibre ; poussée des jambes ; charge | en partie | force, équilibre, charge |
| handball | J | arc du saut ; viseur ; temps d'attaque | en partie | hauteur ; lâcher |
| hockey | C | arc d'armement ; barre à pousser | en partie | force ; tenir, lâcher |
| judo | J | anneau de déséquilibre ; jauge au sol ; durée de la tenue | non | **posé** : équilibre au bord de l'anneau, temps au pied du liseré doré. Doigt fantôme déjà là : rien |
| kayak | J | souffle (arc) ; multiplicateur (crans et chiffre) ; lampe (halo) | non pour le souffle | **posé** : souffle au pied de l'arc (et sur les cartes). Le reste se lit : rien |
| minigolf | J | force (« DOSE ») ; visée | oui | glisser vers le bas au niveau 1 |
| penalty | J | arc de frappe ; frappes nommées et dessinées | en partie | force ; viser, lâcher |
| plongeon | J | anneau d'appel ; consigne en mots | oui | gestes au niveau 1 |
| rugby | J | force du coup de pied ; vent (manche à air) ; mêlée (anneau et mot) | en partie | **posé** : force au bout de l'arc. Manche à air et mêlée claires : rien |
| sautski | J | bulle sous les skis ; vent (cadran, manche à air, mot) ; attente au départ (arc fin) | en partie | **posé** : équilibre à côté de l'éprouvette (et sur les cartes), temps sur l'arc fin quand il en reste peu. Vent clair : rien |
| ski | J | arc : dérapage en piste, équilibre dans les bosses, instant du lâcher aux crêtes ; km/h | non | **posé** : dérapage (seulement quand on dérape) ou équilibre, à côté de l'arc. Crêtes : zone verte et coche, pas de signe « lâcher », il pousserait à lâcher trop tôt |
| surf | J | distance à la mousse ; vitesse (arc à étoile) ; équilibre en longboard | non | **posé** : vague du côté de la mousse, élan au pied de la vitesse, équilibre au bout de l'arc du nez (et sur les cartes) |
| tour | J | bulle d'équilibre ; vent (manche à air) ; hauteur et série (mots) | en partie | équilibre |
| twirling | J | anneaux à toucher ; série (mot) | oui | alterner au niveau 1 |
| velo | J | jambes (mot) ; allure (mot au curseur) ; vent (mot) | oui | énergie et vent à la place des mots, à essayer |
| voile | J | arc : vent dans la voile, gîte, ou instant du virement ; nœuds | non | **posé** : vent ou équilibre, à côté de l'arc. Virement : zone verte et coche : rien |
| volley | J | anneaux ; trois temps nommés ; flèches | oui | rien |
| natation | J | bulles (souffle) ; chevrons (élan) | en partie | souffle et élan prêts, **pose en attente** (repris ailleurs) |
| haies | J, version d'avant la refonte | arc du saut (« TENIR ») ; signes au sol ; triangles des boutons | à revoir en jeu | **libre** (d231535) : reprendre ses signes au sol et ses triangles dans la bibliothèque, sans en ajouter |
| seringue | J, version d'avant la refonte | jauges à petite vague et coche | à revoir en jeu | **libre** : reprendre la vague dans la bibliothèque si le sens est le même |
| flipper | J | jauges nommées, ressort du lanceur | oui | tenir puis lâcher prêts, **en attente** |
| blisters, caisses, serpent | J | compteurs nommés | oui | rien |
| etageres, pastilles, labyrinthe | J | croix et boutons nommés, compteurs | oui | rien |
| tennis | J, version d'avant la refonte | deux boutons nommés | à revoir en jeu | **en attente** (refonte complète, claude/arcade-tennis) |
| pharmadoku | non joué | grille de logique, pas de jauge au canevas | sans objet | rien |

### À part (ne pas montrer au pharmacien)
| tir | J | bouton « flux » qui se remplit ; série et vagues (mots) | oui | rien, ou glisser de côté au niveau 1 |
