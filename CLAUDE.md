# Lyon entre deux collines

Jeu de conduite en monde ouvert dans le centre de Lyon (Presqu'île, Vieux Lyon, Fourvière, Croix-Rousse), qui tourne dans le navigateur. Le propriétaire, Léo, l'appelle « GTA Lyon ». Three.js 0.170, JavaScript sans framework, données de la ville générées en Python.

## Contraintes du propriétaire

- **Entièrement gratuit** : outils, données et hébergement. Aucun service payant, aucune clé d'API, aucun compte nécessaire pour jouer.
- **Ordinateur peu puissant** : garder les trois niveaux de qualité (`QUALITY` dans `src/main.js`) et la résolution dynamique. Budget de rendu au départ (mesuré par `npm test`) : environ 320 000 triangles et 235 appels de dessin en qualité `med`, 230 000 et 170 en `low`. Tout ajout visuel doit rester dans ce budget ou être réservé à `high`.
- **Un seul fichier autonome** : `dist/index.html` embarque le code et `src/city.json`. Aucune requête réseau pendant le jeu.
- **Français** partout : interface, textes du jeu, commentaires, messages de commit.
- **Pas de « GTA »** ni d'élément de Rockstar dans le jeu, pas de marque réelle sur les véhicules. Les piétons s'écartent et ne peuvent pas être percutés : choix assumé, ne pas le changer sans demande explicite.
- **Crédits** obligatoires dans le menu (déjà présents dans `index.template.html`) : OpenStreetMap (ODbL), IGN BD TOPO, NASA SRTM, Métropole de Lyon.
- Léo est étudiant en photographie, pas développeur : lui expliquer en français simple ce qui a changé et comment le voir dans le jeu, sans jargon.

## Commandes

```bash
npm install
npx playwright install chromium   # une fois, pour les tests
npm run dev                       # http://localhost:8000, reconstruit et recharge à chaque modification
npm run build                     # produit dist/index.html (environ 2,9 Mo)
npm test                          # démarre le jeu dans Chromium sans écran, captures dans shots/
npm run test:missions             # joue chaque mission en pilote automatique
node tools/smoke.mjs --sim relief # conduite en pente, circulation et police sur la colline
node tools/smoke.mjs --quality high|low   --mobile   --steps etapes.json   (voir docs/TESTS.md)
npm run data:fetch && npm run data:build  # régénère src/city.json (voir docs/DONNEES.md)
```

## Vérifier chaque modification

1. `npm test` doit se terminer par « OK : aucune erreur ».
2. Missions, argent, garage, GPS, police modifiés : `npm run test:missions`. Relief, collisions, véhicules : `--sim relief`.
3. Changement visuel : regarder les captures `shots/*.png` (se placer avec `__game.tp` ou `__game.view`, voir plus bas) et comparer le nombre de triangles affiché par le test avec le budget.
4. Les images par seconde mesurées dans le Chromium de test ne veulent rien dire (rendu logiciel, sans carte graphique). Ne jamais conclure sur la fluidité à partir d'elles : demander à Léo le nombre affiché en haut à droite du jeu.

## Architecture

Détail par module : `docs/ARCHITECTURE.md`.

| Fichier | Rôle |
|---|---|
| `src/main.js` | Démarrage, boucle de jeu, caméra, ambiances et cycle jour/nuit, audio, interface, commandes clavier/tactile/manette, fenêtres Missions et Garage, API `window.__game` |
| `src/world.js` | Construit la ville depuis `city.json` : relief, sol, eau, rues, feux, bâtiments, arbres, lampadaires ; collisions (`SegHash`) ; altitude `W.hAt(x, z)` |
| `src/monuments.js` | Modèles dédiés des monuments (outil `Kit`) |
| `src/textures.js` | Textures dessinées en canvas (façades, toits, sol) |
| `src/car.js` | Géométries des véhicules, voiture du joueur (`Player`, physique) |
| `src/traffic.js` | Circulation, feux, police et poursuite |
| `src/peds.js` | Piétons |
| `src/game.js` | GPS (`Nav`), voitures à vendre (`CARS`), missions, dégâts, garages, primes (`Game`), fumée |
| `src/hud.js` | Mini-carte, nom de la rue, liste des destinations |
| `src/city.json` | Données générées par `tools/build_data.py`. **Ne pas éditer à la main.** |
| `index.template.html` | HTML et CSS de l'interface ; le code est injecté à la place de `/*__BUNDLE__*/` |

## Conventions

- **Unités et repère** : mètres dans le jeu ; `city.json` en décimètres entiers (`U = 0.1`). x = est, z = sud (z = −nord), y = haut. Origine : statue de Louis XIV, place Bellecour. Cap `h` : 0 vers +z, calculé avec `Math.atan2(dx, dz)`.
- **Relief** : tout objet posé au sol prend son altitude avec `W.hAt(x, z)` (0 sur la partie plate).
- **Performances** : fusionner la géométrie statique avec `MB` (`src/util.js`) par zones de 300 m, enregistrées dans `W.cull` pour le masquage par distance. Objets répétés : `InstancedMesh`. Jamais un `Mesh` par objet.
- **Hasard** : `rng(graine)` de `util.js` pour tout ce qui construit la ville, afin qu'elle soit identique à chaque partie.
- **Sauvegarde** : `localStorage` clés `lyon-sauvegarde` (argent, voitures, couleur, records, lieux découverts) et `lyon-qualite`, toujours dans `try/catch`. Garder la compatibilité avec les sauvegardes existantes.
- Nouveau texte affiché : en français, phrases courtes, guillemets « », espace avant `: ; ! ?`.

## API de débogage

Disponible dans la console du navigateur et dans les tests (`page.evaluate`) :

- `__game.tp(x, z, cap)` téléporte la voiture ; `__game.view(cx, cy, cz, lx, ly, lz)` caméra libre, `__game.view()` pour revenir.
- `__game.setPreset(0..4)` ambiance (heure dorée, jour, nuit, pluie, cycle) ; `__game.setCam(0..2)` ; `__game.setWanted(0..3)`.
- `__game.game.start('taxi' | 'livraison' | 'fuite')`, `__game.game.start('course', 'presquile' | 'fourviere' | 'pentes' | 'quais')`.
- `__game.dests` lieux nommés, `__game.mons` monuments, `__game.W` monde, `__game.renderer.info.render` triangles et appels.

Repères utiles (x, z), centres des places : Bellecour (0, 20) ; Terreaux (90, −1080) ; esplanade de Fourvière (−745, −525) ; place de la Croix-Rousse (−45, −1890). Point de départ de la voiture : rue au nord de Bellecour, vers (20, −118).

## Historique, limites, pistes

`docs/HISTORIQUE.md` : ce qu'apporte chaque prototype, limites connues et prochaines étapes souhaitées par Léo.
