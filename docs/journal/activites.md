# Activités et économie : journal

La référence (comment ça marche, comment ajouter une activité) est dans `docs/equipes/activites.md`. Ici : où j'en suis.

## 24 décembre, 2 h 30 : première vague au complet, jouée dans la vraie page sur la ferme
| Activité | Sans image (Node) | Dans la page, au clavier | Au doigt |
|---|---|---|---|
| Pétanque | 5 adversaires | vue et jouée en local (`shots/smoke/pet_*.jpg`) ; partie entière en cours | en cours |
| Courses | 6 circuits jusqu'à l'arrivée | en cours | en cours |
| Reportage photo | 9 sujets, bonne et mauvaise photo | commande, viseur, cadrage vus ; verdict en cours | en cours |
| Zou | 4 clients | en cours (portée élargie au volant) | en cours |
| Colis | oui | oui (`shots/activites/c/c_colis_*`) | en cours |
| La Fonte (tapis, barre, sac) | oui | oui (`c_sport_*`), puis vrai tapis et vrai sac ajoutés | en cours |
| Tenues, barbier | oui | oui (`c_style_*`) | en cours |
| Commerces, logements | oui, ravitaillement et défense compris | oui (`c_biens_*`) | en cours |
| Stands de tir | faits par ARMES, épingles posées | | |
| Lumignons, Carnet de Lyon | oui | en cours | |
| 19 événements de rue | joués un par un avec les vrais personnages (`tools/activites/film.sh rue`) | | |
| Téléphone : Sorties, Zou, De Traviole, Affaires ; ragots de Bajafle | | en cours | |

Série en cours sur la ferme : `activites-022634` (8 lots) : `tools/ferme/reprend.sh activites-022634 shots/activites/e`.

## La suite, dans l'ordre
1. Lire la série ci-dessus, corriger, annoncer au CHEF.
2. Bars : fléchettes et bras de fer (points `flechettes`, `bras_de_fer` des trois bars). Parachute depuis Fourvière (feu vert de MOUVEMENT, mode d'emploi dans `demandes.md`, 21 h 25).
3. Garage : peinture et améliorations ; tatoueur ; banque ; bourse satirique « La Corbeille ».
4. Murs peints et panoramas de plus dans le Carnet (positions relevées dans OpenStreetMap : Bibliothèque de la Cité -99, -899 ; Tony Tollet -354, -1177 ; Route de la Soie -867, -1586 ; Cour des Loges -281, -794 ; histoires à vérifier).
5. Courses de Choulans et du tunnel de la Croix-Rousse quand toute la ville s'ouvrira.

## Appris en route
- La zone jouable d'office s'arrête à x -1100..1000, z -2000..720.
- Le pont Bonaparte (épingle au bout) et le quai Jean-Moulin (mur à gauche) bloquent les adversaires : les circuits les évitent. Un point de passage au milieu d'une rue créait un demi-tour : `tracer.js` les enlève.
- `tools/smoke.mjs` et `tools/photo.mjs` prennent la file d'attente eux-mêmes : ne jamais les lancer derrière `tools/verrou.sh`, ils s'attendraient sans fin et bloqueraient tout le monde.
- Une faute ne se voyait qu'avec l'image (`this.main`, propriété et méthode du même nom) : passer chaque nouvelle activité par `tools/activites/film.sh` avant la ferme.
- Sous Node, `acteur.parle` de secours se répète sans fin : passer par `A.parle`.
