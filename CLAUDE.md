# Lyon entre deux collines

Monde ouvert réaliste dans le vrai Lyon, dans l'esprit des grands jeux d'action en monde ouvert : à pied, en voiture, armes, police, histoire à missions, commerces. Three.js 0.188 (WebGL2), JavaScript sans framework, données de la ville fabriquées en Python. Tourne entièrement dans le navigateur, hébergé gratuitement sur un Worker Cloudflare (fichiers statiques).

## Contraintes du propriétaire (Léo)
- **Entièrement gratuit** : outils, données, hébergement. Aucune clé d'API, aucun compte pour jouer.
- **Exactitude** : immeubles, commerces (nom, place, devanture), rues, arbres, mobilier, monuments sont les vrais. Règles et mesures : `docs/EXACTITUDE.md`. Un lieu inventé ne prend jamais la place d'un vrai commerce.
- **Réalisme** du rendu et des mouvements, et **fluidité** : trois niveaux, `haute` (portable récent avec une bonne puce graphique, 60 images/s), `moyenne`, `legere` (téléphone).
- **Français** partout : interface, textes, commentaires, messages d'enregistrement.
- Il n'est pas développeur : lui expliquer simplement ce qui a changé et comment le voir dans le jeu, sans jargon.

## Règles de contenu
Tout ce que permet le genre (vols de voitures, fusillades, police, braquages de lieux inventés) est permis, avec ces limites : aucun enfant dans le jeu ; pas de contenu sexuel, ni torture, ni démembrement ; pas de violence scénarisée dans un lieu de culte, une école ou un hôpital ; aucune personne, marque, organisation ou affaire criminelle réelle ; aucun mode d'emploi du monde réel. Les vrais commerces sont un décor ou un lieu d'achat, jamais une cible. Le nom d'un autre jeu n'apparaît jamais dans le jeu. Crédits et licences obligatoires (`docs/credits/`, écran Sources).

## Commandes
```bash
npm install
npm run donnees       # la ville et les modèles (branche « donnees » du dépôt) dans public/
npm run dev           # http://localhost:8000, reconstruit et recharge à chaque modification
npm run build         # dist/ prêt pour Cloudflare, vérifie les limites de l'offre gratuite
npm test              # démarre le jeu dans un navigateur sans écran ; captures dans shots/smoke/
node tools/smoke.mjs --joue h00,h01                         # joue des missions de bout en bout
node tools/photo.mjs lab/jeu.js bellecour,jacobins --n 3    # images du vrai jeu -> shots/
tools/ferme/images.sh essai shots/essai '[{"vues":"bellecour"},{"fumee":["--mobile","--iphone","--q","legere"]}]'   # la même chose sur les machines gratuites de GitHub
```
Chaque modification : `npm test` finit par « OK : aucune erreur » ; un changement visuel se juge en images ; un changement de règles se joue. La vitesse mesurée ici ne veut rien dire (pas de carte graphique).

## Où trouver quoi
| Dossier | Contenu |
|---|---|
| `src/jeu/` | assemblage, boucle, joueur, police, missions, interface, téléphone, sauvegarde |
| `src/coeur/`, `src/core/` | bus d'événements, entités, file de téléchargement, relief, paquets `.pk`, constantes |
| `src/facades/`, `src/sol/`, `src/boutiques/`, `src/interieurs/`, `src/monuments/` | la ville |
| `src/gens/`, `src/armes/`, `src/vehicules/`, `src/histoire/` | personnages et mouvements, combat, véhicules, récit |
| `src/rendu/` | ciel, lumière, effets, traitement d'image |
| `tools/<équipe>/` | fabrication des données de chaque domaine ; `tools/ferme/` et `.github/workflows/` : calculs sur GitHub |
| `docs/equipes/<équipe>.md` | la référence de chaque domaine ; `docs/journal/` : où en est chacun |

À lire avant de coder : `docs/CONTRAT.md` et `docs/CONTRAT2.md` (interfaces communes), puis la fiche du domaine touché. `docs/VISION.md` décrit le jeu visé, `docs/histoire/` le récit, `docs/IMMEUBLES.md` le format des immeubles.

## Conventions
- Mètres ; x = est, y = haut, z = sud ; origine : statue de Louis XIV, place Bellecour. EPSG:3946 : x = X − 1842511,1137 ; z = −(Y − 5174721,0176) ; y = altitude NGF − 168.
- La ville se charge par secteurs de 512 m (`<dossier>/<préfixe>_I_J.pk`, indices négatifs permis), jamais tout d'un coup : moins de 45 Mo avant de jouer, moins de 8 Mo par secteur.
- Calcul lourd dans un ouvrier (`src/<équipe>/ouvrier*.js`), travail étalé par la file de tâches de `src/coeur/flux.js` ; géométrie fusionnée ou répétée par instances, jamais un objet par élément.
- `localStorage` toujours dans `try/catch` ; garder la compatibilité des sauvegardes.
- `public/ville` et `public/assets` ne sont pas dans `main` : ils viennent de la branche `donnees` (un seul commit, remplacé par `tools/publication/pousse.sh`).
