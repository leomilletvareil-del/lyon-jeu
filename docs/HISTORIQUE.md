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

5. **Version 5, reprise complète** (22 et 23 décembre 2026) : tout est refait par une quinzaine d'équipes. Vrais immeubles de la maquette de la Métropole (24 503 bâtiments des neuf arrondissements, façades lues sur photos, couleurs étalonnées sur les vues de rue), sol d'après le plan topographique officiel et la photo 2023, relief au laser, arbres et mobilier relevés, commerces du jour (OpenStreetMap, registre des entreprises, vues de rue), monuments d'après la maquette, personnages, parc de véhicules, armes, police, histoire en trois actes, téléphone, intérieurs. Mis en ligne le 23 décembre 2026 sur Cloudflare, à partir de GitHub.

## Où en est le jeu

L'état de chaque domaine est dans `docs/journal/<équipe>.md`, la mesure de l'exactitude dans `docs/EXACTITUDE.md`. Les limites et les pistes des prototypes 1 à 4 ne valent plus.
