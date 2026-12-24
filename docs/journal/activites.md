# Activités et économie : journal

La référence (comment ça marche, comment ajouter une activité) est dans `docs/equipes/activites.md`. Ici : où j'en suis.

## 23 décembre, 21 h 50 : première vague écrite, jouée sans image, pas encore jugée en images
| Activité | Écrite | Jouée de bout en bout (Node) | Vue en images |
|---|---|---|---|
| Carte vivante : épingles sur la mini-carte et la grande carte, heure, gain, progression gardée | oui | oui | non |
| Pétanque (4 vrais terrains, 5 adversaires, tirer, pointer, mesurer) | oui | oui, les 5 adversaires | demandé |
| Courses de nuit (3 en voiture, 1 en montée, 2 à vélo) | oui | circuits vérifiés seul ; course complète à revoir | non |
| Reportage photo « De Traviole » (16 commandes) | oui | oui, 9 sujets, bonne et mauvaise photo | non |
| Zou, voiture avec chauffeur (12 clients qui parlent) | oui | oui, 4 clients | non |
| Debout les colis (4 livraisons, objets fragiles) | oui | oui | non |

## Ce qui attend un résultat
- `shots/smoke/pet_*.jpg` (essai dans le navigateur, file d'attente des images) ; lot de la ferme `activites-211841` : `tools/ferme/reprend.sh activites-211841 shots/activites/f1`.
- `/tmp/act_course.log` : courses entières sur les nouveaux circuits.

## La suite, dans l'ordre
1. Regarder les images, corriger, `npm test`, puis annoncer au CHEF.
2. Bars : fléchettes, bras de fer. Salle de sport. Stand de tir (déjà fait par ARMES : il ne manque que l'épingle). Parachute depuis Fourvière et la Part-Dieu (feu vert de MOUVEMENT, mode d'emploi dans `demandes.md`, 21 h 25).
3. Dépenser et posséder : vêtements, coiffeur, tatoueur, garage, appartements, commerces inventés, banque, bourse « La Corbeille ».
4. Collections : 50 lumignons, murs peints, panoramas, traboules, plaques. Histoires vraies à vérifier une par une sur le web avant de les écrire.
5. Événements de rue : à pousser dans `jeu.histoire.rue.evenements` (12 existent chez HISTOIRE).
6. Téléphone : applis Zou, banque, bourse, De Traviole ; billets de Bajafle sur ce que le joueur vient de faire.

## Appris en route
- La zone jouable d'office s'arrête à x −1100..1000, z −2000..720 : la montée de Choulans et le tunnel de la Croix-Rousse n'y sont pas en entier. Les deux courses demandées attendent que toute la ville s'ouvre.
- Le pont Bonaparte (épingle au bout) et le quai Jean-Moulin (mur à gauche) bloquent les adversaires : les circuits les évitent.
- Sous Node, `acteur.parle` de secours se répète sans fin : passer par `A.parle`.
