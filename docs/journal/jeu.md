# Journal de l'équipe JEU

## État pour la publication (23 décembre, 17 h)
**Publiable maintenant (17 h 06).** Dernier contrôle dans le navigateur à 17 h 05 (téléphone, six rues) : 0 erreur ; h00, h01 et h02 rejouées sans image à 17 h 06 ; assemblage compressé complet, aucune équipe écartée.

**Vérifié dans le navigateur aujourd'hui, 0 erreur** (Chromium et **moteur de Safari**, téléphone et ordinateur, version compressée comprise) : démarrage (19 à 31 s sans carte graphique, 57 Mo sur téléphone) ; marcher, courir ; forcer une portière ou sortir le conducteur, conduire, descendre en roulant ; roue des armes, viser, tirer ; témoins ; police, reddition, arrestation, mort et hôpital ; **h00 et h01 du début à la fin, au rythme d'un vrai joueur** (513 et 549 s de jeu, 88 et 144 répliques) ; **page rechargée : partie reprise à l'identique** ; tout le jeu au doigt, couché et droit.
**Mémoire de l'iPhone** : 575 Mo de carte graphique mesurés sur la ferme, qui n'a pas l'ETC ; environ 405 sur l'iPhone (façades 21 au lieu de 171, monuments 3 au lieu de 24), 255 Mo côté processeur : autour de 660 Mo. Si l'iPhone ferme quand même la page, le jeu le remarque et repart allégé (`lyon-vivant`, `NIV.economie`).

**Nouveau depuis 16 h 05**
- **Rues garées** : vraies places (véhicules vus sur la photo de RUES, OpenStreetMap entre eux), 89 % remplies jusqu'à 165 m (95 sur téléphone) : 97 voitures autour de la rue Gasparin, 76 rue Mercière, 63 quai Saint-Antoine. Les files et les itinéraires passent entre elles ; carrefours et virages dégagés.
- **Passants** : 148 au niveau haut, 84 en moyenne, 34 sur téléphone l'après-midi dans une rue marchande, moins la nuit et loin des boutiques. À MOUVEMENT de les placer devant la caméra (demande de 16 h 35).
- **Police** : elle prend les sens interdits et n'abandonne plus avant d'être arrivée (panne trouvée : seule la première recherche attendait les voitures).
- Nuit noire dans l'histoire, caméra juste dans les pièces, itinéraires à pied qui coupent, invites et sous-titres qui ne se chevauchent plus, neuf deux-roues, image d'accueil.

**Reste faible** : passants groupés au loin ; sols lointains flous et pierre au soleil trop orange (LUMIÈRE) ; perrons des monuments pas encore montables ; 6 à 9 millions de triangles au niveau haut (façades lointaines) ; pic de 70 à 97 ms à la première arme en main (ARMES).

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
