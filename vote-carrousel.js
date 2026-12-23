/* Vote de la Hype à la centrifugeuse (demande du pharmacien, 22 décembre) : « Quel jeu te fait le plus envie ? ».
   Ligne « propre au site » en fin d'index.html ; vote.js et api/votes.js ne sont pas touchés. Le bloc se pose dans la page Palmarès,
   au-dessus du bulletin de vote.js, qu'il replie derrière « Bulletin détaillé ». Sans ce fichier, la page garde son bulletin d'origine.
   Règle du vote inchangée : un geste écrit le bulletin ordinaire, la médaille de la famille du jeu et la plus grande Hype
   ({ code, joueur ou prenom, jeu, cats, remplacer }) ; les autres médailles du votant sont relues juste avant l'écriture et gardées.
   Anneau en CSS 3D, sans bibliothèque : NB flacons recyclés pour tous les jeux. Boîtes détourées par un contour (CONTOURS, produit par
   outils/vote-carrousel-contours.py) appliqué en clip-path : aucune image de plus. ?centrifugeuse=non coupe tout. */
(() => {
  if (typeof G === "undefined" || typeof CATS === "undefined" || !Array.isArray(G) || /[?&]centrifugeuse=non/.test(location.search)) return;
  const CONTOURS = {"l-ile-des-mookies.webp":[0.677,"#42AFF0",1.1,3.0,20.7,0.9,89.3,3.7,98.9,4.5,98.6,50.3,97.9,90.6,90.3,92.0,23.0,99.0,1.7,93.9,1.1,40.4],"archeo.webp":[0.948,"#42AFF0",1.6,4.0,83.6,0.6,99.4,1.8,99.4,50.2,98.9,74.0,95.9,86.4,87.0,90.1,12.9,99.4,4.4,94.1,2.5,54.2,0.8,8.6],"la-valse-des-fantomes.webp":[0.882,"#42AFF0",1.7,2.6,12.7,0.9,97.5,5.3,97.3,31.6,94.5,82.0,93.9,83.3,22.5,97.4,13.1,99.0,4.5,90.5,4.1,85.6],"l-encyclopedie-des-monstres.webp":[1.1,"#42DAF0",1.0,9.4,36.3,0.7,98.4,9.2,99.4,52.3,99.4,93.1,49.5,98.3,35.4,99.3,0.6,93.1],"micro-macro-kids-le-parc-zinzin.webp":[0.561,"#DAF042",0.4,3.0,11.1,0.5,23.4,0.9,99.2,4.6,99.2,95.1,15.5,99.3,0.4,96.8],"paleolino.webp":[0.832,"#4283F0",0.6,5.0,11.8,1.1,25.4,1.7,91.7,8.0,94.5,19.0,98.3,65.0,97.7,89.0,92.2,89.9,12.2,96.6,1.0,93.9,0.6,92.0],"capy-cabana.webp":[1.162,"#F08342",41.3,1.6,76.8,1.6,77,45,41.3,45],"spy-guy-pyramid.webp":[0.916,"#42AFF0",0.5,3.3,12.4,0.7,99.3,6.1,99.3,93.8,63.3,96.7,10.1,99.5,0.5,96.5],"boo-party.webp":[0.679,"#42DAF0",0.5,26.3,0.8,4.2,1.8,2.6,23.4,0.5,62.4,2.6,97.8,5.1,99.3,6.4,99.3,94.4,97.5,95.6,26.5,99.3,2.3,97.9,0.5,96.5],"miroir-magique.webp":[0.909,"#42F0DA",0.7,4.0,81.0,1.0,99.5,2.6,99.5,14.3,97.3,69.1,94.8,82.2,86.1,87.1,77.5,88.9,14.8,99.5,11.9,99.5,3.0,92.8,1.2,39.3],"detective-charlie-mysteres-au-manoir.webp":[0.873,"#42DAF0",0.6,2.2,1.4,1.1,28.8,0.6,94.5,2.5,99.4,3.7,99.4,83.7,98.6,84.5,24.0,99.4,20.0,99.4,0.6,93.2],"pouss-ta-poule.webp":[0.636,"#42AFF0",1.5,7.6,1.7,6.8,82.8,1.5,90.5,1.3,98.3,4.8,98.3,94.4,91.1,98.3,47.2,96.2,2.3,93.0,1.5,83.9],"athletes-de-compete.webp":[1.067,"#F05842",0.7,8.2,1.4,2.9,17.1,1.2,95.1,10.8,98.9,11.9,99.1,79.9,98.2,80.6,21.5,97.7,13.2,99.1,1.7,95.3,1.0,92.8],"restart.webp":[0.795,"#F0AF42",0.6,0.8,99.4,0.8,99.4,94.6,85.9,99.6,81.9,99.6,2.6,81.4,0.6,80.4],"splendor-kids.webp":[0.789,"#F0DA42",0.5,3.8,8.6,0.6,14.2,0.6,99.3,9.6,99.3,20.5,96.9,72.6,96.0,81.9,84.6,84.7,15.7,99.4,12.8,99.4,4.1,93.0,0.8,21.2],"cascadia-junior.webp":[0.85,"#42AFF0",1.5,13.3,71.0,2.4,82.4,1.2,98.6,5.9,94.9,77.4,91.1,79.0,21.8,98.5,18.7,98.7,5.8,89.2],"star-realms-academy.webp":[0.695,"#42DAF0",0.5,2.7,1.3,1.3,28.5,0.6,94.7,3.9,99.1,4.5,99.3,90.0,97.3,90.6,32.3,98.3,17.8,99.4,1.0,96.0,0.5,46.6],"toy-battle.webp":[1.0,"#DAF042",0.6,4.0,14.6,0.6,98.4,9.1,99.4,12.1,99.4,91.8,92.0,92.7,13.5,99.4,0.6,96.4],"flip-7-vengeance.webp":[0.681,"#F0DA42",0.5,1.0,1.1,0.6,98.8,0.6,99.3,1.0,99.3,40.1,98.8,91.4,42.9,97.5,21.2,99.4,5.0,97.9,1.6,93.7,0.5,38.6],"take-time.webp":[0.909,"#F0AF42",1.3,5.8,7.7,1.6,31.6,2.8,98.5,7.2,98.0,65.8,97.2,89.8,8.7,98.5,2.5,91.9],"vroom.webp":[0.666,"#42DAF0",0.5,6.5,20.6,0.5,24.8,0.5,99.3,9.3,99.3,90.3,22.7,99.3,0.5,93.1],"hot-streak.webp":[2.231,"#F08342",0.6,1.4,8.0,0.6,98.9,0.6,99.4,18.0,98.4,92.0,86.0,99.1,80.4,99.1,2.0,92.0,0.6,82.1],"dnup.webp":[0.573,"#42F058",0.6,5.5,12.3,0.6,24.9,0.7,97.2,4.1,98.8,4.4,99.4,61.3,99.4,97.4,47.4,99.2,10.4,99.4,0.6,97.4],"got-five.webp":[0.909,"#F042DA",3.0,7.8,74.2,1.4,87.0,0.5,99.4,4.1,99.4,7.9,94.4,78.9,93.0,81.0,16.8,99.1,13.3,98.6,6.5,89.4,0.6,11.5],"carnuta.webp":[0.671,"#42AFF0",0.9,5.0,15.3,1.1,22.7,1.1,98.1,7.8,98.9,8.7,98.9,93.0,97.8,93.3,17.2,99.3,0.6,95.6],"babioles.webp":[0.87,"#F0AF42",1.1,9.0,65.6,2.1,80.0,1.0,98.8,4.0,99.4,6.0,94.6,67.9,93.0,77.1,31.1,96.8,21.1,99.1,6.5,87.7,1.9,25.2],"cozy-stickerville.webp":[0.711,"#42AFF0",2.0,3.0,87.9,0.9,99.1,2.5,98.6,15.4,93.4,89.8,17.7,97.8,8.0,98.5,2.5,95.6,0.5,8.7],"fragments-solara.webp":[0.854,"#F05842",0.9,3.2,3.0,1.8,16.2,1.2,98.1,0.9,98.9,2.0,98.9,79.1,96.6,80.6,21.0,98.8,2.0,92.8,0.9,91.2],"ritual.webp":[0.641,"#F0DA42",2.8,33.8,3.3,7.9,13.0,1.2,40.2,4.0,84.5,9.8,96.4,12.8,97.5,22.2,98.3,77.4,97.5,92.1,12.2,98.9,2.2,94.2],"dewan.webp":[0.868,"#F0AF42",0.5,5.8,2.9,1.3,12.1,1.4,97.5,7.8,99.3,10.3,99.3,79.8,98.9,87.9,7.6,99.4,2.7,92.3,2.1,78.0],"botswana.webp":[0.691,"#F0AF42",0.5,4.3,9.4,0.6,20.7,0.8,73.0,3.6,99.3,5.4,99.3,93.9,96.8,94.6,18.1,99.4,9.4,99.4,0.5,95.7],"la-traversee-du-desert.webp":[0.55,"#4283F0",0.5,4.3,17.5,0.6,99.3,8.5,99.3,91.6,17.8,99.4,0.5,95.9],"carcassonne-labyrinth.webp":[0.866,"#F0AF42",0.6,2.4,12.4,0.7,99.4,5.4,99.4,14.1,96.7,73.9,95.7,83.8,56.6,91.5,13.6,99.5,3.4,91.5,3.0,85.9],"zenith.webp":[0.9,"#F0AF42",2.0,7.3,27.5,4.8,71.2,1.4,84.3,0.9,97.8,4.1,94.7,79.1,78.0,83.8,33.9,94.6,17.1,97.9,7.5,88.9],"rebirth.webp":[0.866,"#42AFF0",0.6,2.2,17.3,0.6,99.4,5.2,99.4,14.4,96.8,73.3,95.5,83.7,83.7,86.4,13.4,99.4,3.5,91.5,2.2,66.8],"moon-colony-bloodbath.webp":[0.939,"#F0DA42",0.6,3.3,17.1,0.6,99.4,5.7,99.4,55.7,99.0,93.6,17.1,99.4,0.6,97.3],"red-notice-le-million-ou-la-prison.webp":[0.757,"#F0AF42",0.6,3.1,13.4,0.6,21.3,0.6,97.5,4.1,99.4,4.5,99.1,93.2,97.7,93.9,19.9,99.4,15.2,99.4,0.6,95.5],"compile.webp":[0.889,"#B9A6F0",1.3,9.5,37.6,0.5,95.6,4.9,99.3,5.8,97.4,80.1,66.4,99.3,3.5,88.6,2.5,84.8,0.5,12.5],"leda.webp":[0.9,"#F0AF42",0.5,1.0,42.8,0.7,99.3,1.2,99.3,87.8,26.6,98.8,19.1,99.5,0.5,94.9],"le-destin-de-la-communaute.webp":[1.011,"#F05842",1.7,9.4,2.4,4.9,15.4,1.7,98.2,9.4,98.5,9.7,98.5,90.1,98.0,97.6,90.4,98.2,15.6,98.3,1.7,94.6],"la-communaute-de-l-anneau-le-jeu-de-plis-cooperatif.webp":[0.436,"#F05842",0.5,5.2,18.7,0.7,24.4,0.8,99.3,8.4,99.3,91.7,98.1,92.0,22.8,99.5,18.7,99.5,0.5,94.9],"eternal-decks.webp":[0.882,"#5842F0",2.2,5.6,13.0,1.2,97.2,10.0,98.2,21.9,97.2,91.2,96.6,91.9,23.8,97.5,11.4,98.2,1.6,94.9],"foret-mixte-smoky-mountains.webp":[0.639,"#F0AF42",0.5,4.6,19.0,0.7,99.3,8.6,99.3,91.4,78.9,93.8,18.2,99.5,0.5,95.6],"origin-story.webp":[0.705,"#F04283",0.5,8.1,3.0,1.7,80.8,6.0,99.3,7.5,99.1,92.2,94.8,92.8,6.8,99.5,3.5,98.9,0.8,91.3],"wondrous-creatures.webp":[0.689,"#42DAF0",0.5,71.4,1.3,2.9,18.1,0.6,26.1,0.6,99.3,7.0,99.3,91.5,97.2,92.0,22.5,99.4,0.5,96.1],"gaudi.webp":[0.814,"#42AFF0",0.7,1.4,27.7,0.5,89.7,1.2,99.5,1.8,99.5,79.9,98.4,80.6,19.3,98.8,0.7,92.3],"kingdom-crossing.webp":[0.841,"#F0AF42",1.7,3.6,18.1,0.8,98.4,7.9,98.4,81.6,48.3,93.1,18.3,99.1,1.9,92.4,1.5,32.7],"bella-vista.webp":[0.959,"#F0AF42",2.5,6.6,15.9,1.0,97.6,9.6,97.6,91.6,15.9,98.9,2.1,92.7],"greylune.webp":[0.934,"#F0AF42",0.9,1.6,16.3,0.9,98.7,1.6,98.7,87.2,21.1,98.8,1.0,94.4],"civolution.webp":[0.836,"#42AFF0",0.9,10.5,5.8,1.4,98.0,12.1,98.0,88.0,92.1,88.9,4.1,98.6,1.1,90.6],"seti-recherche-d-intelligence-extraterrestre.webp":[1.009,"#42DAF0",1.3,3.7,2.0,2.0,27.8,1.6,97.6,4.4,98.5,5.7,98.5,73.9,97.5,75.5,59.5,86.7,16.7,98.6,1.5,92.0],"arcs.webp":[0.971,"#F05842",0.9,9.7,5.4,0.7,93.5,15.1,99.2,16.9,99.3,84.7,91.7,86.2,7.4,99.5,3.8,99.3,0.5,90.8],"fourmis.webp":[0.702,"#42DAF0",0.5,7.8,12.1,0.6,22.4,1.3,99.3,8.9,99.3,91.1,89.0,92.3,12.6,99.4,0.5,91.8],"galactic-cruise.webp":[0.7,"#F0AF42",2.3,5.0,17.5,1.1,95.8,10.4,97.4,14.3,98.4,93.9,18.7,98.6,1.8,97.1],"luthier.webp":[0.684,"#F0AF42",1.8,6.3,11.9,1.0,44.6,4.9,98.0,12.3,98.0,86.8,97.5,87.8,16.5,98.4,10.1,98.9,1.8,93.6],"sweet-lands.webp":[0.68,"#F0AF42",2.1,4.9,81.2,1.3,99.1,4.5,99.4,8.2,93.9,83.9,88.5,86.0,19.2,98.5,16.1,98.4,6.3,91.5,5.7,87.6,0.6,10.5],"recall.webp":[0.866,"#F08342",0.8,2.5,15.8,0.6,93.0,3.6,99.2,4.3,98.3,24.9,95.1,80.0,15.2,98.9,5.3,89.3,0.8,7.1],"covenant.webp":[0.789,"#F08342",2.2,3.1,21.4,1.3,97.6,6.1,98.3,6.6,98.3,80.9,82.2,85.1,24.3,97.8,18.3,98.7,2.2,93.4],"shackleton-base.webp":[0.87,"#F05842",1.6,4.4,23.7,0.9,98.5,4.6,98.3,84.2,83.3,87.5,36.3,96.5,19.8,98.8,1.8,91.2],"world-order.webp":[0.814,"#42DAF0",0.5,8.6,15.7,0.6,97.6,13.3,99.1,13.9,99.3,87.4,15.7,99.4,12.6,99.4,0.5,92.4],"near-l-echo-des-civilisations.webp":[0.921,"#4283F0",0.5,4.2,9.4,0.6,99.2,5.6,99.3,69.6,99.0,92.7,10.3,99.4,0.9,95.2],"ayar-les-enfants-du-soleil.webp":[0.852,"#F0AF42",0.9,3.9,42.2,2.0,81.9,0.6,99.3,1.8,95.8,50.0,93.3,73.8,61.6,84.6,26.2,95.9,17.9,97.8,7.6,90.6,5.7,71.5,0.5,6.8],"greenwood.webp":[0.893,"#F08342",1.1,3.3,78.8,0.9,98.9,5.1,98.9,88.9,19.5,99.0,1.7,89.4,0.9,13.2],"orloj.webp":[0.868,"#F0AF42",1.4,7.4,7.5,0.9,43.7,4.1,87.0,8.5,98.7,10.4,98.9,47.8,98.5,89.5,15.2,98.5,7.7,99.0,1.6,91.9],"queen-alice.webp":[1.143,"#F05842",2.0,8.4,9.6,2.1,91.6,12.6,97.8,14.8,98.3,86.2,97.3,87.0,48.4,94.3,22.5,97.5,8.3,97.5,1.8,89.4],"tea-rum.webp":[0.812,"#F08342",0.5,6.5,13.5,0.7,18.9,0.7,93.9,10.6,99.3,11.7,99.3,86.8,27.2,97.9,13.7,99.3,0.5,92.5],"the-old-king-s-crown.webp":[0.736,"#42AFF0",1.1,6.4,11.1,0.9,15.7,0.9,85.5,5.2,98.4,6.4,98.4,91.3,97.5,93.2,73.3,95.2,11.1,99.0,1.6,93.7],"the-anarchy.webp":[0.907,"#F08342",0.6,8.1,16.3,0.7,99.4,10.0,98.4,93.0,91.6,93.8,16.9,99.5,0.6,94.0],"keyside.webp":[1.293,"#42DAF0",0.4,10.0,8.1,1.5,17.3,1.5,99.2,11.6,99.2,88.4,19.4,98.3,9.0,98.9,0.4,90.0],"andromeda-s-edge.webp":[0.925,"#42AFF0",1.7,17.4,86.0,1.2,98.8,5.4,95.5,73.7,87.0,76.9,21.5,96.8,14.7,98.6,4.7,91.0,1.1,19.5],"the-voynich-puzzle.webp":[0.886,"#F0AF42",0.6,4.7,10.5,0.6,97.6,8.7,99.4,9.3,97.8,86.9,96.6,87.4,11.5,99.4,2.5,90.4,1.6,86.7],"dune-imperium-insurrection.webp":[0.959,"#F0AF42",0.7,1.7,86.8,0.6,99.5,1.5,94.5,79.6,94.0,83.5,11.5,99.4,6.0,88.1],"le-chateau-blanc-duel.webp":[0.839,"#F0AF42",1.3,2.5,18.3,1.1,90.8,2.1,98.4,3.0,98.6,82.2,95.2,83.8,18.3,98.8,1.3,93.5],"le-seigneur-des-anneaux-cercle-du-conflit.webp":[0.823,"#F0AF42",0.4,3.0,9.8,0.5,16.3,0.9,99.2,8.8,99.2,91.2,13.1,99.3,0.4,96.8],"terrorscape.webp":[0.891,"#F08342",0.6,3.9,26.6,0.6,32.7,0.6,95.9,5.7,99.4,6.6,99.4,81.4,98.2,82.2,42.8,96.5,28.0,99.2,0.6,88.9],"schadenfreude.webp":[0.482,"#F05842",1.7,1.9,24.1,1.0,98.0,1.9,98.7,18.5,98.0,85.7,97.6,95.1,92.9,95.6,18.2,99.3,2.5,96.7,2.1,79.7],"dj-set-monte-le-son.webp":[0.704,"#42AFF0",0.6,1.7,12.4,0.6,41.6,1.0,81.0,3.3,99.4,4.8,99.4,92.2,98.8,93.3,29.7,99.4,13.0,99.4,0.6,97.5],"orbita.webp":[0.802,"#4283F0",1.7,2.5,90.8,1.3,98.7,2.9,96.1,92.2,94.3,93.7,9.2,98.9,3.7,92.7,1.3,8.4],"rollie-derby.webp":[0.902,"#F04258",1.6,4.4,47.6,2.1,87.7,0.6,98.5,2.4,98.7,13.9,96.7,74.4,93.8,86.9,81.4,91.5,16.9,99.4,12.6,99.4,1.8,93.4,1.4,79.2],"spirits-of-the-wild-awakening.webp":[0.866,"#42AFF0",0.5,2.2,8.7,0.5,23.3,0.5,98.7,5.0,99.3,10.3,95.9,82.7,95.5,83.6,13.4,99.3,3.4,91.3,0.5,9.3],"manoir-bizarre.webp":[0.682,"#4283F0",1.1,4.2,77.9,0.6,99.4,2.7,99.4,8.6,95.0,85.0,90.1,86.4,28.0,98.0,18.7,99.4,6.8,91.0,6.3,88.5,0.6,8.9],"journey-horizon.webp":[0.611,"#F0AF42",0.5,3.2,14.0,0.6,21.0,0.6,97.2,4.5,99.3,13.1,95.2,85.3,80.8,88.4,21.5,99.4,17.8,99.4,4.8,91.8,4.2,87.9,0.5,11.9],"terrasses-de-kanoa.webp":[0.968,"#42AFF0",0.4,5.6,12.8,0.5,18.8,0.7,98.9,6.9,99.2,92.3,14.8,99.3,0.4,94.7],"kaspela-la-cite-au-temps-fige.webp":[0.584,"#F0AF42",1.2,4.5,16.0,0.9,95.5,7.6,98.8,8.9,98.8,95.1,88.2,98.8,4.5,84.6,2.4,82.4],"lamalaya.webp":[0.979,"#F08342",0.6,4.4,79.7,0.7,85.7,0.7,99.4,3.8,98.8,69.3,98.1,91.9,15.7,99.5,10.0,98.7,0.9,93.5,0.6,79.7],"operation-noisettes.webp":[0.904,"#F08342",1.4,6.9,19.8,1.2,32.6,2.5,94.9,10.6,98.4,11.8,98.2,84.5,97.1,88.7,20.3,98.6,2.0,93.7],"zombie-kidz-evolution.webp":[0.896,"#F08342",0.6,4.0,11.6,0.5,43.7,2.3,95.1,6.0,99.4,7.9,99.4,28.7,98.2,85.9,97.6,87.8,15.4,99.3,2.0,91.7,0.8,43.2],"puzzle-odyssey-lula.webp":[0.916,"#42AFF0",1.0,4.9,5.7,4.3,87.1,1.2,99.3,5.9,98.5,76.8,95.4,90.4,84.8,93.8,14.7,99.4,1.0,93.8],"la-planche-des-pirates.webp":[0.7,"#42DAF0",2.6,3.6,81.8,1.0,98.9,2.6,98.1,44.6,96.6,90.1,16.0,98.9,4.6,94.1,3.1,85.3],"wyrmspan.webp":[0.768,"#42AFF0",0.7,7.8,9.7,0.6,14.3,1.1,96.3,15.6,99.3,16.4,98.9,86.8,97.7,87.4,10.6,99.2,1.4,93.5,0.7,53.1],"7-yokai.webp":[0.689,"#F0AF42",1.3,7.9,7.1,1.2,10.5,0.9,42.5,4.1,98.5,10.4,98.0,88.7,97.2,89.1,10.2,99.1,1.8,91.4],"fromage.webp":[0.945,"#F0DA42",1.4,3.1,11.7,1.3,98.2,4.2,97.4,52.5,96.1,88.0,76.3,91.0,18.2,98.6,12.5,98.7,2.4,91.3,0.9,7.7],"endeavor-eaux-profondes.webp":[0.912,"#F0AF42",0.9,6.9,2.3,6.2,73.8,1.4,88.0,1.2,98.4,3.5,98.0,20.6,94.9,82.9,79.4,86.6,13.3,99.0,5.2,91.5,4.4,85.9,1.5,25.7],"plaidoirie-1936-la-trilogie-noire.webp":[0.691,"#F0AF42",0.6,1.8,13.9,0.6,98.1,2.9,98.7,3.4,99.4,98.0,94.1,98.3,6.0,99.4,0.6,98.0],"la-colline-aux-feux-follets.webp":[0.939,"#F0AF42",2.5,5.3,87.8,1.4,98.5,3.4,96.8,63.2,95.6,86.3,11.5,98.5,5.1,92.3,1.0,7.1],"fliptoons.webp":[0.629,"#42AFF0",3.4,42.2,6.7,13.7,8.7,7.5,39.9,1.3,87.9,4.3,94.9,20.7,97.1,46.1,97.4,86.0,65.1,92.3,34.2,97.6,27.2,98.2,3.1,90.6],"minikin-city.webp":[0.668,"#DAF042",1.2,3.8,2.3,2.8,84.2,1.0,97.4,3.7,98.7,76.4,94.5,89.9,92.6,91.7,77.8,95.6,11.2,98.6,1.2,92.6],"microlonies.webp":[0.668,"#F0DA42",0.6,0.6,99.4,0.6,99.4,99.4,0.6,99.4],"le-petit-theatre.webp":[1.376,"#F05842",0.6,1.6,33.2,0.6,89.5,0.6,99.4,2.2,99.4,22.0,97.8,79.5,97.1,84.8,15.0,99.4,10.1,99.4,6.6,94.7,2.1,79.0,0.6,25.7],"la-colere-de-la-montagne-de-feu.webp":[0.848,"#F05842",0.6,3.2,1.4,2.2,21.0,0.6,98.3,5.9,99.4,6.8,99.4,87.0,91.3,88.8,43.6,96.0,18.7,99.4,0.6,94.8],"soupcons.webp":[0.655,"#DAF042",0.6,3.0,66.0,0.6,87.1,0.6,99.4,1.8,99.4,31.7,98.1,89.5,93.9,90.4,17.1,99.4,13.0,99.4,1.5,92.8,0.6,38.3],"panorama.webp":[0.579,"#42DAF0",0.6,7.3,37.8,3.7,76.1,0.7,90.6,4.3,99.4,76.4,99.4,88.7,56.9,96.5,36.8,99.5,29.5,99.5,19.2,94.1,17.6,91.4,0.6,14.4],"wingspan-pocket.webp":[0.646,"#42AFF0",0.5,8.2,7.5,0.6,18.1,0.6,65.2,4.1,99.3,7.1,99.3,93.0,98.7,93.4,41.1,97.9,8.1,99.4,2.8,94.1,0.5,85.8],"the-gang-edition-deluxe-integrale.webp":[0.55,"#F0AF42",0.6,5.6,22.0,0.6,33.0,0.6,99.4,13.9,99.4,96.4,91.8,97.1,32.4,99.4,0.6,98.3],"cat-40.webp":[0.954,"#F0DA42",2.1,6.9,5.2,5.5,61.5,2.7,85.9,2.7,97.9,5.3,97.2,88.3,96.6,88.8,24.3,97.3,11.3,98.0,4.3,89.5],"chouineurs.webp":[0.789,"#F0AF42",0.6,4.2,9.7,3.4,67.2,1.2,86.9,1.1,99.4,3.9,96.7,87.3,96.2,90.3,14.0,99.3,3.3,90.9,2.4,68.6],"feya-s-swamp.webp":[0.857,"#AFF042",0.9,6.9,4.8,0.6,92.1,9.2,98.8,10.1,99.5,13.1,99.5,89.8,96.6,90.4,5.2,99.4,0.7,93.5],"hantise.webp":[0.702,"#8342F0",3.0,8.3,29.9,1.4,32.9,1.4,97.0,7.4,97.0,92.3,32.2,98.4,3.0,90.7],"orapa-mine.webp":[0.734,"#4258F0",0.5,19.5,0.7,4.7,20.2,0.6,99.3,6.4,99.0,92.5,63.9,95.9,20.6,99.4,0.5,95.7],"medical-mysteries-miami.webp":[0.679,"#F042DA",0.6,1.1,1.1,0.5,98.1,0.9,99.4,2.7,99.4,84.0,95.3,85.2,22.5,99.2,0.6,93.0],"behind-purple.webp":[0.586,"#F042AF",0.5,7.5,18.2,0.6,20.9,0.6,97.8,10.0,99.3,21.8,97.2,87.4,77.9,90.9,22.1,99.4,19.4,99.4,3.5,92.0,2.3,90.2,0.5,18.3],"guilty-fontainebleau-1543.webp":[0.652,"#42F0AF",0.6,4.0,19.8,0.9,96.4,8.6,98.6,9.5,98.6,94.9,97.2,95.6,19.5,99.5,1.4,98.4,0.6,97.4],"l-ombre-de-hawkins.webp":[0.637,"#F0DA42",0.6,1.3,12.8,0.6,95.5,3.9,99.4,4.6,99.4,91.3,95.0,92.3,12.8,99.2,0.6,97.4],"les-secrets-de-warden-keene.webp":[0.682,"#F0DA42",0.5,4.5,3.4,3.9,77.9,0.6,99.3,2.9,99.3,11.7,95.4,77.0,93.6,85.6,23.3,98.8,18.6,99.4,6.7,90.9,6.2,87.6,0.5,13.3]};
  // Une punchline par jeu sous son nom, qui dit simplement ce qu'on y fait (demandes du pharmacien, 23 décembre) ; d'après sa fiche, rangée au nom exact
  // du champ « n ». Un jeu ajouté ou renommé sans phrase n'affiche rien.
  const PHRASES = {
    "L'Île des Mookies": "Dix minutes, deux joueurs : la meilleure mémoire rafle tout.",
    "Archeo": "On creuse couche par couche, on déterre un dinosaure.",
    "La Valse des Fantômes": "Trois magiciens, un château, et surtout zéro fantôme à croiser.",
    "L'Encyclopédie des Monstres": "Un memory en équipe pour traquer les monstres du monde entier.",
    "Micro Macro Kids : Le Parc Zinzin": "Une ville géante, 22 enquêtes : ouvre l'œil !",
    "Paleolino": "Dix inventions à bâtir avant que le mammouth s'endorme.",
    "Capy Cabana": "Guidez les animaux vers la cabane, de mémoire et en équipe.",
    "Spy Guy Pyramid": "Le coupable s'enfuit : cherchez-le dans l'image, vite !",
    "Boo Party": "Une voyante contre des monstres qui changent de costume.",
    "Miroir Magique": "Dix objets à repérer : le plus rapide gagne.",
    "Détective Charlie : Mystères au Manoir": "Un manoir, des suspects, un coupable : à vous de trouver.",
    "Pouss' ta Poule !": "Des poules, des œufs, et l'art de s'arrêter à temps.",
    "Athlètes de Compète": "Une course où chaque coureur triche avec son pouvoir.",
    "Restart": "Débarrasse-toi de tes tuiles dans l'ordre, sinon ça coûte.",
    "Splendor Kids": "Mission royale : amasse les bonnes ressources.",
    "Cascadia Junior": "Pose tes paysages, accueille les animaux, bats les grands.",
    "Star Realms Academy": "Carte après carte, monte la flotte qui gagnera le duel.",
    "Toy Battle": "Deux armées de jouets, une seule chambre à conquérir.",
    "Flip 7 Vengeance": "Encore une carte ? Oui, et ton voisin va le regretter.",
    "Take Time": "On se met d'accord, puis plus un mot : 40 défis à relever.",
    "Vroom": "Pousse ta voiture en bois : on arrive ensemble ou pas du tout.",
    "Hot Streak": "Parie sur une mascotte, crie très fort, perds avec le sourire.",
    "dnup": "Débarrasse-toi de tes cartes, avant que tout se retourne.",
    "Got Five !": "Des tuiles cachées à ranger grâce aux indices des autres.",
    "Carnuta": "Druides, runes et potions : la bonne recette en 25 minutes.",
    "Babioles": "Ce que tu mises, les autres le gagnent. Mise bien.",
    "Cozy Stickerville": "Colle des autocollants, bâtis un village, écris son histoire.",
    "Fragments : Solara": "Un puzzle géant qui raconte une aventure, à vivre une fois.",
    "Ritual": "Réussir ensemble, en musique, sans un mot ni un geste.",
    "Dewan": "Plante tes camps au bon endroit pour remplir ta mission.",
    "Botswana": "Une carte, un animal, et la cote qui s'affole.",
    "La Traversée du Désert": "Tes chameaux d'abord à l'oasis, ceux des autres coincés.",
    "Carcassonne Labyrinth": "Carcassonne, mais le plateau bouge.",
    "Zenith": "Chaque carte sert à trois choses. Laquelle choisir ?",
    "Rebirth": "Une tuile par tour pour rebâtir l'Écosse ou l'Irlande.",
    "Moon Colony Bloodbath": "Ta colonie lunaire va mal finir. Fais-la durer.",
    "Red Notice : Le Million ou la Prison": "Une faussaire en fuite, une agente du FBI : qui craque ?",
    "Compile": "Deux intelligences artificielles, un duel, trois lignes.",
    "Leda": "Quatre clans, une petite grille, zéro cadeau.",
    "Le Destin de la Communauté": "Menez Frodon au Mordor, tous ensemble, sous l'Œil de Sauron.",
    "La Communauté de l'Anneau : Le Jeu de Plis Coopératif": "Le Seigneur des Anneaux se rejoue en équipe, pli après pli.",
    "Eternal Decks": "Tes cartes sont ta vie, et personne n'a le droit de parler.",
    "Forêt Mixte : Smoky Mountains": "Plante des arbres, attire les animaux, fais grandir ta forêt.",
    "Origin Story": "Héros ou vilain : chaque pouvoir gagné change les règles.",
    "Wondrous Creatures": "Des créatures fabuleuses, un sanctuaire, des combos partout.",
    "Gaudí": "Des mosaïques à composer : seuls tes pires scores comptent.",
    "Kingdom Crossing": "Sept ponts, et chacun se ferme derrière toi.",
    "Bella Vista": "Construis haut, vole la vue du voisin.",
    "Greylune": "Tes villageois partent au printemps, reviennent en été.",
    "Civolution": "Invente une espèce, mène-la à travers quatre ères.",
    "SETI : Recherche d'Intelligence Extraterrestre": "Sommes-nous seuls ? À toi de chercher dans l'espace.",
    "Arcs": "Des empires spatiaux se déchirent, une carte à la fois.",
    "Fourmis": "Une fourmilière, un jardin à conquérir, aucune pitié.",
    "Galactic Cruise": "Construis des navettes, vends des croisières dans l'espace.",
    "Luthier": "Fabrique les plus beaux instruments, séduis les mécènes.",
    "Sweet Lands": "Un pays de bonbons, une stratégie sans douceur.",
    "Recall": "Jouer une carte ou tout reprendre ? Tout est là.",
    "Covenant": "Des nains, trois ères, une cité à bâtir.",
    "Shackleton Base": "La première base sur la Lune, c'est toi qui la bâtis.",
    "World Order": "Quatre grandes puissances, un seul monde à dominer.",
    "Near : L'Écho des Civilisations": "Douze tours pour ta civilisation, et chaque carte aide un rival.",
    "Ayar : Les Enfants du Soleil": "La légende inca, d'une grotte jusqu'à Cuzco.",
    "Greenwood": "Libère les créatures que les druides retiennent.",
    "Orloj": "Monte l'horloge de Prague, rouage après rouage.",
    "Queen Alice": "Passe le miroir, joue tes pièces, prends la couronne.",
    "Tea & Rum": "Du thé, du rhum, deux scores : fais fortune sur les mers.",
    "The Old King's Crown": "Le roi se meurt. Six cartes en main pour lui succéder.",
    "The Anarchy": "Cinq manches pour assiéger l'Angleterre, crayon en main.",
    "Keyside": "Un port, des navires, des dés : fais tourner le commerce.",
    "Andromeda's Edge": "Fonde ta civilisation aux confins d'Andromède.",
    "The Voynich Puzzle": "Le livre le plus mystérieux du monde : à toi de le lire.",
    "Dune : Imperium – Insurrection": "Bâtis ton deck, place tes agents, seul ou jusqu'à six.",
    "Le Château Blanc Duel": "Deux clans, une cour, trente minutes pour s'imposer.",
    "Le Seigneur des Anneaux : Cercle du Conflit": "Tu joues les gentils et les méchants, en même temps.",
    "Terrorscape": "Un tueur, un manoir : cache-toi, ou chasse.",
    "Schadenfreude": "Ici, c'est la deuxième meilleure carte qui gagne.",
    "DJ Set Monte le Son !": "Ni titre, ni artiste : trouve le thème caché de la chanson.",
    "Orbita": "Un duel de cartes à gagner, mais de justesse.",
    "Rollie Derby": "Combien de billes lances-tu ? Secret, puis tout dévale !",
    "Spirits of the Wild : Awakening": "Collecte les pierres, comble les esprits, crains le Coyote.",
    "Manoir Bizarre": "Bâtis un hôtel monstrueux pour des invités mystérieux.",
    "Journey : Horizon": "Ton carnet de voyage en quinze minutes, carte après carte.",
    "Terrasses de Kanoa": "Empile des tuiles, sculpte une île en relief.",
    "Kaspela : La Cité au Temps Figé": "Un livre qui se déplie sur cinq mètres, trente énigmes dedans.",
    "Lamalaya": "Fais grimper tes lamas, bloque ceux des autres.",
    "Opération Noisettes": "Vole toutes les noisettes sans réveiller la belette.",
    "Zombie Kidz Évolution": "Des zombies à l'école ? Repoussez-les tous ensemble !",
    "Puzzle Odyssey : Lula": "Un puzzle, une baleine à sauver, une histoire à choisir.",
    "La Planche des Pirates": "Fais tomber les éléphants pirates des autres, pas les tiens.",
    "Wyrmspan": "Aménage tes grottes, attire les plus beaux dragons.",
    "7 Yokai": "Capture les esprits malins, un pli à la fois.",
    "Fromage": "Deviens le roi du fromage : tout le monde joue en même temps.",
    "Endeavor : Eaux Profondes": "Plonge toujours plus profond, découvre l'océan.",
    "Plaidoirie 1936 : La Trilogie Noire": "Un procès, deux camps : sois le plus convaincant.",
    "La Colline aux Feux Follets": "Courez tous sauver le magicien, la sorcière rôde !",
    "FlipToons": "Recrute ta bande de toons et fais-en des stars.",
    "Minikin City": "De tout petits habitants, de vieux objets, une grande cité.",
    "Microlonies": "Mène ta colonie de fourmis : bâtir, chasser, s'étendre.",
    "Le Petit Théâtre": "Fais des phrases, et le conte prend vie sur scène.",
    "La Colère de la Montagne de Feu": "Des dinosaures, des dés, et un volcan qui change tout.",
    "Soupçons": "Quinze minutes de bluff, un objectif secret, des serpents.",
    "Panorama": "Le plus beau paysage vu d'une montgolfière, tuile par tuile.",
    "Wingspan Pocket": "Tout Wingspan dans la poche : des oiseaux et des combos.",
    "The Gang (Édition Deluxe Intégrale)": "Un braquage au poker, en équipe, sans parler de ses cartes.",
    "Cat 40": "Attire le chat sans dépasser la cible, sinon il file ailleurs.",
    "Chouineurs": "Un jeu de cartes où se plaindre fait gagner.",
    "Feya's Swamp": "Des clans d'amphibiens se disputent le même marais.",
    "Hantise": "Éteignez tout : un rituel dans le noir pour sauver les possédés.",
    "Orapa Mine": "Envoie des ondes dans la roche, devine où sont les gemmes.",
    "Medical Mysteries : Miami": "Quatre patients, le temps presse : à vous le diagnostic.",
    "Behind Purple": "Trois tableaux à reconstituer, un secret au dos.",
    "Guilty : Fontainebleau 1543": "Un complot à la cour, des indices à sentir pour de vrai.",
    "Dossiers Criminels : L'Ombre de Hawkins": "Un vrai dossier à éplucher, dans l'univers de Stranger Things.",
    "Les Secrets de Warden Keene": "Un cimetière, des tombes, des secrets à déterrer."
  };
  const API = "/api/votes", KS = Object.keys(CATS).sort((a, b) => CATS[a].o - CATS[b].o), BY = new Map(G.map(g => [g.n, g]));
  const TEINTE = { E: "#FF8B42", F: "#F2A9DF", I: "#F3D44C", X: "#A488FF" };
  const q = (s, e = document) => e.querySelector(s), h = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
  const norm = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").toLowerCase();
  const mod = (a, n) => ((a % n) + n) % n, borne = (v, a, b) => Math.min(b, Math.max(a, v)), mel = (a, b, t) => a + (b - a) * t;
  const calme = () => Boolean(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const vib = n => { try { if (window.PharmacoVibre) window.PharmacoVibre(n); } catch (e) {} };
  // Ordre tiré au sort à chaque visite : dans un carrousel, les premières cartes seraient favorisées.
  const ORDRE = G.slice(); for (let i = ORDRE.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ORDRE[i], ORDRE[j]] = [ORDRE[j], ORDRE[i]]; }

  /* ---------- Dessins ---------- */
  const DENTS = Array.from({ length: 120 }, (_, i) => { const a = i * Math.PI / 60, r = 54 + 3.4 * Math.cos(a * 24); return (60 + r * Math.sin(a)).toFixed(1) + " " + (60 - r * Math.cos(a)).toFixed(1); }).join("L");
  const DEFS = '<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs><linearGradient id="vkMe" x1=".1" y1="0" x2=".9" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".32" stop-color="#fff" stop-opacity=".1"/><stop offset=".5" stop-color="#fff" stop-opacity=".5"/><stop offset=".62" stop-color="#3A1200" stop-opacity=".05"/><stop offset="1" stop-color="#3A1200" stop-opacity=".5"/></linearGradient>'
    + '<radialGradient id="vkCo" cx=".38" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#FFF3D2"/><stop offset="1" stop-color="#E2C27A"/></radialGradient><path id="vkArc" d="M60 98.5a38.5 38.5 0 1 1 .01 0"/></defs></svg>';
  // Forme galénique de la famille, reprise du dessin en volume des onglets du catalogue (relief.js) quand il est là.
  const forme = k => { const s = q('#tabs .tab[data-c="' + k + '"] .ic svg'); return s ? s.innerHTML : '<circle cx="16" cy="16" r="9" fill="' + TEINTE[k] + '"/>'; };
  // Sceau de cire et de métal : or au logo de l'unité pour le choix, à la couleur et à la forme de la famille pour une médaille.
  const sceau = (or, k) => '<svg class="vk-sc" viewBox="0 0 120 134" aria-hidden="true"><path d="M36 92 24 131l15-7 9 9 10-34zM84 92l12 39-15-7-9 9-10-34z" fill="' + (or ? "#EC7739" : "#5B35C4") + '"/><path d="M36 92 24 131l15-7 5-27zM84 92l12 39-15-7-5-27z" fill="#fff" fill-opacity=".22"/>'
    + '<path d="M' + DENTS + 'Z" fill="' + (or ? "#EDB92F" : TEINTE[k]) + '"/><path d="M' + DENTS + 'Z" fill="url(#vkMe)"/><circle cx="60" cy="60" r="47.5" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6"/><circle cx="60" cy="61.2" r="47.5" fill="none" stroke="#3A1200" stroke-opacity=".3" stroke-width="1.2"/>'
    + '<text font-family="Lilita One" font-size="12.5" fill="#3B1D00"><textPath href="#vkArc" textLength="236">' + h(or ? "MON CHOIX ★ LOT LIBÉRÉ ★ " : "MÉDAILLE ★ " + CATS[k].n.toUpperCase() + " ★ ") + '</textPath></text><circle cx="60" cy="60" r="30.5" fill="#3A1200" fill-opacity=".35"/><circle cx="60" cy="59" r="29.5" fill="url(#vkCo)"/>'
    + (or ? '<image href="img/logo-p.webp" x="36" y="35" width="48" height="48"/>' : '<svg x="38" y="37" width="44" height="44" viewBox="0 0 32 32" fill="none" stroke="#26076D" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round">' + forme(k) + "</svg>")
    + '<path d="M24 40a42 42 0 0 1 40-24c-16 4-28 12-34 26z" fill="#fff" fill-opacity=".5"/></svg>';
  const fiole = '<span class="vk-col"></span><span class="vk-cap"></span><span class="vk-corps"><i class="vk-liq"></i><i class="vk-gl"></i></span>';
  const fl = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // Boîte détourée, calée dans un cadre de l par ht (en px) : le contour donne la forme, le cadre se règle sur elle et non sur l'image blanche.
  function boite(g, l, ht) {
    const c = CONTOURS[g.img]; if (!c) return '<img src="img/' + h(g.img) + '" alt="" draggable="false" class="nu" style="max-width:' + l + "px;max-height:" + ht + 'px">';
    const X = [], Y = []; for (let i = 2; i < c.length; i += 2) { X.push(c[i]); Y.push(c[i + 1]); }
    const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), r = c[0], w = Math.min(l / (x1 - x0), ht * r / (y1 - y0)) * 100, k = w / r;
    return '<img src="img/' + h(g.img) + '" alt="" draggable="false" style="width:' + w.toFixed(1) + "px;height:" + k.toFixed(1) + "px;left:" + ((l - (x0 + x1) / 100 * w) / 2).toFixed(1) + "px;top:" + ((ht - (y0 + y1) / 100 * k) / 2).toFixed(1) + "px;clip-path:polygon(" + X.map((x, i) => x + "% " + Y[i] + "%").join() + ')">';
  }
  // Enseigne de cinéma (demande du pharmacien, 22 décembre) : cadre d'ampoules jaunes, « ENVIE ? » en lettres-boîtiers garnies
  // d'ampoules. Les ampoules allumées sont rangées en calques entiers (quatre phases du cadre, un pair et un impair par lettre) :
  // seule l'opacité de ces calques bouge, et jamais plus de trois éclats par seconde.
  const SEQ = ["chenille", "lettres", "alterne", "bis", "vague"];
  function enseigne() {
    const LB = 100, HB = 35, pts = [], nb = 48, ray = 5, dr = [LB - 5 - 2 * ray, HB - 5 - 2 * ray], arc = Math.PI * ray / 2, tot = 2 * (dr[0] + dr[1]) + 4 * arc;
    for (let i = 0; i < nb; i++) { // le long du cadre arrondi, à pas constant
      let t = i * tot / nb, k = 0; const seg = [dr[0], arc, dr[1], arc, dr[0], arc, dr[1], arc]; while (t > seg[k]) t -= seg[k++];
      const u = t / ray, X = LB - 2.5, Y = HB - 2.5, f = [[2.5 + ray + t, 2.5], [X - ray + ray * Math.sin(u), 2.5 + ray - ray * Math.cos(u)], [X, 2.5 + ray + t], [X - ray + ray * Math.cos(u), Y - ray + ray * Math.sin(u)], [X - ray - t, Y], [2.5 + ray - ray * Math.sin(u), Y - ray + ray * Math.cos(u)], [2.5, Y - ray - t], [2.5 + ray - ray * Math.cos(u), 2.5 + ray - ray * Math.sin(u)]][k]; pts.push(f);
    }
    // Squelette de chaque lettre (hauteur 12) : le trait épais fait le boîtier, les ampoules suivent le trait.
    const E = [[[7, 0], [0, 0], [0, 12], [7, 12]], [[2, 6], [5.6, 6]]], Q = [[[0, 2.6], [1.4, .5], [3.8, 0], [6.2, .8], [7, 3], [6, 5.2], [3.7, 6.6], [3.6, 8.4]], [[3.6, 12], [3.6, 12.01]]];
    const LET = [[E, 7], [[[[0, 12], [0, 0], [8, 12], [8, 0]]], 8], [[[[0, 0], [4.4, 12], [8.8, 0]]], 8.8], [[[[0, 0], [0, 12]]], 0], [E, 7], [Q, 7]], esp = [4.6, 4.2, 4.6, 4.8, 6.4, 0], large = LET.reduce((t, l, i) => t + l[1] + esp[i], 0);
    let x0 = (LB - large) / 2, boitiers = "", eteintes = ""; const y0 = 16, calq = [];
    const amp = (X, Y, z, on) => (on ? '<circle cx="' + X.toFixed(2) + '" cy="' + Y.toFixed(2) + '" r="' + z * 2.5 + '" fill="url(#vkHa)"/><circle cx="' + X.toFixed(2) + '" cy="' + Y.toFixed(2) + '" r="' + z + '" fill="url(#vkAm)"/>' : '<circle cx="' + X.toFixed(2) + '" cy="' + Y.toFixed(2) + '" r="' + z + '" fill="#8A4A10" stroke="#3B1206" stroke-width=".22"/><circle cx="' + (X - z * .3).toFixed(2) + '" cy="' + (Y - z * .35).toFixed(2) + '" r="' + z * .28 + '" fill="#FFD9A0" fill-opacity=".6"/>');
    const calque = (cl, i, P, z) => { const lt = cl !== "cad", X = P.map(a => a[0]), Y = P.map(a => a[1]), g = lt ? [Math.min(...X) - 2, Math.min(...Y) - 2, Math.max(...X) + 2, Math.max(...Y) + 2] : [0, 0, LB, HB], cd = [g[0] / LB, g[1] / HB, (g[2] - g[0]) / LB, (g[3] - g[1]) / HB].map(z => (z * 100).toFixed(2) + "%"); calq.push('<svg class="vk-cq ' + cl + '" style="--i:' + i + ";left:" + cd[0] + ";top:" + cd[1] + ";width:" + cd[2] + ";height:" + cd[3] + '" viewBox="' + [g[0], g[1], g[2] - g[0], g[3] - g[1]].map(z => z.toFixed(2)).join(" ") + '">' + P.map(a => amp(a[0], a[1], z, true)).join("") + "</svg>"); eteintes += P.map(a => amp(a[0], a[1], z)).join(""); };
    for (let k = 0; k < 4; k++) calque("cad", k, pts.filter((_, i) => i % 4 === k), .95);
    LET.forEach(([tr, w], n) => {
      const d = tr.map(T => "M" + T.map(a => (x0 + a[0]).toFixed(2) + " " + (y0 + a[1]).toFixed(2)).join("L")).join(""), P = [];
      tr.forEach(T => { const lg = T.slice(1).map((b, i) => Math.hypot(b[0] - T[i][0], b[1] - T[i][1])), to = lg.reduce((a, b) => a + b, 0), m = Math.max(0, Math.round(to / 1.95)); for (let j = 0; j <= m; j++) { let u = m ? j * to / m : 0, i = 0; while (i < lg.length - 1 && u > lg[i]) u -= lg[i++]; const f = lg[i] ? u / lg[i] : 0; P.push([x0 + mel(T[i][0], T[i + 1][0], f), y0 + mel(T[i][1], T[i + 1][1], f)]); } });
      boitiers += '<path d="' + d + '" transform="translate(.7 1)" stroke="#12023A" stroke-width="4.4"/><path d="' + d + '" stroke="#FFE08A" stroke-width="4"/><path d="' + d + '" stroke="#B87A17" stroke-width="3.5"/><path d="' + d + '" stroke="#B5260F" stroke-width="3"/>';
      [0, 1].forEach(z => calque("let z" + z, n, P.filter((_, i) => i % 2 === z), .72)); x0 += w + esp[n];
    });
    const cadre = '<rect x=".6" y=".6" width="98.8" height="33.8" rx="7" fill="url(#vkCa)"/><rect x="1" y="1" width="98" height="33" rx="6.6" fill="none" stroke="#FFF1B8" stroke-width=".4"/><rect x="4.6" y="4.6" width="90.8" height="25.8" rx="3.6" fill="url(#vkFd)" stroke="#5A2A06" stroke-width=".5"/>';
    return '<h3 class="vk-h" id="vkT"><span class="sr">Quel jeu te fait le plus envie ?</span><span class="vk-en" data-seq="chenille" aria-hidden="true"><svg viewBox="0 0 ' + LB + " " + HB + '"><defs><radialGradient id="vkAm" cx=".42" cy=".38" r=".65"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#FFF2A6"/><stop offset="1" stop-color="#FFC629"/></radialGradient><radialGradient id="vkHa"><stop offset="0" stop-color="#FFD84A" stop-opacity=".8"/><stop offset="1" stop-color="#FFB400" stop-opacity="0"/></radialGradient><linearGradient id="vkCa" x2="0" y2="1"><stop offset="0" stop-color="#F6CF63"/><stop offset=".5" stop-color="#D08A20"/><stop offset="1" stop-color="#8C4A0C"/></linearGradient><linearGradient id="vkFd" x2="0" y2="1"><stop offset="0" stop-color="#3A0F5E"/><stop offset="1" stop-color="#16023F"/></linearGradient></defs>' + cadre
      + '<text x="50" y="11.6" text-anchor="middle" font-family="Lilita One" font-size="6.5" textLength="66" fill="#FFF6D8">Quel jeu te fait le plus</text><g fill="none" stroke-linecap="round" stroke-linejoin="round">' + boitiers + "</g>" + eteintes + "</svg>" + calq.join("") + "</span></h3>";
  }
  const lueur = g => (CONTOURS[g.img] ? CONTOURS[g.img][1] : TEINTE[g.c]);

  const CSS = `
@font-face{font-family:"Fredoka";font-weight:600;font-style:normal;font-display:swap;src:url(fonts/fredoka-latin-600-normal.woff2) format("woff2")}
@font-face{font-family:"Lilita One";font-weight:400;font-style:normal;font-display:swap;src:url(fonts/lilita-one-latin-400-normal.woff2) format("woff2")}
.vk{--nuit:#26076D;--or:#ECD567;--pap:#FFFBF2;--ti:"Lilita One","Bricolage Grotesque",system-ui,sans-serif;--tn:"Fredoka","Lilita One",system-ui,sans-serif;position:relative;isolation:isolate;overflow:hidden;margin:18px 0 0;border:3px solid var(--line);border-radius:26px;box-shadow:6px 6px 0 var(--shadow);color:var(--pap);background:radial-gradient(90% 46% at 50% 44%,#6A3BD6,rgba(74,34,176,0) 72%),linear-gradient(#1B0550,#3A1596 46%,#1F0660);font:600 1rem/1.4 var(--display);scroll-margin-top:10px}
.vk [hidden]{display:none!important}
.vk button,.vk input,.vk select{font:inherit;color:inherit}
.vk button{cursor:pointer;-webkit-tap-highlight-color:transparent}
.vk :focus-visible{outline:3px solid var(--or);outline-offset:3px}
.vk-h{position:relative;z-index:3;margin:0;padding:14px 10px 0;pointer-events:none}
.vk-en{position:relative;display:block;max-width:600px;margin:0 auto;aspect-ratio:100/35;border-radius:7%/20%;box-shadow:0 8px 14px rgba(10,0,40,.55)}
.vk-en svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
/* Séquences de l'enseigne, relayées toutes les six secondes (data-seq) ; sans mouvement, tout reste allumé */
.vk-cq{will-change:opacity}
.vk-en[data-seq=chenille] .cad,.vk-en[data-seq=lettres] .cad{animation:vk-ch 1.2s calc(var(--i)*-.3s) steps(1) infinite reverse}
.vk-en[data-seq=chenille] .let{animation:vk-re 1.2s calc(var(--i)*.1s) ease-in-out infinite alternate}
.vk-en[data-seq=lettres] .let{animation:vk-le 3s calc(var(--i)*.28s - .3s) steps(1) infinite both}
.vk-en[data-seq=alterne] .cad:nth-of-type(odd),.vk-en[data-seq=alterne] .z0{animation:vk-al .9s steps(1) infinite}
.vk-en[data-seq=alterne] .cad:nth-of-type(even),.vk-en[data-seq=alterne] .z1{animation:vk-al .9s -.45s steps(1) infinite}
.vk-en[data-seq=bis] .cad,.vk-en[data-seq=bis] .let{animation:vk-bi 3s steps(1) infinite}
.vk-en[data-seq=vague] .cad{animation:vk-ch 1.2s calc(var(--i)*-.3s) steps(1) infinite}
.vk-en[data-seq=vague] .let{animation:vk-va 1.8s calc(var(--i)*.16s) ease-in-out infinite both}
@keyframes vk-ch{0%{opacity:1}50%{opacity:.12}}
@keyframes vk-re{to{opacity:.72}}
@keyframes vk-le{0%{opacity:.08}10%{opacity:1}78%{opacity:.08}84%{opacity:1}90%{opacity:.08}}
@keyframes vk-al{0%{opacity:1}50%{opacity:.14}}
@keyframes vk-bi{0%{opacity:1}30%{opacity:.1}42%{opacity:1}54%{opacity:.1}66%{opacity:1}}
@keyframes vk-va{0%,100%{opacity:1}50%{opacity:.18}}
.vk-loin .vk-cq{animation-play-state:paused!important}
.vk-scene{position:relative;z-index:1;touch-action:pan-y;cursor:grab;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.vk-scene.prise{cursor:grabbing}
.vk-m,.vk-ax{position:absolute;left:50%;width:0;height:0;transform-style:preserve-3d;will-change:transform}.vk-ax{left:0;top:0}
/* Vortex d'ouverture : bras de spirale au sol, vus d'en haut */
.vk-tb{position:absolute;pointer-events:none;opacity:0;will-change:transform,opacity}.vk-tb svg{display:block;width:100%;height:100%}
.vk-file .vk-liq,.vk-file .vk-gl{will-change:auto!important;transform:none!important}.vk-file .vk-gl{display:none}
.vk-creux .vk-d,.vk-creux .vk-lu{visibility:hidden!important}
.vk-nom.att>*{opacity:0}.vk-nom>*{transition:opacity .3s}.vk-nom.att::before{content:"Ça centrifuge…";position:absolute;inset:0;display:grid;place-items:center;font:400 1.2rem/1 var(--ti);opacity:.85}.vk-nom.att~.vk-a{opacity:.4;transition:opacity .2s}
.vk-vide{position:absolute;inset:0;display:grid;place-items:center;margin:0;padding:20px;text-align:center}
/* Halo d'ambiance, à la couleur dominante du jeu de face */
.vk-halo{position:absolute;left:50%;pointer-events:none;border-radius:50%;opacity:.85;transition:color .7s;background:radial-gradient(closest-side,currentColor 12%,color-mix(in srgb,currentColor 35%,transparent) 48%,transparent)}
/* Rotor : plateau, rayons, anneau de lumière et comète de vitesse */
.vk-ro,.vk-co{position:absolute;border-radius:50%;pointer-events:none}
.vk-ro{border:4px solid #FFE79A;background:radial-gradient(circle,#ECD567 0 5%,#6A4BC4 5.4% 9%,#B9A6F0 9.3% 10%,rgba(20,3,70,.75) 10.4% 34%,transparent 60%),repeating-conic-gradient(rgba(255,251,242,.3) 0 1.6deg,rgba(255,251,242,.05) 1.6deg calc(360deg/var(--nb)));box-shadow:0 0 0 7px rgba(90,53,196,.55),0 0 0 9px rgba(255,251,242,.28),0 0 40px 6px rgba(164,136,255,.5)}
.vk-co{opacity:0;will-change:transform,opacity}.vk-co svg{display:block;width:100%;height:100%}
.vk-g{position:absolute;width:var(--s);height:var(--s);margin:calc(var(--s)/-2);border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0 12%,var(--k) 45%,rgba(255,255,255,.1));pointer-events:none}
/* Un flacon : fond de verre teinté, coque de verre avec son liquide, boîte de jeu en avant, sceau devant tout */
.vk-c{position:absolute;left:calc(var(--w)/-2);top:calc(var(--w)*-.68);width:var(--w);height:calc(var(--w)*1.36);transform-style:preserve-3d;transform-origin:50% 0;will-change:transform}
.vk-n{position:absolute;inset:0;transform-style:preserve-3d;transform-origin:50% 45%}
/* will-change sur chaque plan : dessiné une fois, puis seulement déplacé ; sans lui, il est redessiné à chaque changement d'échelle */
.vk-n,.vk-d,.vk-b,.vk-v,.vk-s,.vk-lu{will-change:transform}
.vk-d,.vk-b,.vk-v,.vk-s{position:absolute}
.vk-d{left:0;right:0;top:13.5%;bottom:0;transform:translateZ(calc(var(--w)*-.13));border-radius:17% 17% 14% 14%/15% 15% 12% 12%;background:linear-gradient(transparent 76%,color-mix(in srgb,var(--k) 85%,#fff) 76.5% 78.5%,color-mix(in srgb,var(--k) 78%,transparent) 79%),linear-gradient(160deg,color-mix(in srgb,var(--k) 34%,rgba(255,255,255,.2)),rgba(38,7,109,.55) 60%,rgba(38,7,109,.3));box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.42)}
.vk-v{inset:0;display:block}
.vk-cap{position:absolute;left:27%;right:27%;top:0;height:10.5%;border-radius:16% 16% 9% 9%/42% 42% 22% 22%;background:linear-gradient(90deg,rgba(18,2,58,.5),rgba(255,255,255,.75) 24%,rgba(255,255,255,.05) 52%,rgba(18,2,58,.45)),linear-gradient(var(--k) 0 52%,#D9DCE8 52% 58%,#9EA4BA 58%);box-shadow:0 2px 3px rgba(10,0,40,.4)}
.vk-col{position:absolute;left:33%;right:33%;top:9%;height:7%;background:linear-gradient(90deg,rgba(255,255,255,.55),rgba(255,255,255,.12) 40%,rgba(255,255,255,.4))}
.vk-corps{position:absolute;left:0;right:0;top:13.5%;bottom:0;overflow:hidden;border-radius:17% 17% 14% 14%/15% 15% 12% 12%;background:linear-gradient(115deg,rgba(255,255,255,.42),rgba(255,255,255,.07) 34%,rgba(255,255,255,.03) 62%,rgba(255,255,255,.26));box-shadow:inset 0 2px 1px rgba(255,255,255,.95),inset 0 0 0 1.6px rgba(255,255,255,.6),inset 5px 0 9px -3px rgba(255,255,255,.65),inset -5px 0 9px -3px rgba(255,255,255,.4),inset 0 -10px 18px -6px rgba(10,0,40,.35)}
.vk-liq,.vk-gl{will-change:auto}.ctr .vk-liq,.ctr .vk-gl,.f1 .vk-liq{will-change:transform}
.vk-liq{position:absolute;left:-25%;right:-25%;bottom:-14%;height:calc(14% + var(--niv,24%));background:linear-gradient(color-mix(in srgb,var(--k) 80%,#fff),var(--k) 45%,color-mix(in srgb,var(--k) 72%,#26076D));opacity:.88;transition:height .9s cubic-bezier(.3,1.3,.5,1)}
.vk-liq::before{content:"";position:absolute;left:0;right:0;top:-9px;height:18px;border-radius:50%;background:color-mix(in srgb,var(--k) 45%,#fff);box-shadow:inset 0 -3px 4px rgba(255,255,255,.6)}
.vk-gl{position:absolute;top:-20%;bottom:-20%;left:10%;width:46%;background:linear-gradient(102deg,transparent,rgba(255,255,255,.5) 44%,rgba(255,255,255,.14) 62%,transparent);transform:translateX(-300%)}
.vk-b{left:3%;right:3%;top:16.5%;height:67%;transform:translateZ(calc(var(--w)*.13));-webkit-backface-visibility:hidden;backface-visibility:hidden}
.vk-b img{position:absolute;max-width:none;pointer-events:none;-webkit-user-drag:none}
.vk-b img.nu,.vk-pb img.nu{inset:0;margin:auto;border-radius:8px}
.vk-b::before{content:"";position:absolute;left:8%;right:8%;bottom:-7%;height:12%;border-radius:50%;background:radial-gradient(closest-side,rgba(18,2,58,.62),transparent)}
.vk-et{position:absolute;left:50%;bottom:-19%;transform:translateX(-50%);padding:.2em .8em .26em;border-radius:99px;white-space:nowrap;font:400 calc(var(--w)*.088)/1.1 var(--ti);color:var(--nuit);background:linear-gradient(rgba(255,255,255,.75),rgba(255,255,255,.2)),var(--k);box-shadow:inset 0 1px 0 #fff,0 2px 4px rgba(10,0,40,.35)}
.vk-lu{position:absolute;left:-12%;right:-12%;top:92%;height:60%;transform:rotateX(90deg);background:radial-gradient(closest-side,var(--k),transparent);opacity:.5;pointer-events:none}
.vk-s{right:-13%;top:52%;width:48%;transform:translateZ(calc(var(--w)*.24));-webkit-backface-visibility:hidden;backface-visibility:hidden}
.vk-sc{display:block;width:100%;height:auto;overflow:visible;filter:drop-shadow(0 4px 4px rgba(10,0,40,.45))}
.vk-c.med:not(.mien) .vk-s{width:40%}
.vk-c.mien .vk-corps{box-shadow:inset 0 2px 1px #fff,inset 0 0 0 calc(var(--w)*.022) #FFD95A,inset 0 0 22px rgba(255,217,90,.75)}
.vk-c.mien .vk-cap{background:linear-gradient(90deg,rgba(90,50,0,.5),rgba(255,255,255,.85) 24%,rgba(255,255,255,.05) 52%,rgba(90,50,0,.45)),linear-gradient(#F2C230 0 52%,#FFE79A 52% 58%,#C2902A 58%)}
/* Mise au point : à l'arrêt seulement et sur les seules boîtes visibles au loin ; les voisines s'assombrissent par l'opacité */
.vk-net .vk-c.f2 .vk-b{filter:blur(1.8px)}
@media(hover:none){.vk-net .vk-c.ctr .vk-n{animation:vk-pr 7s ease-in-out infinite}}
@keyframes vk-pr{0%,100%{transform:none}25%{transform:rotateY(-9deg) rotateX(2deg)}70%{transform:rotateY(9deg) rotateX(-2deg)}}
.vk-pose .vk-s{animation:vk-fr .62s cubic-bezier(.3,0,.3,1) both}
@keyframes vk-fr{0%{opacity:0;transform:translateZ(calc(var(--w)*1.3)) rotate(-70deg) scale(1.9)}52%{opacity:1;transform:translateZ(calc(var(--w)*.2)) rotate(7deg) scale(.86)}72%{transform:translateZ(calc(var(--w)*.3)) rotate(-4deg) scale(1.08)}100%{transform:translateZ(calc(var(--w)*.24)) rotate(0deg) scale(1)}}
.vk-onde,.vk-ge{position:absolute;left:50%;pointer-events:none;z-index:4}
.vk-onde{width:40px;height:40px;margin:-20px;border-radius:50%;border:5px solid #FFE27A;animation:vk-on .8s .3s cubic-bezier(.1,.7,.3,1) both}
@keyframes vk-on{from{opacity:.95;transform:scale(.6)}to{opacity:0;transform:scale(9)}}
.vk-ge i{position:absolute;width:10px;height:14px;margin:-7px -5px;background:var(--k);clip-path:polygon(50% 0,85% 45%,100% 70%,80% 100%,20% 100%,0 70%,15% 45%);animation:vk-ge 1.15s .3s cubic-bezier(.1,.7,.3,1) both}
@keyframes vk-ge{from{opacity:0;transform:rotate(var(--a)) translateY(-30px) scale(.3)}15%{opacity:1}to{opacity:0;transform:rotate(var(--a)) translateY(var(--r)) scale(1)}}
.vk-vol{position:fixed;z-index:60;pointer-events:none}.vk-vol img{position:absolute;max-width:none}
/* Panneau de verre sous l'anneau */
.vk-i{position:relative;z-index:3;display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:9px 8px;align-items:center;max-width:520px;margin:0 auto;padding:9px 10px 13px;width:calc(100% - 24px);border-radius:22px;background:linear-gradient(140deg,rgba(255,255,255,.3),rgba(255,255,255,.08) 45%,rgba(185,166,240,.24)),rgba(92,42,214,.62);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.75),inset 0 0 0 1.2px rgba(255,255,255,.3),0 14px 26px -10px rgba(10,0,40,.6)}
.vk-f{width:44px;height:44px;padding:0;border:0;border-radius:50%;display:grid;place-items:center;background:linear-gradient(rgba(255,255,255,.4),rgba(255,255,255,.1));box-shadow:inset 0 1.5px 0 rgba(255,255,255,.8),inset 0 0 0 1.2px rgba(255,255,255,.35),0 4px 0 rgba(20,3,70,.55)}
.vk-f svg{width:21px;height:21px}.vk-f:active{transform:translateY(3px)}
/* Hauteurs réservées (nom sur deux lignes, phrase sur deux) : l'encadré ne bouge pas quand l'anneau tourne */
.vk-nom{grid-column:1/-1;grid-row:1;position:relative;display:grid;grid-template-rows:46px 2.4em 36px;justify-items:center;gap:2px;font-size:.94rem;text-align:center}.vk-i>.vk-f,.vk-i>.vk-zi{grid-row:1;z-index:1}.vk-i>.vk-f{grid-column:1;align-self:start;margin-top:1px}.vk-i>.vk-nom+.vk-f{grid-column:3}@media(min-width:640px){.vk-i{max-width:600px}.vk-nom{grid-template-rows:46px 1.4em 36px}}
.vk-nom h4{align-self:center;margin:0;padding:0 50px;font:600 min(1.8rem,7.1vw)/1 var(--tn);text-wrap:balance;text-shadow:0 1px 0 rgba(20,3,70,.6),0 3px 8px rgba(20,3,70,.45)}.vk-nom h4.lg{font-size:min(1.36rem,5.4vw)}.vk-nom h4.xl{font-size:min(1.08rem,4.5vw)}.vk-nom h4.xx{font-size:min(.94rem,4vw)}
.vk-nom .vk-ph{align-self:center;display:block;padding:0 2px;font-size:min(.94rem,3.9vw);font-weight:600;line-height:1.2;text-wrap:balance;color:#FFEFB0}@media(min-width:640px){.vk-nom h4.lg{font-size:1.6rem}.vk-nom h4.xl,.vk-nom h4.xx{font-size:1.24rem}}
.vk-nom p{padding:0 40px;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:3px 8px;margin:0;font-size:.84rem;line-height:1.2}
/* Catégorie du jeu : étiquette de flacon, à sa couleur et à sa forme galénique */
.vk-fa{display:inline-flex;align-items:center;gap:4px;padding:3px 10px 4px 4px;border-radius:14px;color:#26076D;font:400 .95rem/1 var(--ti);background:linear-gradient(rgba(255,255,255,.72),rgba(255,255,255,.1) 70%),var(--k);box-shadow:inset 0 0 0 1.2px rgba(255,255,255,.6),0 2px 0 rgba(20,3,70,.5)}.vk-fa svg{flex:none;width:22px;height:22px;border-radius:50%;background:#FFFBF2}

.vk-a{grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:stretch;justify-content:center;gap:8px}
.vk-go{flex:1 1 150px;min-height:46px;padding:6px 14px 8px;border:0;border-radius:15px;font:400 1.2rem/1.05 var(--ti)!important;letter-spacing:.01em;color:#3B1D00!important;background:linear-gradient(#FFF1A8,#F4CB45 55%,#E3A92B);box-shadow:inset 0 2px 0 #fff,inset 0 -3px 6px rgba(140,80,0,.35),0 4px 0 #93600F,0 9px 14px rgba(10,0,40,.4)}
.vk-go:active{transform:translateY(3px);box-shadow:inset 0 2px 0 #fff,0 1px 0 #93600F}
.vk-go[aria-expanded]{color:var(--pap)!important;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55)}
.vk-go[disabled]{opacity:.75;cursor:wait}
.vk-go.bat,.vk-qui.bat,.vk-fait.bat{animation:vk-ba .5s 2}@keyframes vk-ba{50%{transform:scale(1.05)}}
.vk-fait{flex:1 1 0;min-width:0;display:flex;align-items:center;gap:8px;margin:0;font:400 1.12rem/1.02 var(--ti);text-align:left}.vk-fait .vk-sc{flex:none;width:36px}
.vk-se{min-height:44px;padding:6px 16px;border:0;border-radius:14px;font-weight:800!important;font-size:.95rem!important;background:rgba(255,255,255,.14);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.55)}
.vk-a .vk-se{padding:4px 13px}.vk-li{display:inline-flex;align-items:center;gap:5px}.vk-li svg{width:13px;height:13px}
.vk-ef{flex-basis:100%;margin:0;text-align:center;font-size:.86rem;line-height:1.3;text-wrap:balance}.vk-ef:empty{display:none}
@media(max-width:639px){.vk-de{display:none}.vk-fait{font-size:1rem}.vk-fait .vk-sc{width:32px}.vk-a .vk-se{padding:4px 10px;font-size:.88rem!important}}
/* Choix ouvert en touchant la pochette : deux étiquettes posées devant le flacon */
.vk-ch{position:absolute;z-index:4;left:0;right:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding:0 12px 2px;background:linear-gradient(rgba(27,5,80,0) 30%,rgba(27,5,80,.66) 78%,rgba(27,5,80,0));animation:vk-fo .18s both}
.vk-ch>div{display:flex;justify-content:center;gap:10px;width:100%;max-width:440px}
.vk-op{position:relative;flex:1 1 0;max-width:210px;min-width:0;display:grid;justify-items:center;align-content:start;gap:3px;padding:30px 8px 11px;border:0;border-radius:18px;color:#26076D!important;background:linear-gradient(rgba(255,255,255,.8),rgba(255,255,255,.12) 60%),var(--k);box-shadow:inset 0 2px 0 #fff,inset 0 0 0 1.5px rgba(255,255,255,.55),0 5px 0 rgba(20,3,70,.7),0 14px 22px rgba(10,0,40,.5);animation:vk-op .34s cubic-bezier(.3,1.5,.5,1) both}.vk-op+.vk-op{animation-delay:.06s}
.vk-op:active{transform:translateY(4px)}.vk-op .vk-sc{position:absolute;top:-28px;width:50px}.vk-op b{font:400 1.2rem/1 var(--ti);text-wrap:balance}.vk-op small{font-size:.8rem;line-height:1.18;font-weight:700;text-wrap:balance}
.vk-op.ca{background:linear-gradient(#FFFBF2 46%,color-mix(in srgb,var(--k) 45%,#FFFBF2) 46.5%,var(--k))}
.vk-op.re{flex:0 1 110px;align-content:center;padding:12px 8px;color:var(--pap)!important;background:rgba(58,21,150,.92)}
@keyframes vk-op{from{opacity:0;transform:translateY(34px) scale(.7)}}
/* Bouton du son : dans l'encadré, sur la ligne de la catégorie, hors de l'anneau (demande du pharmacien, 23 décembre) */
.vk-zi{grid-column:1;align-self:end;justify-self:center;position:relative;display:grid;place-items:center;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:linear-gradient(rgba(255,255,255,.34),rgba(255,255,255,.08)),rgba(58,21,150,.75);box-shadow:inset 0 1.5px 0 rgba(255,255,255,.7),inset 0 0 0 1.2px rgba(255,255,255,.35),0 3px 0 rgba(20,3,70,.6)}.vk-zi::after{content:"";position:absolute;inset:-4px}.vk-zi svg{width:19px;height:19px}
.vk-qui{display:grid;gap:4px;flex:1 1 100%;max-width:430px;font-size:.9rem;text-align:left}.vk-qui select,.vk-ou input{width:100%;min-height:48px;padding:6px 12px;border:0;border-radius:14px;color:var(--nuit)!important;background:var(--pap);font-size:1rem!important}
/* Portoir : un flacon par famille, à la fois filtre de l'anneau et bulletin */
.vk-pt{position:relative;z-index:2;max-width:760px;margin:20px auto 0;padding:0 8px}
.vk-pt h5{margin:0 0 8px;text-align:center;font:400 1.2rem/1.1 var(--ti)}
.vk-pr{position:relative;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
.vk-pr::before{content:"";position:absolute;left:0;right:0;top:calc(var(--pw)*.86);height:calc(var(--pw)*.5);border-radius:16px;background:linear-gradient(rgba(255,255,255,.4),rgba(255,255,255,.12) 30%,rgba(164,136,255,.3));box-shadow:inset 0 1.5px 0 rgba(255,255,255,.85),inset 0 0 0 1.2px rgba(255,255,255,.3),0 10px 16px -6px rgba(10,0,40,.55)}
.vk{--pw:62px}@media(min-width:640px){.vk{--pw:92px}}
.vk-p{position:relative;display:grid;justify-items:center;align-content:start;gap:5px;padding:4px 2px 8px;border:0;border-radius:18px;background:none}
.vk-pf{--w:var(--pw);position:relative;display:block;width:var(--w);height:calc(var(--w)*1.36);transition:transform .4s cubic-bezier(.3,1.7,.5,1)}
.vk-p[aria-pressed=true] .vk-pf{transform:translateY(-9px) scale(1.07)}
.vk-p[aria-pressed=true]::after{content:"";position:absolute;z-index:-1;left:4%;right:4%;top:0;height:calc(var(--pw)*1.5);border-radius:50%;background:radial-gradient(closest-side,var(--k),transparent)}
.vk-p .vk-corps{background:linear-gradient(115deg,rgba(255,255,255,.55),rgba(255,255,255,.12) 40%,rgba(255,255,255,.3)),rgba(58,21,150,.7)}
.vk-pb{position:absolute;left:0;top:18%;width:100%;height:62%;display:block}.vk-pb img{position:absolute;max-width:none}
.vk-pi{position:absolute;left:22%;top:31%;width:56%;opacity:.9}
.vk-p .vk-sc{position:absolute;right:-18%;bottom:-6%;width:56%}
.vk-p.hy .vk-sc{width:64%}
.vk-p.po .vk-sc{animation:vk-fp .5s cubic-bezier(.3,1.5,.5,1) both}@keyframes vk-fp{from{opacity:0;transform:scale(2.6) rotate(-50deg)}}
.vk-p b{font:400 .98rem/1.05 var(--ti);color:color-mix(in srgb,var(--k) 55%,#fff)}
.vk-p small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;font-size:.8rem;line-height:1.15}
.vk-ou{position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;max-width:620px;margin:16px auto 0;padding:0 14px}
.vk-ou .vk-se{min-height:48px}
.vk-pl{position:relative;z-index:2;display:block;margin:10px auto 14px;min-height:44px;padding:6px 14px;border:0;background:none;text-decoration:underline;text-underline-offset:4px;font-weight:800!important;font-size:.92rem!important}
/* Greffe dans la page Palmarès */
.vk-plie #vtForm{display:none}
.vk-seul{grid-template-columns:minmax(0,1fr)!important}.vk-seul>div:first-child:not(.vt-panel){display:none}
.vk-ap{display:flex;align-items:center;gap:12px;width:100%;margin:16px 0 0;padding:10px 14px 10px 10px;border:3px solid var(--line);border-radius:18px;color:#3B1D00;background:linear-gradient(#FFF1A8,#F4CB45 60%,#E3A92B);box-shadow:5px 5px 0 var(--shadow),inset 0 2px 0 #fff;text-align:left;cursor:pointer;font:600 .95rem/1.25 var(--display)}
.vk-ap b{display:block;font:400 1.3rem/1.05 "Lilita One",var(--display)}.vk-ap .vk-sc{flex:none;width:52px}
/* Fenêtre depuis l'accueil : affiche sous la citation du jour, puis le bloc en grand par-dessus la page */
.vk-une{--pw:46px;position:relative;display:flex;align-items:center;gap:12px;width:100%;max-width:58ch;margin:18px 0 0;padding:12px 14px;border:4px solid #E3A92B;border-radius:18px;color:#FFFBF2;background:radial-gradient(80% 120% at 20% 50%,#6A3BD6,transparent 70%),#26076D;box-shadow:inset 0 0 0 2px #7A4306,0 0 0 2px #7A4306,6px 6px 0 2px var(--shadow);text-align:left;cursor:pointer;font:600 .92rem/1.25 var(--display)}
.vk-une[hidden]{display:none}.rp+.vk-une{margin-top:34px}
.vk-une b{display:block;font:400 1.36rem/1 "Lilita One",var(--display);color:#FFE27A;text-wrap:balance}.vk-une>span:nth-child(2){flex:1;min-width:0}
.vk-une em{flex:none;padding:10px 15px 11px;border-radius:13px;font:400 1.12rem/1 "Lilita One",var(--display);color:#3B1D00;background:linear-gradient(#FFF1A8,#F4CB45 55%,#E3A92B);box-shadow:inset 0 2px 0 #fff,0 4px 0 #93600F}
.vk-une .vk-ev{position:relative;flex:none;width:92px;height:66px}.vk-une .vk-pf{position:absolute;left:23px;top:1px}.vk-une .vk-pf:first-child{transform:translateX(-24px) rotate(-14deg) scale(.86)}.vk-une .vk-pf:nth-child(2){transform:translateX(24px) rotate(14deg) scale(.86)}
.vk-une .vk-sc{flex:none;width:54px}
.vk-fen{position:fixed;inset:0;z-index:1090;overflow-y:auto;overscroll-behavior:contain;padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));background:rgba(18,2,58,.88);animation:vk-fo .25s both}@keyframes vk-fo{from{opacity:0}}
.vk-fen .vk{max-width:860px;margin:0 auto;box-shadow:0 0 0 2px #B9A6F0,0 24px 60px rgba(0,0,0,.5)}.vk-fen .vk-pl{display:none}.vk-fen .vk-ou{padding-bottom:18px}
.vk-x{position:sticky;top:0;z-index:5;display:block;width:48px;height:48px;margin:0 0 -48px auto;padding:0;border:2px solid #26076D;border-radius:50%;background:#FFFBF2;color:#26076D;cursor:pointer;box-shadow:0 3px 0 #26076D}.vk-x svg{width:20px;height:20px;margin:auto;display:block}
.vk-fen .vk-h{padding-top:52px}
html.vk-bloque{overflow:hidden}
/* Mouvement réduit : trois flacons de face, aucun mouvement */
.vk-calme *,.vk-calme *::before{animation:none!important;transition:none!important}
.vk-calme .vk-ro,.vk-calme .vk-co,.vk-calme .vk-tb,.vk-calme .vk-g,.vk-calme .vk-lu{display:none}
@media(prefers-reduced-motion:reduce){.vk-fen,.vk-go.bat,.vk-p.po .vk-sc{animation:none}}`;

  /* ---------- Greffe : attend la section de vote.js, se monte quand la page Palmarès s'ouvre ---------- */
  let sec = null, el = null, D = { mode: "attente", votes: [], bul: { c: {} } }, nom = "", occupe = false, tour = 0;
  const lire1 = (k, c) => { try { return (JSON.parse(localStorage.getItem(k) || "{}") || {})[c] || ""; } catch (e) { return ""; } };
  const code = () => { try { const c = window.PharmacoGroupe && window.PharmacoGroupe.code(); if (c) return c; } catch (e) {} try { const c = window.PharmacoAcces && window.PharmacoAcces.code(); if (c) return c; } catch (e) {} return lire1("pharmacotechnie-enigme-2026", "code") || lire1("pharmacotechnie-vote-2026", "code"); }; // même ordre que codeVote de vote.js
  const joueur = () => { try { const i = window.PharmacoAcces && window.PharmacoAcces.identite(); return (i && i.pseudo) || ""; } catch (e) { return ""; } };
  const appel = async b => { try { const r = await fetch(API, { method: "POST", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); let j = {}; try { j = await r.json(); } catch (e) {} return { s: r.status, j }; } catch (e) { return { s: 0, j: {} }; } };
  // Bulletin remis d'aplomb d'après le catalogue, comme normer de vote.js (ancien format compris).
  const normer = v => { const c = {}; KS.forEach(k => { const g = v && v.c && v.c[k]; if (g && BY.has(g) && BY.get(g).c === k) c[k] = g; }); let g = v && BY.has(v.g) ? v.g : ""; if (g) { const k = BY.get(g).c; if (!c[k]) c[k] = g; if (c[k] !== g) g = ""; } return { g, c }; };
  // Lecture : le bulletin du votant et ceux de l'équipe. Aucun code : la centrifugeuse tourne, le vote renvoie au code d'équipe.
  async function chercher() {
    const c = code(), j = joueur();
    if (!c) { const r = await appel({ public: true }); return r.s === 200 ? { mode: r.j.clos ? "clos" : "code" } : { mode: "muet" }; }
    let r = await appel(j ? { code: c, joueur: j } : { code: c }), qui = j ? { joueur: j } : null;
    if (r.s === 400 && j) { r = await appel({ code: c }); qui = null; }
    if (r.s === 401) return { mode: "code" };
    if (r.s !== 200) return { mode: "muet" };
    if (r.j.clos) return { mode: "clos" };
    const L = r.j.votes || [], noms = r.j.liste || [];
    if (!qui) { if (!nom) nom = noms.find(n => norm(n) === norm(lire1("pharmacotechnie-vote-2026", "prenom"))) || ""; if (nom) qui = { prenom: nom }; }
    const v = !qui ? null : qui.joueur ? r.j.mien : L.find(x => norm(x.p) === norm(nom));
    return { mode: qui ? "ok" : "nom", c, qui, noms, votes: L.map(normer), deja: Boolean(v), bul: normer(v) };
  }
  async function relire() {
    const n = ++tour, r = await chercher(); if (n !== tour || !el) return;
    if (r.mode === "clos") return demonter();
    if (r.mode === "muet" && D.mode === "ok") return;
    D = Object.assign({ votes: [], bul: { c: {} }, noms: [] }, r); rendre(); bulletinVote();
  }
  // Le bulletin de vote.js, replié, suit le vote : un joueur reconnu à son pseudo le trouve déjà rempli.
  function bulletinVote() {
    if (D.mode !== "ok" || !el.classList.contains("plie")) return;
    const s = q("#vtNom"); if (nom && s && [...s.options].some(o => o.value === nom)) s.value = nom;
    KS.forEach(k => { const e = q("#vtC" + k); if (e) e.value = D.bul.c[k] || ""; });
    sec.dispatchEvent(new Event("vt-accorder"));
    document.querySelectorAll("#vtForm input[data-h]").forEach(e => { e.checked = Boolean(D.bul.g) && D.bul.c[e.dataset.h] === D.bul.g; });
  }
  function plier(oui) {
    el.classList.toggle("plie", oui); sec.classList.toggle("vk-plie", oui);
    const g = q("#vtGate"), f = q("#vtForm"), b = q(".vt-body", sec); if (b) b.classList.toggle("vk-seul", oui && g && g.hidden && f && !f.hidden);
    const p = q(".vk-pl", el); p.setAttribute("aria-expanded", String(!oui)); p.textContent = oui ? "Remplir le bulletin détaillé" : "Replier le bulletin détaillé"; p.hidden = !(f && !f.hidden);
  }
  function monter() {
    const corps = q(".vt-body", sec); if (el || !corps) return;
    if (!q("#vkCss")) { const s = document.createElement("style"); s.id = "vkCss"; s.textContent = CSS; document.head.appendChild(s); }
    el = document.createElement("section"); el.className = "vk plie"; el.id = "vkBloc"; el.setAttribute("aria-labelledby", "vkT");
    el.innerHTML = DEFS + enseigne()
      + '<div class="vk-scene" role="group" aria-roledescription="carrousel" aria-label="Jeux du catalogue : flèches gauche et droite pour tourner" tabindex="0"><i class="vk-halo"></i><div class="vk-m"></div><p class="vk-vide" hidden>Aucun jeu de ce nom ici.</p></div>'
       + '<div class="vk-i"><button class="vk-f" type="button" data-p="-1" aria-label="Jeu précédent">' + fl("M15 5l-7 7 7 7") + '</button><div class="vk-nom" aria-live="polite"></div><button class="vk-f" type="button" data-p="1" aria-label="Jeu suivant">' + fl("M9 5l7 7-7 7") + "</button>" + (MUSIQUE ? '<button class="vk-zi" type="button" data-a="musique"></button>' : "") + '<div class="vk-a"></div></div>'
      + '<div class="vk-pt"><h5 aria-live="polite"></h5><div class="vk-pr"></div></div>'
      + '<div class="vk-ou"><label class="sr" for="vkQ">Chercher un jeu</label><input id="vkQ" type="search" placeholder="Chercher un jeu" autocomplete="off"><button class="vk-se" type="button" data-a="hasard">Au hasard</button></div>'
      + '<button class="vk-pl" type="button" aria-controls="vtForm"></button>';
    if (fen) fen.appendChild(el); else corps.insertAdjacentElement("beforebegin", el);
    const ap = document.createElement("button"); ap.type = "button"; ap.className = "vk-ap"; ap.hidden = true; ap.innerHTML = sceau(true) + "<span><b>Il manque ton vote !</b>Quel jeu te fait le plus envie ? Un geste suffit.</span>";
    ap.addEventListener("click", () => montrer()); (q("#vtPal", sec) || corps).insertAdjacentElement("beforebegin", ap); el.ap = ap;
    const pal = q("#vtPal", sec); if (pal && "ResizeObserver" in window) { let hp = pal.offsetHeight; el.or = new ResizeObserver(() => { const n = pal.offsetHeight, d = n - hp, t = el.getBoundingClientRect().top; hp = n; if (d && el.vu && Math.abs(t - el.vu.t - d) < 3 && t - d < innerHeight * .7) scrollBy({ top: d, behavior: "instant" }); }); el.or.observe(pal); }
    aOuvrir = !calme(); brancher(); haut(); mesurer(); filtrer(); rendre(); plier(true);
    // vote.js affiche ou masque son bulletin selon le code et la clôture : le repli suit. Un vote déposé par le bulletin relit l'anneau.
    el.ob = new MutationObserver(() => plier(el.classList.contains("plie"))); ["#vtForm", "#vtGate"].forEach(s => { const e = q(s); if (e) el.ob.observe(e, { attributes: true, attributeFilter: ["hidden"] }); });
    const m = q("#vtMsg"); if (m) { el.om = new MutationObserver(() => { if (m.classList.contains("ok")) relire(); }); el.om.observe(m, { childList: true, attributes: true, attributeFilter: ["class"] }); }
  }
  function demonter() {
    if (!el) return; cancelAnimationFrame(img); img = 0; clearInterval(el.seq); clearTimeout(suite); clearTimeout(guet); [el.ob, el.om, el.oi, el.or].forEach(o => o && o.disconnect()); el.ap.remove(); el.remove(); el = null;
    sec.classList.remove("vk-plie"); const b = q(".vt-body", sec); if (b) b.classList.remove("vk-seul"); jouer();
  }
  // Ce qui change au-dessus du bloc (rappel retiré, palmarès relu) ne doit pas le faire bouger sous les yeux du votant.
  function stable(f) { if (fen) return f(); const t = el.getBoundingClientRect().top; f(); if (!el || t > innerHeight) return; const d = el.getBoundingClientRect().top - t; if (Math.abs(d) > 1 && scrollY > 0) scrollBy({ top: d, behavior: "instant" }); }
  const montrer = () => el.scrollIntoView({ behavior: calme() ? "auto" : "smooth", block: "start" });
  let fen = null, une = null; const absent = () => !fen && sec.hidden; // le bloc vit dans la page Palmarès, ou dans la fenêtre
  function ouvrir() { if (!sec || absent()) return; monter(); if (el) { mesurer(); preparer(); relire(); jouer(); } }

  /* ---------- Moteur : x, position en jeux ; but, jeu visé (aimant) ; ressorts pour l'arrivée de face et le liquide ----------
     Fluidité (demande du pharmacien, 22 décembre) : les flacons sont posés une fois à leur angle sur un axe, et seul l'axe tourne ;
     un flacon n'est retouché que s'il change vraiment (celui qui arrive de face, celui qu'on recycle au dos). Les longs trajets
     passent par le vortex, contenus changés une fois au départ. */
  const SPIRALE = '<svg viewBox="-100 -100 200 200" aria-hidden="true">' + Array.from({ length: 6 }, (_, b) => { const pt = (t, k) => { const r = 9 + 88 * t, a = b * Math.PI / 3 + 3.5 * Math.pow(t, .7) + k * (1 - t * .5); return (r * Math.cos(a)).toFixed(1) + " " + (r * Math.sin(a)).toFixed(1); }, T = Array.from({ length: 17 }, (_, i) => i / 16); return '<path d="M' + T.map(t => pt(t, 0)).join("L") + "L" + T.reverse().map(t => pt(t, .3 * Math.sin(Math.PI * t) + .03)).join("L") + 'Z" fill="' + ["#FFE27A", "#A488FF", "#F2A9DF"][b % 3] + '" fill-opacity=".9"/>'; }).join("") + "</svg>";
  // Traînées de vitesse : arcs qui s'effilent (dessin fixe qu'on fait tourner ; un masque serait recalculé à chaque image)
  const COMETE = '<svg viewBox="-100 -100 200 200" aria-hidden="true" fill="none">' + [["#FFE27A", 0], ["#F2A9DF", Math.PI]].map(([k, a0]) => Array.from({ length: 12 }, (_, i) => { const a = a0 + i * .19, b = a + .192, pt = z => (92 * Math.cos(z)).toFixed(1) + " " + (92 * Math.sin(z)).toFixed(1); return '<path d="M' + pt(a) + "A92 92 0 0 1 " + pt(b) + '" stroke="' + k + '" stroke-width="' + (8 - i * .55).toFixed(1) + '" stroke-opacity="' + (.95 * Math.pow(1 - i / 12, 1.3)).toFixed(2) + '"/>'; }).join("")).join("") + "</svg>";
  const PETIT = .76, PENTE = 13, NB = 14, sin = d => Math.sin(d * Math.PI / 180);
  let L = ORDRE, cat = "", rech = "", W = 150, R = 0, A = 0, H = 0, cartes = [], x = 0, v = 0, but = 0, dock = 1, vd = 0, liq = 0, vl = 0, elan = 0, hx = 0, hy = 0, px = 0, py = 0, img = 0, avant = 0, courant = null, ecrit = 0, prise = null, arret = 0, cran = 0, visible = true, suite = 0, tb = null, aOuvrir = false;
  const boucle = () => L.length >= NB, jeuA = i => (boucle() ? L[mod(i, L.length)] : L[i]);
  const limite = n => (boucle() ? n : borne(n, 0, Math.max(0, L.length - 1)));
  function mesurer() {
    const s = q(".vk-scene", el), m = q(".vk-m", el), l = s.clientWidth; if (!l) return;
    const c = calme(); if (Math.abs(l - (el.larg || 0)) < 2 && el.calme === c) return; el.larg = l; el.calme = c; el.classList.toggle("vk-calme", c);
    W = Math.round(borne(l * .43, 138, 226)); H = W * 1.36; R = W * PETIT * 1.12 / 2 / Math.tan(Math.PI / NB); A = W * .4;
    const P = 1100, haut = c ? H / 2 + 14 : (H / 2 + (2 * R + A) * sin(PENTE) - W * .06) * P / (P + 2 * R + A) + (l > 640 ? 26 : 20);
    el.my = haut; s.style.height = Math.round(haut + H / 2 + W * (c ? .1 : l > 640 ? .2 : .17)) + "px"; s.style.perspective = P + "px"; s.style.perspectiveOrigin = "50% " + Math.round(haut) + "px"; m.style.top = haut + "px"; m.style.setProperty("--w", W + "px"); m.style.setProperty("--nb", NB);
    const ha = q(".vk-halo", el), t = W * 2.9; ha.style.cssText = "width:" + t + "px;height:" + t + "px;margin-left:" + -t / 2 + "px;top:" + (haut - t / 2) + "px;color:" + (ha.style.color || "#8E6BFF");
    const D2 = 2 * R + W * .1, D3 = 2 * R + W * .5, rond = (cl, d) => '<i class="' + cl + '" style="width:' + d + "px;height:" + d + "px;left:" + -d / 2 + "px;top:" + -d / 2 + 'px"></i>';
    m.innerHTML = rond("vk-co", 240).replace("></i>", ">" + COMETE + "</i>") + '<i class="vk-tb" style="width:200px;height:200px;left:-100px;top:-100px">' + SPIRALE + "</i>" + '<div class="vk-ax">' + rond("vk-ro", D2)
      + Array.from({ length: 12 }, (_, i) => '<i class="vk-g" style="--s:' + (5 + (i * 7) % 9) + "px;--k:" + TEINTE[KS[i % 4]] + ";transform:rotateY(" + i * 137 + "deg) translateZ(" + (R * (.35 + (i * 5 % 7) / 9)).toFixed(0) + "px) translateY(" + ((i * 11 % 13) / 13 * H - H * .62).toFixed(0) + 'px)"></i>').join("")
      + ('<div class="vk-c" aria-hidden="true"><i class="vk-lu"></i><div class="vk-n"><i class="vk-d"></i><span class="vk-v">' + fiole + '</span><div class="vk-b"></div><div class="vk-s"></div></div></div>').repeat(NB) + "</div>";
    cartes = [...m.querySelectorAll(".vk-c")].map(e => ({ e, n: q(".vk-n", e), b: q(".vk-b", e), v: q(".vk-v", e), s: q(".vk-s", e), l: q(".vk-liq", e), r: q(".vk-gl", e), u: q(".vk-lu", e), i: null, g: null, o: -1, et: "", tr: "", vi: "", rg: "" }));
    el.m = m; el.kc = D3 / 240; el.kt = D3 * 1.15 / 200; // calques dessinés petits puis agrandis : peu de mémoire sur un écran à triple densité
     el.ax = q(".vk-ax", m); el.co = q(".vk-co", m); el.tb = q(".vk-tb", m); q(".vk-ro", m).style.transform = "translateY(" + (H * .37).toFixed(1) + "px) rotateX(90deg)"; courant = undefined; dessiner(); if (!tb) poser();
  }
  const part = g => { const T = D.votes.filter(b => b.c[g.c]), n = T.filter(b => b.c[g.c] === g.n).length; return { n, t: T.length, p: T.length ? n / T.length : 0 }; };
  const montre = () => D.mode === "ok" && Boolean(D.bul.g); // les scores ne se lisent sur les flacons qu'une fois le choix fait, pour ne pas l'influencer
  function habiller(c, force) {
    const g = c.g; if (!g) return;
    const or = D.bul.g === g.n, med = D.bul.c[g.c] === g.n, s = montre() ? part(g) : null, et = [g.n, or, med, s && s.n + "/" + s.t].join("|");
    if (et === c.et && !force) return; c.et = et;
    c.e.classList.toggle("mien", or); c.e.classList.toggle("med", med); c.s.innerHTML = or || med ? sceau(or, g.c) : "";
    c.e.style.setProperty("--niv", s ? (12 + s.p * 76).toFixed(0) + "%" : "24%"); const lib = q(".vk-et", c.b); if (lib) lib.textContent = s && s.n ? Math.round(s.p * 100) + " %" : CATS[g.c].n;
  }
  const noeuds = new Map(); // boîte détourée de chaque jeu, construite une fois et réutilisée
  const poseBoite = (c, g) => { let n = noeuds.get(g.n); if (!n || n.w !== W) { const e = document.createElement("div"); e.innerHTML = boite(g, W * .94, H * .67) + '<b class="vk-et"></b>'; n = { w: W, f: [...e.childNodes] }; noeuds.set(g.n, n); } if (n.c && n.c !== c && n.c.g === g) n.c.g = null; n.c = c; c.b.replaceChildren(...n.f); }; // une boîte n'est que dans un flacon : l'ancien se recharge s'il ressert
  function dessiner() {
    const c0 = Math.round(x), fixe = el.calme, pas = 360 / NB, e = tb ? tb.e : 0, R2 = R * (1 + .12 * elan), penche = elan * 24, pente = PENTE + elan * 7 + e * 44;
    for (let k = 0; k < NB; k++) {
      const i = c0 - NB / 2 + k, c = cartes[mod(i, NB)], g = jeuA(i), st = c.e.style;
      if (!g) { if (c.i !== null || c.vi !== "hidden") { st.visibility = c.vi = "hidden"; c.i = null; } continue; }
      if (c.i !== i) { c.i = i; if (c.g !== g) { c.g = g; c.et = ""; st.setProperty("--k", TEINTE[g.c]); poseBoite(c, g); habiller(c); } }
      const d = i - x, a = Math.abs(d), p = Math.max(0, 1 - a), f = p * dock;
      if (fixe) { st.visibility = c.vi = a < 1.5 ? "visible" : "hidden"; st.transform = "translate3d(" + d * W * .84 + "px,0,0) scale(" + (a < .5 ? 1 : .74) + ")"; c.v.style.opacity = c.b.style.opacity = a < .5 ? 1 : .55; st.zIndex = a < .5 ? 2 : 1; continue; }
      if (c.vi !== "visible") st.visibility = c.vi = "visible";
      // Vortex : les flacons montent en spirale depuis le fond de l'entonnoir, puis rejoignent l'anneau.
      const q1 = k / NB, rv = e ? mel(1, .14 + .7 * q1, e) : 1, hv = e ? e * (.62 - q1) * H * 1.7 : 0;
      const tr = "rotateY(" + (mod(i, NB) * pas).toFixed(2) + "deg) translateZ(" + (R2 * rv + f * A).toFixed(1) + "px)" + (hv ? " translateY(" + hv.toFixed(1) + "px)" : "") + " scale(" + (mel(PETIT, 1, f) * (e ? mel(1, .34 + .5 * q1, e) : 1)).toFixed(3) + ") rotateX(" + (pente * f + penche * (1 - f)).toFixed(1) + "deg)";
      if (tr !== c.tr) { c.tr = tr; st.transform = tr; }
      const o = tb ? 1 : a < .5 ? 1 : a < 1.5 ? .86 : a < 2.5 ? .7 : a < 4 ? .56 : .42; if (o !== c.o) { c.o = o; c.v.style.opacity = c.b.style.opacity = o; }
      const loin = !tb && a > 4.6 ? "hidden" : ""; if (loin !== c.lo) { c.lo = loin; c.b.style.visibility = c.u.style.visibility = loin; } // au dos : boîte masquée, rien à composer
      // Liquide et reflet : le flacon de face et ses voisines, et seulement à vitesse lisible.
      if (a < 1.6 && !tb && Math.abs(v) < 9) { c.l.style.transform = "rotate(" + liq.toFixed(1) + "deg)"; if (a < 1.1) c.r.style.transform = "translateX(" + borne((-d * 1.5 + hx * 1.1) * 100, -320, 320).toFixed(0) + "%)"; c.bg = true; }
      else if (c.bg) { c.bg = false; c.l.style.transform = ""; c.r.style.transform = "translateX(-300%)"; }
      if (a < .5 && (hx || hy || c.h)) { c.h = Boolean(hx || hy); c.n.style.transform = c.h ? "rotateY(" + (hx * 17).toFixed(2) + "deg) rotateX(" + (-hy * 12).toFixed(2) + "deg)" : ""; } else if (c.h) { c.h = false; c.n.style.transform = ""; }
    }
    if (!fixe) {
      const ang = tb ? tb.a : 0, vif = tb ? Math.min(1, e * 1.6) : Math.min(1, elan * 1.3);
      el.ax.style.transform = "rotateY(" + (ang - x * pas).toFixed(3) + "deg)";
      el.m.style.transform = "translateY(" + (-(R + A) * sin(PENTE) * (1 - e * .75) + W * .06).toFixed(1) + "px) translateZ(" + (-(R + A) * Math.cos(PENTE * Math.PI / 180) - elan * 70).toFixed(1) + "px) rotateX(" + -pente.toFixed(2) + "deg) rotateY(" + (px * 3).toFixed(2) + "deg)";
      if (el.cr !== e > .12) { el.cr = e > .12; el.m.classList.toggle("vk-creux", el.cr); }
      if (vif || el.vif) { el.vif = vif; el.co.style.opacity = vif.toFixed(2); el.co.style.transform = "translateY(" + (H * .3).toFixed(1) + "px) rotateX(90deg) rotateZ(" + ((ang - x * pas) * -1.35).toFixed(1) + "deg)" + " scale(" + ((tb ? tb.a0 > 0 : v > 0) ? -el.kc : el.kc).toFixed(3) + "," + el.kc.toFixed(3) + ")"; }
      if (tb || el.tbv) { if (el.tbv !== Boolean(tb)) el.m.classList.toggle("vk-file", Boolean(tb)); el.tbv = Boolean(tb); el.tb.style.opacity = Math.min(1, e * 1.9).toFixed(2); el.tb.style.transform = "translateY(" + (H * (.36 + e * .5)).toFixed(1) + "px) rotateX(90deg) rotateZ(" + (-ang * .8).toFixed(1) + "deg) scale(" + (tb && tb.a0 > 0 ? -1 : 1) * (el.kt * (.6 + .5 * (1 - e))).toFixed(3) + "," + (el.kt * (.6 + .5 * (1 - e))).toFixed(3) + ")"; }
    } else { el.m.style.transform = el.ax.style.transform = ""; }
    // Fiche et halo : à vitesse lisible seulement ; pendant un tirage au hasard, le nom reste caché jusqu'à la fin du vortex.
    const g = L.length ? jeuA(borne(c0, boucle() ? c0 : 0, boucle() ? c0 : L.length - 1)) : null, t = performance.now();
    if (g !== courant && !(tb && tb.secret) && (Math.abs(v) < 5 || t - ecrit > 220)) { ecrit = t; courant = g; if (g && Math.abs(v) < 5) q(".vk-halo", el).style.color = lueur(g); fiche(); }
  }
  // À l'arrêt : mise au point sur le flacon de face, flou et ombre sur les autres.
  function poser() {
    el.m.classList.add("vk-net"); const g0 = courant; if (g0) q(".vk-halo", el).style.color = lueur(g0);
    cartes.forEach(c => { const a = c.i === null ? 9 : Math.abs(c.i - Math.round(x)); const rg = a === 0 ? "ctr" : a === 1 ? "f1" : a < 5 ? "f2" : ""; if (rg !== c.rg) { if (c.rg) c.e.classList.remove(c.rg); if (rg) c.e.classList.add(rg); c.rg = rg; } });
    clearTimeout(el.dec); el.dec = setTimeout(prevoir, 250);
    arret = performance.now();
  }
  // Images des prochains jeux décodées pendant le repos, pour qu'aucune ne le soit en pleine rotation.
  const vues = new Set();
  function prevoir() { if (!el || !L.length) return; for (let k = 5; k < 16; k++) [k, -k].forEach(z => { const g = jeuA(Math.round(x) + z); if (g && !vues.has(g.img)) { vues.add(g.img); const i = new Image(); i.src = "img/" + g.img; if (i.decode) i.decode().catch(() => {}); } }); }
  // Vortex : l'anneau tourne d'un bloc à toute vitesse, vu d'en haut, monte en spirale, puis ralentit et s'aimante sur le jeu visé.
  // Tout se calcule sur l'horloge : une image perdue ne ralentit rien.
  function vortex(tours, duree, creux, secret) {
    fermerChoix();
    if (el.calme) { tb = null; dessiner(); poser(); return; }
    x = but; v = elan = liq = vl = vd = 0; dock = 0; tb = { t: 0, d: duree, a0: -360 * tours, e0: creux, a: -360 * tours, e: creux, secret: Boolean(secret), pret: true };
    q(".vk-nom", el).classList.toggle("att", Boolean(secret)); dessiner(); if (visible) lancer(true);
  }
  // Lancer très fort (demande du pharmacien, 22 décembre) : au-delà de FORT jeux par seconde, l'anneau s'emballe dans le sens du geste,
  // sans à-coup (il part de l'angle où il est, l'entonnoir se creuse en route), et s'arrête trois à quatre tours plus loin.
  const FORT = 11;
  function emballer(s) {
    const de = x, c = Math.round(x); but = c + s * (NB * 3 + 1 + Math.floor(Math.random() * NB)); if (mod(but - c, L.length) === 0) but += s;
    vortex(4, 2700, .8, true); if (!tb) return; tb.a0 = tb.a = (but - de) * 360 / NB; tb.e = 0; tb.m = true; dessiner();
  }
  // Un geste pendant le vortex l'écourte sans à-coup : il repart de l'angle et du creux où il est.
  function hater() { if (!tb || tb.attend || tb.court) return; Object.assign(tb, { t: performance.now(), d: 600, a0: tb.a % 360, e0: tb.e, l0: elan, m: false, court: true }); }
  function tourner(t) {
    if (tb.pret) { tb.pret = false; tb.t = t; }
    const p = borne((t - tb.t) / tb.d, 0, 1); tb.a = tb.a0 * Math.pow(1 - p, 2.35); tb.e = tb.e0 * Math.pow(1 - borne(p / .8, 0, 1), 1.35) * (tb.m ? Math.sin(Math.PI / 2 * borne(p / .14, 0, 1)) : 1); elan = (tb.l0 || 1) * Math.pow(1 - p, 1.4);
    if (p > .8 && tb.secret) { tb.secret = false; q(".vk-nom", el).classList.remove("att"); }
    const c = Math.floor(tb.a / 360 * NB); if (c !== cran) { cran = c; if (p > .55) vib("tic"); }
    if (p === 1) { tb = null; elan = 0; vd = 3; vl = -150; vib("coup"); }
    dessiner(); lancer();
  }
  function image(t) {
    img = 0; if (!el || !visible) return;
    if (tb) { avant = t; return tourner(t); }
    let dt = borne((t - avant) / 1000, .001, .05); avant = t; const n = Math.ceil(dt / .008); dt /= n;
    for (let i = 0; i < n; i++) {
      const v0 = v; if (!prise || !prise.tire) { v += ((but - x) * 46 - v * 12.6) * dt; v = borne(v, -21, 21); x += v * dt; }
      const libre = Math.abs(v) < 2.4 && !(prise && prise.tire); vd += (((libre ? 1 : .12) - dock) * 95 - vd * 11.5) * dt; dock += vd * dt; dock = borne(dock, 0, 1.14);
      vl += (-liq * 85 - vl * 4.6 + borne((v - v0) / dt, -90, 90) * 9) * dt; liq = borne(liq + vl * dt, -26, 26);
      elan += (borne(Math.abs(v) / 13, 0, 1) - elan) * Math.min(1, dt * 7);
      hx += (px * survol - hx) * Math.min(1, dt * 9); hy += (py * survol - hy) * Math.min(1, dt * 9);
    }
    const c = Math.round(x); if (c !== cran) { cran = c; if (Math.abs(v) < 12) vib("tic"); }
    const fini = !prise && Math.abs(but - x) < .002 && Math.abs(v) < .02 && Math.abs(1 - dock) < .004 && Math.abs(liq) < .12 && Math.abs(vl) < 1 && elan < .01 && Math.abs(px * survol - hx) + Math.abs(py * survol - hy) < .004;
    if (fini) { x = but; v = vl = liq = elan = vd = 0; dock = 1; hx = px * survol; hy = py * survol; dessiner(); poser(); return; }
    dessiner(); lancer();
  }
  let survol = 0;
  const lancer = bouge => {
    if (bouge && el.m.classList.contains("vk-net")) { // le flacon de face, qui se balançait, repart de l'angle où il est
      const c = cartes.find(k => k.rg === "ctr"); if (c && !survol) { try { const M = new DOMMatrix(getComputedStyle(c.n).transform); hx = borne(Math.atan2(-M.m13, M.m11) * 180 / Math.PI / 17, -1, 1); } catch (e) {} }
      el.m.classList.remove("vk-net"); clearTimeout(el.dec);
    }
    if (tb && tb.attend) return;
    if (!img) { if (performance.now() - avant > 100) avant = performance.now() - 16; img = requestAnimationFrame(image); } };
  function aller(n) { fermerChoix(); if (tb) { if (tb.attend) partir(); return hater(); } but = limite(n); if (el.calme) { x = but; v = 0; dessiner(); poser(); return; } lancer(true); }
  function viser(g, tours) {
    const j = L.indexOf(g); if (j < 0) return; const N = L.length, c0 = Math.round(x); let d = j - (boucle() ? mod(c0, N) : c0);
    if (boucle()) { if (d > N / 2) d -= N; if (d < -N / 2) d += N; }
    if ((tours || Math.abs(d) > 9) && !el.calme) { but = j; return vortex(tours || 2, tours ? 2300 : 1500, tours ? .8 : .35, tours); }
    aller(c0 + d);
  }
  function filtrer(cible) {
    fermerChoix();
    const m = cible || courant; L = ORDRE.filter(g => (!cat || g.c === cat) && (!rech || norm(g.n).includes(norm(rech))));
    q(".vk-vide", el).hidden = L.length > 0; const j = Math.max(0, L.indexOf(m)); x = but = j; v = 0; courant = undefined; cartes.forEach(c => { c.i = null; });
    portoir(); if (!L.length) { tb = null; dessiner(); return; }
    if (aOuvrir || el.calme || rech) { if (!aOuvrir) tb = null; dessiner(); if (!tb) poser(); return; }
    vortex(1.6, 1300, .3);
  }
  // À chaque ouverture de la page ou de la fenêtre, l'entonnoir attend que le joueur ait l'anneau sous les yeux pour se lancer
  // (demande du pharmacien, 22 décembre) : dans le palmarès, le bloc est d'abord en haut de l'écran, puis repoussé par les classements.
  function preparer() { if (el.calme) return; aOuvrir = true; depuis = performance.now(); vortex(5, 2900, 1); tb.attend = true; clearTimeout(guet); haut0 = NaN; guetter(); }
  let guet = 0, depuis = 0, haut0 = NaN;
  function devant() {
    if (document.hidden || absent()) return false;
    const pal = q("#vtPal", sec); if (!fen && D.mode !== "code" && pal && pal.offsetHeight < 40 && performance.now() - depuis < 8000) return false; // classements attendus, huit secondes au plus
    const r = q(".vk-scene", el).getBoundingClientRect(), ih = innerHeight; if (Math.min(r.bottom, ih) - Math.max(r.top, 0) < .8 * Math.min(r.height, ih)) return false;
    const t = document.elementFromPoint(r.left + r.width / 2, (Math.max(r.top, 0) + Math.min(r.bottom, ih)) / 2); return Boolean(t && el.contains(t)); // rien par-dessus : cérémonie, détail par famille
  }
  function guetter() {
    guet = 0; if (!el || !aOuvrir || absent()) return;
    const h = q(".vk-scene", el).getBoundingClientRect().top, pose = Math.abs(h - haut0) < 24; haut0 = h; // défilement posé, ou presque
    if (pose && devant()) return partir();
    guet = setTimeout(guetter, 140);
  }
  function partir() { if (!aOuvrir) return; aOuvrir = false; if (tb) { tb.attend = false; tb.pret = true; } visible = true; lancer(true); }
  function brancher() {
    const s = q(".vk-scene", el), pasPx = () => W * .8;
    s.addEventListener("pointerdown", e => { if (e.button || !L.length || tb) { hater(); return; } clearTimeout(suite); prise = { id: e.pointerId, x0: e.clientX, x: e.clientX, t: e.timeStamp, de: x, v: 0, h: [[e.timeStamp, e.clientX]], tire: false, bouge: Math.abs(v) > .4 }; });
    s.addEventListener("pointermove", e => {
      if (e.pointerType === "mouse" && !el.calme) { const r = s.getBoundingClientRect(), ax = (e.clientX - r.left - r.width / 2) / (W / 2), ay = (e.clientY - r.top - el.my) / (H / 2); survol = Math.abs(ax) < 1.1 && Math.abs(ay) < 1.1 ? 1 : 0; px = borne(ax, -1, 1); py = borne(ay, -1, 1); s.style.cursor = survol ? "pointer" : ""; lancer(); }
      if (!prise || e.pointerId !== prise.id) return; noter(e);
      if (!prise.tire) { if (Math.abs(e.clientX - prise.x0) < 7) return; Object.assign(prise, { tire: true, x0: e.clientX, x: e.clientX, t: e.timeStamp, de: x }); s.classList.add("prise"); try { s.setPointerCapture(e.pointerId); } catch (_) {} return lancer(true); }
      const dt = Math.max(1, e.timeStamp - prise.t), n = prise.de - (e.clientX - prise.x0) / pasPx(), nx = boucle() ? n : limite(n) + (n - limite(n)) * .3;
      if (el.calme) { prise.x = e.clientX; return; }
      prise.v = mel(prise.v, (nx - x) / dt * 1000, .45); v = borne(prise.v, -21, 21); x = nx; prise.t = e.timeStamp; prise.x = e.clientX; lancer(true);
    });
    const noter = e => { const h = prise.h; h.push([e.timeStamp, e.clientX]); while (h.length > 2 && e.timeStamp - h[1][0] > 120) h.shift(); }; // trace du geste sur ses 120 dernières millisecondes, pour sa vitesse au lâcher
    const lacher = e => {
      if (!prise || e.pointerId !== prise.id) return; noter(e); const p = prise; prise = null; s.classList.remove("prise");
      if (p.tire && !el.calme && boucle() && e.type === "pointerup") { const [a, z] = [p.h[0], p.h[p.h.length - 1]], f = (a[1] - z[1]) / pasPx() / Math.max(40, z[0] - a[0]) * 1000; if (Math.abs(f) > FORT) return emballer(Math.sign(f)); }
      if (p.tire) { v = el.calme || e.timeStamp - p.t > 90 ? 0 : borne(p.v, -21, 21); let b = Math.round(x + borne(v * .34, -9, 9)); const dx = e.clientX - p.x0; if (b === Math.round(p.de) && Math.abs(dx) > 24) b -= Math.sign(dx); return aller(b); }
      if (e.type !== "pointerup") return aller(Math.round(but));
      const t = document.elementFromPoint(e.clientX, e.clientY), c = t && cartes.find(k => k.e.contains(t));
      if (!c || c.i === null || p.bouge) return aller(Math.round(x));
      if (c.i !== Math.round(x)) return aller(c.i);
      // Toucher la pochette de face, à l'arrêt : le choix s'ouvre ; sans code ou sans nom, l'encadré montre ce qui manque.
      if (performance.now() - arret < 200 && !el.calme) return; if (D.mode === "ok") return choisir(true);
      const b = q(".vk-go,.vk-qui", el); if (b) { b.classList.remove("bat"); void b.offsetWidth; b.classList.add("bat"); }
    };
    s.addEventListener("pointerup", lacher); s.addEventListener("pointercancel", lacher);
    s.addEventListener("pointerleave", () => { if (survol) { survol = 0; px = py = 0; lancer(); } });
    let roue = 0, repos = 0; s.addEventListener("wheel", e => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); clearTimeout(repos); repos = setTimeout(() => { roue = 0; }, 160); roue += e.deltaX; if (Math.abs(roue) > 40) { aller(Math.round(but) + Math.sign(roue)); roue = 0; } }, { passive: false });
    s.addEventListener("keydown", e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); aller(Math.round(but) + d); } });
    el.addEventListener("click", e => {
      const f = e.target.closest(".vk-f"), p = e.target.closest(".vk-p"), a = e.target.closest("[data-a]"); clearTimeout(suite);
      if (f) aller(Math.round(but) + Number(f.dataset.p));
      else if (p) famille(p.dataset.k === cat ? "" : p.dataset.k, true);
      else if (e.target.closest(".vk-pl")) { plier(!el.classList.contains("plie")); if (!el.classList.contains("plie")) q("#vtForm").scrollIntoView({ behavior: calme() ? "auto" : "smooth", block: "nearest" }); }
      else if (a) agir(a.dataset.a);
    });
    q("#vkQ", el).addEventListener("input", e => { rech = e.target.value.trim(); filtrer(); });
    q(".vk-a", el).addEventListener("change", e => { if (e.target.id === "vkNom") { nom = e.target.value; relire(); } });
    let nq = 0; el.seq = setInterval(() => { if (!visible || !el || absent()) return; nq = (nq + 1) % SEQ.length; q(".vk-en", el).dataset.seq = SEQ[nq]; }, 6000);
    if ("IntersectionObserver" in window) { el.oi = new IntersectionObserver(E => { visible = E[E.length - 1].isIntersecting; if (el) el.classList.toggle("vk-loin", !visible); if (visible) lancer(); }, { rootMargin: "160px" }); el.oi.observe(s); }
  }
  // Famille choisie dans le portoir : l'anneau ne tourne plus que sur elle, et s'arrête sur son médaillé s'il y en a un.
  function famille(k, main) { cat = k; if (rech) { rech = q("#vkQ", el).value = ""; } filtrer(main && k && BY.get(D.bul.c[k])); }

  /* ---------- Fiche, actions, portoir ---------- */
  const gui = n => "«\u00a0" + n + "\u00a0»";
  const vierge = () => !Object.keys(D.bul.c).length;
  // Toucher la pochette de face, ou « Choisir ce jeu » (demande du pharmacien, 22 décembre) : bulletin vierge, le jeu devient aussitôt
  // le meilleur jeu ; sinon, deux étiquettes au choix, meilleur jeu ou meilleur de sa catégorie, avec ce que chacune remplace.
  // Le meilleur jeu est toujours aussi le meilleur de sa catégorie : dans la sienne, seule la première étiquette est proposée.
  function choisir(pochette) {
    if (tb && tb.secret) return hater(); const g = courant, B = D.bul; if (!g || occupe || D.mode !== "ok") return;
    if (vierge()) return agir("voter");
    if (q(".vk-ch", el)) return fermerChoix(true); if (B.g === g.n) { const f = q(".vk-fait", el); if (f) { f.classList.remove("bat"); void f.offsetWidth; f.classList.add("bat"); } return; }
    const fam = CATS[g.c].n, med = B.c[g.c], ici = B.g && BY.get(B.g).c === g.c, c = document.createElement("div"), s = q(".vk-scene", el);
    const op = (a, or, t, d) => '<button type="button" class="vk-op' + (or ? "" : " ca") + '" data-a="' + a + '" style="--k:' + (or ? "#F4CB45" : TEINTE[g.c]) + '">' + sceau(or, g.c) + "<b>" + h(t) + "</b><small>" + h(d) + "</small></button>";
    const ote = [B.g && B.g !== g.n ? B.g : "", med && med !== g.n && med !== B.g ? med : ""].filter(Boolean).map(gui);
    c.className = "vk-ch"; c.setAttribute("role", "group"); c.setAttribute("aria-label", "Ton choix pour " + g.n); c.style.top = s.offsetTop + "px"; c.style.height = s.offsetHeight + "px";
    c.innerHTML = "<div>" + op("voter", true, "Meilleur jeu", ote.length ? "Remplace " + ote.join(" et ") : "Toutes catégories")
      + (med !== g.n && !ici ? op("medaille", false, "Meilleur " + fam, med ? "Remplace " + gui(med) : "Place encore libre") : "")
      + (med === g.n ? '<button type="button" class="vk-op re" data-a="retirer"><b>Retirer</b></button>' : "") + "</div>";
    const ne = pochette ? performance.now() : -1e4; c.addEventListener("click", e => { if (performance.now() - ne < 350) { e.stopPropagation(); e.preventDefault(); } }, true); // le clic qui suit le toucher d'ouverture tombe sur le voile : il ne doit ni fermer ni voter
    c.addEventListener("click", e => { if (e.target === c || e.target === c.firstChild) fermerChoix(); });
    c.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); fermerChoix(true); } });
    const b = q('.vk-a [data-a="choisir"]', el); if (b) { b.dataset.t = b.textContent; b.textContent = b.classList.contains("vk-go") ? "Pas maintenant" : "Fermer"; b.setAttribute("aria-expanded", "true"); }
    q(".vk-i", el).insertAdjacentElement("beforebegin", c); q(".vk-op", c).focus({ preventScroll: true }); vib("tic");
  }
  function fermerChoix(rendre) { const c = el && q(".vk-ch", el); if (!c) return; c.remove(); const b = q('.vk-a [data-a="choisir"]', el); if (b && b.dataset.t) { b.textContent = b.dataset.t; b.removeAttribute("aria-expanded"); } if (rendre) (b || q(".vk-scene", el)).focus({ preventScroll: true }); }
  const insec = s => h(s).replace(/ ([:!?])/g, "\u00a0$1");
  function fiche() {
    const n = q(".vk-nom", el), a = q(".vk-a", el), g = courant; if (!g) { n.innerHTML = a.innerHTML = ""; return; }
    const j = g.j[0] === g.j[1] ? g.j[0] : g.j[0] + " à " + g.j[1], s = montre() ? part(g) : null, fam = CATS[g.c].n;
    n.innerHTML = "<h4" + (g.n.length > 40 ? ' class="xx"' : g.n.length > 30 ? ' class="xl"' : g.n.length > 14 ? ' class="lg"' : "") + ">" + insec(g.n) + '</h4><p class="vk-ph">' + insec(PHRASES[g.n] || "") + '</p><p><span class="vk-fa" style="--k:' + TEINTE[g.c] + '"><svg viewBox="0 0 32 32" fill="none" stroke="#26076D" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' + forme(g.c) + "</svg>" + h(fam) + '</span><span class="vk-de">' + (s ? (s.n ? s.n + " médaille" + (s.n > 1 ? "s" : "") + " sur " + s.t : "Aucune médaille") : j + " joueur" + (g.j[1] > 1 ? "s" : "") + (/\d/.test(g.d) ? ", " + h(g.d.replace(/ *\(.*?\)/, "")) : "")) + "</span></p>";
    const B = D.bul, off = occupe ? " disabled" : "", bouton = (k, t) => '<button class="vk-go" type="button" data-a="' + k + '"' + off + ">" + (occupe ? "Scellage en cours…" : t) + "</button>", sec2 = (k, t) => '<button class="vk-se" type="button" data-a="' + k + '"' + off + ">" + h(t) + "</button>";
    let m = "", e = "";
    if (D.mode === "attente" || D.mode === "muet") e = D.mode === "muet" ? "Le vote ne répond pas pour l'instant." : "Lecture de ton bulletin…";
    else if (D.mode === "code") m = bouton("code", "Entrer le code pour voter");
    else if (D.mode === "nom") { if (D.noms.length) m = '<label class="vk-qui">Qui vote ?<select id="vkNom"><option value="">Choisir dans la liste</option>' + D.noms.map(x => "<option>" + h(x) + "</option>").join("") + "</select></label>"; else e = "Passe par le bulletin détaillé, juste en dessous."; }
    else if (B.g === g.n) m = '<p class="vk-fait">' + sceau(true) + "Mon meilleur jeu</p>" + sec2("retirer", "Retirer");
    else if (B.c[g.c] === g.n) m = '<p class="vk-fait">' + sceau(false, g.c) + "<span>Meilleur<br>" + h(fam) + "</span></p>" + sec2("choisir", "Changer");
    else if (vierge()) m = bouton("voter", "Mon meilleur jeu !");
    else m = bouton("choisir", "Choisir ce jeu");
    if (typeof goTo === "function") m += '<button class="vk-se vk-li" type="button" data-a="fiche" aria-label="Voir la fiche de ' + h(g.n) + ' dans le catalogue">Fiche' + fl("M9 5l7 7-7 7") + "</button>";
    a.innerHTML = m + '<p class="vk-ef" role="status">' + h(D.msg || e) + "</p>";
    const sn = q("#vkNom", a); if (sn) sn.value = nom;
  }
  function titre() { const n = KS.filter(k => D.bul.c[k]).length; q(".vk-pt h5", el).textContent = D.suite || (n === 4 ? "Portoir complet, lot libéré !" : n ? "Ton portoir : " + n + " famille" + (n > 1 ? "s" : "") + " sur 4" : "Quatre familles, un portoir"); }
  function portoir(pose) {
    const w = matchMedia("(min-width:640px)").matches ? 92 : 62;
    titre();
    q(".vk-pr", el).innerHTML = KS.map(k => {
      const g = BY.get(D.bul.c[k]), or = g && D.bul.g === g.n;
      return '<button type="button" class="vk-p' + (g ? " a" : "") + (or ? " hy" : "") + (pose === k ? " po" : "") + '" data-k="' + k + '" aria-pressed="' + (cat === k) + '" style="--k:' + TEINTE[k] + ";--niv:" + (g ? 46 : 18) + '%"><span class="vk-pf"><span class="vk-v">' + fiole + "</span>" + (g ? '<span class="vk-pb">' + boite(g, w, w * 1.36 * .62) + "</span>" + sceau(or, k) : '<svg class="vk-pi" viewBox="0 0 32 32" fill="none" stroke="#26076D" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' + forme(k) + "</svg>")
        + "</span><b>" + h(CATS[k].n) + "</b><small>" + (g ? h(g.n) : cat === k ? "À toi de choisir" : "Voir les " + G.filter(x => x.c === k).length + " jeux") + "</small></button>";
    }).join("");
  }
  function rendre(pose) { if (!el) return; cartes.forEach(c => habiller(c)); fiche(); portoir(pose); stable(() => { el.ap.hidden = !(D.mode === "ok" && !D.bul.g) && D.mode !== "nom"; }); }

  async function agir(a) {
    if (a === "choisir") return choisir();
    if (a === "musique") return basculer();
    if (a === "fiche") { if (tb && tb.secret) return hater(); const g = courant; if (!g) return; if (fen) fermer(); return goTo(g.id); }
    fermerChoix();
    if (a === "hasard") { if (L.length < 2) return; let g; do g = L[Math.floor(Math.random() * L.length)]; while (g === courant); return viser(g, 4); }
    if (a === "code") { if (fen) { fermer(); location.hash = "#vote"; return; } const i = q("#vtCode"); q("#vtGate").scrollIntoView({ behavior: calme() ? "auto" : "smooth", block: "center" }); if (i) i.focus({ preventScroll: true }); return; }
    if (tb && tb.secret) return hater(); // nom encore caché : pas de vote à l'aveugle, l'appui écourte le tour
    const g = courant; if (occupe || !g || D.mode !== "ok") return;
    occupe = true; D.msg = ""; fiche();
    // Relecture juste avant d'écrire : un bulletin envoyé remplace le précédent en entier, les médailles données ailleurs entre-temps sont gardées.
    const f = await chercher(); let r = { s: 0, j: {} };
    if (f.mode === "ok") {
      const B = f.bul;
      if (a === "retirer") { if (B.c[g.c] === g.n) delete B.c[g.c]; if (B.g === g.n) B.g = ""; }
      else { if (B.g && B.g === B.c[g.c] && a === "medaille" && B.g !== g.n) B.g = ""; B.c[g.c] = g.n; if (a === "voter") B.g = g.n; if (B.g && B.c[BY.get(B.g).c] !== B.g) B.g = ""; }
      const base = Object.assign({ code: f.c, via: fen ? "fen" : "cen" }, f.qui); // origine du vote, notée par le serveur pour le tableau de bord
      r = await appel(!Object.keys(B.c).length ? Object.assign(base, { retirer: true }) : Object.assign(base, { jeu: B.g, cats: B.c }, f.deja || f.qui.joueur ? { remplacer: true } : {}));
      if (r.s === 200) { if (r.j.moi) nom = r.j.moi; D = Object.assign(f, { bul: B, deja: Boolean(Object.keys(B.c).length), votes: (r.j.votes || []).map(normer) }); }
    }
    occupe = false; if (!el) return;
    if (f.mode === "clos" || (r.s === 403 && r.j.error === "close")) { demonter(); const b = q("#vtRefresh"); if (b) b.click(); return; }
    if (r.s !== 200) { D.msg = r.s === 409 ? "Un bulletin existe déjà à ce nom : le voici, recommence pour le modifier." : r.j && r.j.error === "liste" ? "Ce nom n'est pas dans la liste des participants. Préviens l'équipe de pharmacotechnie." : "Vote impossible pour l'instant. Réessaie dans un instant."; if (r.s === 409) await relire(); vib("rate"); return fiche(); }
    bulletinVote();
    if (a === "retirer") { rendre(); return actualiser(200); }
    sceller(g);
  }
  const actualiser = ms => setTimeout(() => { const b = q("#vtRefresh"); if (une) affiche(); if (b && el && !sec.hidden && !fen) { el.vu = { t: el.getBoundingClientRect().top }; b.click(); setTimeout(() => { if (el) el.vu = null; }, 2500); } }, ms); // le hall of fame de vote.js se remet à jour
  // Le sceau tombe, le flacon encaisse, la boîte s'envole vers sa place du portoir ; puis l'anneau passe à la famille qui reste à médailler.
  function sceller(g) {
    const c = cartes.find(k => k.g === g && k.i === Math.round(x)), k = g.c;
    if (el.calme || !c) { rendre(); vib("coup"); return actualiser(200); }
    cartes.forEach(k2 => habiller(k2)); fiche(); c.e.classList.add("vk-pose"); setTimeout(() => c.e.classList.remove("vk-pose"), 900);
    setTimeout(() => { if (!el) return; vib("coup"); vd = -5.5; vl = 190; lancer(); }, 310);
    const s = q(".vk-scene", el), ef = document.createElement("div"); ef.innerHTML = '<i class="vk-onde" style="top:' + el.my + 'px"></i><div class="vk-ge" style="top:' + el.my + 'px">' + Array.from({ length: 26 }, (_, i) => '<i style="--a:' + i * 360 / 26 + "deg;--r:" + -(W * (.8 + (i * 7 % 10) / 14)).toFixed(0) + "px;--k:" + [TEINTE[k], "#FFE27A", "#FFFBF2"][i % 3] + '"></i>').join("") + "</div>"; s.appendChild(ef); setTimeout(() => ef.remove(), 1600);
    setTimeout(() => {
      if (!el) return; const de = c.b.getBoundingClientRect(), vers = q('.vk-p[data-k="' + k + '"] .vk-pf', el).getBoundingClientRect(), o = document.createElement("div"), l = W * .94, ht = H * .67;
      o.className = "vk-vol"; o.style.cssText = "left:" + (de.left + de.width / 2 - l / 2) + "px;top:" + (de.top + de.height / 2 - ht / 2) + "px;width:" + l + "px;height:" + ht + "px"; o.innerHTML = boite(g, l, ht); document.body.appendChild(o);
      const dx = vers.left + vers.width / 2 - de.left - de.width / 2, dy = vers.top + vers.height * .5 - de.top - de.height / 2, z = vers.width / l;
      const fin = () => { o.remove(); if (el) { portoir(k); stable(() => { el.ap.hidden = Boolean(D.bul.g); }); vib("ok"); } };
      if (!o.animate) return fin();
      const an = o.animate([{ transform: "none" }, { transform: "translate(" + dx * .25 + "px," + (dy * .3 - 70) + "px) rotate(" + (dx < 0 ? -14 : 14) + "deg) scale(.9)", offset: .4 }, { transform: "translate(" + dx + "px," + dy + "px) rotate(" + (dx < 0 ? -360 : 360) + "deg) scale(" + z + ")" }], { duration: 850, easing: "cubic-bezier(.45,.05,.4,1)" }); an.onfinish = an.oncancel = fin;
    }, 950);
    actualiser(2300);
    const reste = KS.filter(y => !D.bul.c[y]), y = reste.find(z => KS.indexOf(z) > KS.indexOf(k)) || reste[0]; clearTimeout(suite);
    if (y && D.bul.g) suite = setTimeout(() => { if (!el || prise || occupe) return; D.suite = "Scellé ! Et ton meilleur " + CATS[y].n + " ?"; famille(y); setTimeout(() => { D.suite = ""; if (el) titre(); }, 4500); }, 3300);
  }

  /* ---------- Musique de la centrifugeuse (demande du pharmacien, 22 décembre) ----------
     Extrait fourni par lui, activé d'office : il part au premier geste que le navigateur accepte. MUSIQUE vide : ni bouton, ni lecture.
     Fichier chargé au premier besoin. Depuis le 23 décembre (demandes du pharmacien) il accompagne toute la page Palmarès et la fenêtre de
     l'accueil, et ne s'arrête qu'à leur sortie ; il se tait onglet masqué, pendant un chrono, un jeu d'adresse, un air du blind test, une
     cérémonie ou la musique de Noël. Choix gardé sur l'appareil sous une clé neuve (« -2 ») : avec la première version, un toucher sur un
     bouton affiché sonore mais muet enregistrait une coupure que le visiteur n'avait pas voulue.
     Lecture en Web Audio seul, comme la musique des jeux d'adresse (23 décembre : musique signalée muette sur l'iPad du pharmacien) : le contexte
     s'éveille dans le geste même, avec un tampon muet, et la boucle part dès le fichier décodé. */
  const MUSIQUE = "audio/vote-centrifugeuse.mp3", D_OFFICE = true, CLE_SON = "pm-vote-son-2", VOLUME = .3;
  const mus = { ctx: null, gain: null, buf: null, charge: null, src: null, t0: 0, pos: 0 }; let veut = D_OFFICE, garde = 0, annule = false; try { const s = localStorage.getItem(CLE_SON); if (s) veut = s === "1"; } catch (e) {}
  const HP = on => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>' + (on ? '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.3a8 8 0 0 1 0 11.4"/>' : '<path d="M16 9.5l5 5M21 9.5l-5 5"/>') + "</svg>";
  function taire() {
    const H = document.documentElement.classList; return !el || !el.isConnected || absent() || document.hidden || ["eg-plein", "bt-plein-on", "pl-cer-on"].some(c => H.contains(c)) || window.PharmacoJeuxSon || window.PharmacoBlindSon || window.PharmacoNoelSon || Boolean(document.querySelector("#egTime,.eg-ill.jeu"));
  }
  const eveille = () => Boolean(mus.ctx && mus.ctx.state === "running");
  // À n'appeler que dans un geste : Safari refuse d'éveiller le son ailleurs.
  function eveiller() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A || !MUSIQUE) return;
    try {
      const neuf = !mus.ctx; if (neuf) { mus.ctx = new A(); mus.gain = mus.ctx.createGain(); mus.gain.gain.value = VOLUME; mus.gain.connect(mus.ctx.destination); mus.ctx.onstatechange = () => { haut(); jouer(); }; }
      if (neuf || !eveille()) { const x = mus.ctx.resume(); if (x && x.catch) x.catch(() => {}); const m = mus.ctx.createBufferSource(); m.buffer = mus.ctx.createBuffer(1, 1, 22050); m.connect(mus.ctx.destination); m.start(0); }
      if (mus.charge === "echec") mus.charge = null;
    } catch (e) { /* pas de son ici */ }
  }
  function jouer() {
    if (!MUSIQUE) return; const oui = veut && Boolean(mus.ctx) && !taire();
    if (oui && !mus.charge) mus.charge = fetch(MUSIQUE).then(r => { if (!r.ok) throw new Error("musique"); return r.arrayBuffer(); }).then(a => new Promise((ok, ko) => mus.ctx.decodeAudioData(a, ok, ko))).then(b => { mus.buf = b; jouer(); }).catch(() => { mus.charge = "echec"; }); // retentée au geste suivant
    if (oui && !eveille()) { const x = mus.ctx.resume(); if (x && x.catch) x.catch(() => {}); }
    if (oui && mus.buf && !mus.src && eveille()) try { const s = mus.ctx.createBufferSource(); s.buffer = mus.buf; s.loop = true; s.connect(mus.gain); s.start(0, mus.pos); mus.t0 = mus.ctx.currentTime - mus.pos; mus.src = s; } catch (e) { /* rien */ }
    if (!oui && mus.src) { mus.pos = (mus.ctx.currentTime - mus.t0) % mus.buf.duration; try { mus.src.stop(); mus.src.disconnect(); } catch (e) { /* rien */ } mus.src = null; } // elle reprendra où elle en était
    const on = Boolean(mus.src && eveille()); if (on !== Boolean(window.PharmacoVoteSon)) { window.PharmacoVoteSon = on; window.dispatchEvent(new Event("pm-vote-son")); }
    if (veut && el && !garde) garde = setInterval(jouer, 500); if (!veut || !el) { clearInterval(garde); garde = 0; }
  }
  // Le bouton dit ce qui s'entend : tant que le son n'est pas éveillé, il reste barré et un appui le lance.
  function basculer() { veut = !(veut && eveille()); try { localStorage.setItem(CLE_SON, veut ? "1" : "0"); } catch (e) {} if (veut) eveiller(); haut(); jouer(); }
  // Premier geste dans le module : la musique part ; le toucher qui y mène (affiche de l'accueil, lien vers le palmarès) compte déjà. Un défilement de la page (pointercancel) n'en est pas un.
  function remuer(e) { if (e.type === "pointerdown" || e.type === "pointercancel") { annule = e.type === "pointercancel"; return; } if (annule || !MUSIQUE || !veut) return; const t = e.target.closest ? e.target : document.body;
    if (t.closest(".vk-zi") || (!t.closest('.vk-une,a[href$="#vote"]') && (!el || absent()))) return; eveiller(); jouer();
  }
  function haut() { const b = el && q(".vk-zi", el); if (!b) return; const on = veut && eveille(); b.innerHTML = HP(on); b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-label", on ? "Couper la musique" : "Jouer la musique"); }

  /* ---------- Fenêtre depuis l'accueil (décision du pharmacien, 22 décembre : la fenêtre et le palmarès) ---------- */
  const accueil = () => !location.hash || location.hash === "#"; // l'en-tête est commun à toutes les pages : l'affiche ne se montre qu'à l'accueil
  function fenetre() {
    if (fen) return; const de = document.activeElement; fen = document.createElement("div"); fen.className = "vk-fen"; fen.setAttribute("role", "dialog"); fen.setAttribute("aria-modal", "true"); fen.setAttribute("aria-label", "Vote : quel jeu te fait le plus envie ?");
    fen.innerHTML = '<button class="vk-x" type="button" aria-label="Fermer">' + fl("M5 5l14 14M19 5L5 19") + "</button>"; fen.de = de; document.body.appendChild(fen); document.documentElement.classList.add("vk-bloque");
    monter(); if (el.parentElement !== fen) { fen.appendChild(el); el.larg = 0; } q(".vk-x", fen).addEventListener("click", fermer); fen.addEventListener("click", e => { if (e.target === fen) fermer(); }); document.addEventListener("keydown", touche); ouvrir(); q(".vk-x", fen).focus({ preventScroll: true });
  }
  const touche = e => { if (e.key === "Escape") fermer(); };
  function fermer() {
    if (!fen) return; const f = fen; clearTimeout(suite); fermerChoix(); fen = null; if (el) { q(".vt-body", sec).insertAdjacentElement("beforebegin", el); el.larg = 0; }
    f.remove(); document.documentElement.classList.remove("vk-bloque"); document.removeEventListener("keydown", touche); if (f.de && f.de.focus) f.de.focus({ preventScroll: true }); affiche(); jouer();
  }
  // Affiche de l'accueil : invite tant que la plus grande Hype manque, puis rappelle le choix scellé.
  // Sous la citation du jour (et le rappel s'il est sorti) ; les jours de banderole de Noël, sous le menu, pour ne pas le pousser hors du premier écran.
  function placer() {
    if (!une) return; const p = q(".hero .pensee"), pm = q(".hero .pm:not(.pm-haut)"), rp = q(".hero .rp"), a = q(".hero .nl-ban") && pm ? pm : rp && p.compareDocumentPosition(rp) & 4 ? rp : p;
    if (une.previousElementSibling !== a) a.insertAdjacentElement("afterend", une);
  }
  async function affiche(lire) {
    if (!q("#vkCss")) { const s = document.createElement("style"); s.id = "vkCss"; s.textContent = CSS; document.head.appendChild(s); }
    if (lire) D = Object.assign({ votes: [], bul: { c: {} }, noms: [] }, await chercher());
    if (D.mode === "clos") { if (une) une.remove(); une = null; return; }
    if (!une) { une = document.createElement("button"); une.type = "button"; une.className = "vk-une"; une.addEventListener("click", fenetre); const p = q(".hero .pensee"); if (!p) return; placer(); new MutationObserver(placer).observe(p.parentElement, { childList: true }); if (!q("#vkArc")) document.body.insertAdjacentHTML("beforeend", DEFS); }
    une.hidden = !accueil();
    const g = BY.get(D.bul.g), n = KS.filter(k => D.bul.c[k]).length, mini = k => '<span class="vk-pf" style="--k:' + TEINTE[k.c] + ';--niv:30%"><span class="vk-v">' + fiole + '</span><span class="vk-pb">' + boite(k, 46, 39) + "</span></span>";
    une.innerHTML = g ? sceau(true) + "<span><b>" + h(g.n) + "</b>Ton vote est scellé, portoir à " + n + " sur 4.</span><em>Revoir</em>" : '<span class="vk-ev" aria-hidden="true">' + [0, 1, 2].map(i => mini(ORDRE[i])).join("") + "</span><span><b>Quel jeu te fait le plus envie ?</b></span><em>Voter</em>";
  }

  /* ---------- Départ ---------- */
  function trouver() {
    sec = document.getElementById("vote"); if (!sec) return false;
    new MutationObserver(() => { if (sec.hidden) { clearTimeout(suite); tour++; jouer(); } else ouvrir(); }).observe(sec, { attributes: true, attributeFilter: ["hidden"] });
    ["pharmaco-groupe", "pharmaco-joueur"].forEach(e => window.addEventListener(e, () => { nom = ""; D = { mode: "attente", votes: [], bul: { c: {} } }; if (el && !absent()) relire(); else ouvrir(); if (une) affiche(true); }));
    // Entrée du code d'équipe dans la page : vote.js masque alors sa porte.
    const g = q("#vtGate"); if (g) new MutationObserver(() => { if (el && !sec.hidden && D.mode === "code" && g.hidden) relire(); }).observe(g, { attributes: true, attributeFilter: ["hidden"] });
    let larg = innerWidth; window.addEventListener("resize", () => { if (innerWidth === larg) return; larg = innerWidth; if (el && !absent()) { mesurer(); portoir(); } }); // la barre de Safari qui se replie ne change que la hauteur
    window.addEventListener("hashchange", () => { if (!accueil()) fermer(); if (une) une.hidden = !accueil(); });
    ["pointerdown", "pointercancel", "pointerup", "touchend", "click"].forEach(y => document.addEventListener(y, remuer, { capture: true, passive: true })); // Safari n'éveille le son qu'à la fin d'un toucher ou au clic
    affiche(true); ouvrir(); return true;
  }
  if (!trouver()) { const o = new MutationObserver(() => { if (trouver()) o.disconnect(); }); o.observe(document.body, { childList: true, subtree: true }); }
})();
