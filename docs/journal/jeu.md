# Journal de l'équipe JEU

## Ce qui bloque encore la publication du centre (tenu à jour, 23 décembre, 11 h 25)
**Tout attend un seul passage dans le navigateur** (`/tmp/jeu/mob.log`, dans la file des images depuis 11 h 03, 93 étapes au doigt sur grand iPhone simulé). Sous Node tout marchait à 10 h 50 ; les essais Node sont relancés avec les retouches de 11 h (file aussi).
1. **Au doigt** : écrit en entier (marcher, courir, regarder, viser, tirer en glissant, recharger, sauter, se baisser, abri, se rendre, roue des armes, voler, conduire, sortir en roulant, talent, téléphone, carte, épreuves, scènes à passer, appareil photo, téléphone tenu droit). Reste à voir en image.
2. **Mémoire du téléphone** : l'iPhone ne lit pas le S3TC ; sans correction, l'atlas des façades prend 213 Mo au lieu de 27. Compresseur ETC écrit et mesuré (`src/coeur/etc.js`) ; à brancher par FAÇADES-3D et MONUMENTS (demande de 11 h 30). Matériaux à 256 demandés à LUMIÈRE.
3. **h00 et h01** : pilote de HISTOIRE branché dans le navigateur (`node tools/smoke.mjs --joue h00,h01`), à lancer juste après.
4. **Tir, police** : la police surgit maintenant à 65-150 m au lieu de 110-230 ; à mesurer (essai Node dans la file).
5. **Sauvegarde** : reprise corrigée (jamais dans un mur, à pied si l'on était à pied) ; essai Node et rechargement réel dans la file.

## Où on en est (23 décembre, 10 h 25)
Étapes 1 et 3 écrites et essayées sous Node ; essais dans le navigateur en cours (`/tmp/jeu/tour1.json`). Étape 2 : reste les images.
- `jeu.js` : assemblage et boucle seulement. Le reste : `joueur.js` (au volant, à pied, monter, descendre, chute d'un deux-roues), `vehicules.js` (registre, dégâts ; la casse détaillée est à VÉHICULES, objet `v.casse`), `pilotes.js` (véhicules dirigés, vraie physique), `rayon.js`, `invites.js` (touche E), `temps.js`, `obstacles.js`, `systemes.js` (équipes, `rendu` en tête), `dialogues.js`, `objets.js`, `combats.js`, `civils.js` (conducteurs éjectés, en colère, propriétaires), `sante.js` (mort, hôpital, arrestation), `loi/` (loi, témoins, forces, barrages, hélicoptère), `recit/` (moteur, verbes, scènes), `interface/` (trousse, épreuves, téléphone…), `secours/`.
- Traité ce matin : demandes de LUMIÈRE (table), HISTOIRE (touches `personnage` et `competence`, `cle` dans `parle` et `sms`, `m.tais`, lèvres du joueur, messagerie et réseaux du téléphone), BOUTIQUES (`W.salle` partout, `m.interieur` guide jusqu'à la porte, réveil à l'hôpital et en cellule), MOUVEMENT, VÉHICULES (casse, parties, identité, tirage au sort).

## Commandes
`node tools/sims/missions.mjs [ids]` (13 s), `rayon.mjs`, `recit.mjs`, `police.mjs`, `bousculade.mjs 4 240`, `circulation.mjs 40` : par `tools/verrou.sh` au-delà de 10 s. `node tools/smoke.mjs [--sim interface|trousse|marche] [--etapes fichier.json]` prend le verrou tout seul.

## Prochain pas
1. Photos de la trousse et de l'interface, vues du centre. 2. Brancher ARMES et HISTOIRE dès que leurs `systeme.js` s'assemblent, jouer h00 et h01. 3. `docs/ARCHITECTURE.md`, `docs/TESTS.md`. 4. Étape 4 : tout Lyon.

## Pièges
- **Relief par secteur** (depuis 4 h 35) : `monde.js` charge le relief fin de toute la zone jouable avant de calculer les rues (`raccorde`), sinon les rues sont barrées de faux ressauts. Étape 4 : refaire ce calcul par secteur.
- `neuf()` (vehicules.js) donne tous les champs d'un véhicule : ne pas en ajouter ailleurs. `v.casse` = objet de VÉHICULES ou null ; `v.enfonce` = tôle pliée en secours.
- `vehicules.joueur` = véhicule attaché au joueur, même descendu ; `J.vehicule` = conduit en ce moment ou null ; `J.auto` = alias du premier.
- Remettre une voiture en état (`regle`, `repare`) éteint le feu, sinon elle explose dix secondes plus tard.
- Jamais de `//` au milieu d'une longue ligne.
