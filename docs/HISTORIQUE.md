# Historique et suite

Projet commencé le 14 novembre 2026 dans une conversation Claude (projet « GTA Lyon »), passé dans Claude Code le 21 décembre 2026. Version jouable publiée : https://claude.ai/artifact/SmBbtwkgYrsU9XfCf7aVW7 (prototype 4).

## Choix de départ

- Navigateur et Three.js plutôt qu'Unreal Engine : l'ordinateur de Léo est peu puissant et tout doit être gratuit.
- Pas de Google Photorealistic 3D Tiles ni de Cesium ion (comptes, quotas, rendu médiocre au niveau de la rue).
- Données ouvertes : OpenStreetMap, SRTM, IGN BD TOPO, CityGML de la Métropole.

## Prototypes

1. **Presqu'île à plat** : rues, immeubles, arbres et lampadaires réels, voiture, circulation, quatre ambiances, mini-carte, destinations.
2. **Ville vivante** : toits en pente, façades par quartier, eau animée, ciel, véhicules variés, 544 feux respectés, piétons, police à trois niveaux, sauvegarde, grande carte, klaxon, manette.
3. **Relief et monuments** : zone de 2,1 × 2,7 km (7 774 bâtiments, 2 873 tronçons, 9 065 arbres, 721 feux) ; Fourvière à 113 m et Croix-Rousse à 67 m au-dessus de la Presqu'île ; maquette réelle des Terreaux ; modèles dédiés (basilique de Fourvière, tour métallique, cathédrale Saint-Jean, Hôtel-Dieu, Palais de Justice, Saint-Nizier, Saint-Bruno, clocher de la Charité, fontaines, Gros Caillou, passerelles) ; 20 églises en forme d'église ; façades monumentales ; toits en tuiles.
4. **Le jeu** : GPS par les rues ; missions taxi, livraison express, contre-la-montre (4 circuits, médailles, records), fuite ; état de la voiture, panne, 5 garages, 4 voitures à acheter, 8 couleurs ; boost, primes de dérapage et de frôlement, 41 lieux à découvrir ; bruitages.

## Limites connues

- Les missions n'ont été jouées qu'en pilote automatique : difficulté et gains à régler d'après les parties de Léo.
- Fluidité jamais mesurée sur un vrai ordinateur.
- Relief à 90 m de précision : collines plus arrondies qu'en vrai, ni escaliers ni murs de soutènement.
- Hors Terreaux, monuments construits d'après leurs proportions, pas relevés. Façades dessinées, pas photographiées.
- Pas de tunnels (Croix-Rousse, Fourvière) ni de funiculaires.
- On ne peut pas sortir de la voiture ; pas de missions scénarisées avec personnages ; pas de dégâts visibles sur la carrosserie.

## Pistes, par ordre de priorité

1. Retour de Léo : images par seconde en qualité Équilibrée, ressenti de conduite, difficulté et gains des missions.
2. Maquettes CityGML des 1er, 2e, 4e et 5e arrondissements depuis data.grandlyon.com (à télécharger par Léo) pour donner à tous les bâtiments leur forme réelle.
3. Photos de façades et de sols prises par Léo (il est photographe) pour les lieux principaux.
4. Sortir de la voiture et marcher, missions scénarisées, dégâts visibles.
5. Escaliers, murs de soutènement, tunnels, funiculaires.
6. Hébergement gratuit du jeu (par exemple Cloudflare Pages ou GitHub Pages) si Léo veut le partager hors de claude.ai.
