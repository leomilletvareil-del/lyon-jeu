# Données de la ville

`src/city.json` est entièrement généré par `tools/build_data.py`. Pour le refaire :

```bash
# prérequis : osmium-tool (macOS : brew install osmium-tool ; Ubuntu : sudo apt install osmium-tool)
pip install -r tools/requirements.txt
npm run data:fetch    # environ 600 Mo, une seule fois
npm run data:build    # environ 15 s
```

Avec les mêmes sources, le résultat est identique octet pour octet (vérifié le 21 décembre 2026). Avec un extrait OpenStreetMap plus récent, la ville change un peu : relancer `npm test` et regarder les captures.

## Sources et licences

| Donnée | Source | Licence |
|---|---|---|
| Rues, bâtiments, arbres, lampadaires, feux, fleuves, places | OpenStreetMap, extrait Geofabrik Rhône-Alpes (dernier utilisé : 29 juin 2026) | ODbL, mention « © les contributeurs d'OpenStreetMap » |
| Relief | NASA SRTM 3″ (90 m), dalle N45 E004, miroir Hugging Face `allenai/srtm-global-void-filled` | domaine public |
| Hauteurs et altitudes du sol, 1er arrondissement | IGN BD TOPO, via `VCityTeam/UD-Sample-data` (`GeoJSON/buildings_lyon1.geojson`) | Licence Ouverte |
| Maquette 3D des Terreaux (2018) | Métropole de Lyon, CityGML, via le même dépôt | Licence Ouverte |

Zone : `4.8120,45.7480,4.8500,45.7800` (lon/lat). Projection : Lambert CC46 (EPSG:3946), origine sur la statue de Louis XIV.

**Amélioration possible** : la Métropole publie sur data.grandlyon.com une maquette CityGML de chaque arrondissement et un photomaillage 3D. Avec les fichiers des 1er, 2e, 4e et 5e arrondissements, tous les bâtiments pourraient prendre leur forme réelle comme aux Terreaux (le code de lecture CityGML existe déjà dans `build_data.py`). Ce site n'était pas joignable depuis l'espace de travail de Claude sur claude.ai : il faut les télécharger depuis l'ordinateur de Léo.

## Format de `city.json` (version 3)

Coordonnées en décimètres entiers, y vers le nord (le jeu inverse : z = −y).

| Clé | Contenu |
|---|---|
| `bb`, `bbx` | zone jouable et zone de sol étendue `[xmin, ymin, xmax, ymax]` |
| `grid` | relief : pas `g` (m), `nx`, `nz`, hauteurs `h` en dm (lignes vers le sud), classes de sol `c` (chaîne : 0 sol, 1 place, 2 vert, 3 bois) |
| `ground` | sol plat (polygones), `land` : toute la terre ferme (pour les quais et le masque eau) |
| `b` | bâtiments `[hauteur, type, anneaux, retrait du toit, drapeaux]` |
| `p` | volumes OSM `[hauteur, hauteur min, type, anneaux, toit pointu, hauteur du toit]` |
| `m` | monuments `[code, x, y, angle, longueur, largeur, hauteur, nom]` |
| `real` | maquette CityGML : `{n: nom, p: sommets xyz, r: triangles de toit, w: triangles de mur}` |
| `a` | surfaces plates `[type (0 place, 1 vert, 2 bassin), nom, anneaux]` ; `na` : places nommées |
| `e` | tronçons `[type de voie, nom, sens unique, voies, largeur, pont, nœud a, nœud b, points]` ; `nodes` : nœuds |
| `trees`, `lamps`, `signals` | points `[x, y, x, y, …]` |
| `pois` | lieux nommés `[nom, x, y, nature, surface]` |
| `names` | table des noms (les autres clés y renvoient par indice) |

Type de bâtiment : 0 courant, 1 lieu de culte, 2 public ou monumental, 3 commerce ou bureau, 4 petit bâtiment.
Drapeaux : bits 0-1 quartier (0 Presqu'île, 1 rive droite de la Saône, 2 rive gauche du Rhône), 4 volumes OSM, 8 monument dessiné à part, 16 maquette réelle.
Type de voie : 0 voie rapide, 1 principale, 2 secondaire, 3 tertiaire, 4 non classée, 5 résidentielle, 6 zone de rencontre, 7 service, 8 piétonne, 9 passerelle.
Codes de monument : 1 église, 2 Saint-Nizier, 3 cathédrale Saint-Jean, 4 basilique de Fourvière, 5 Saint-Bruno, 7 chapelle de l'Hôtel-Dieu, 10 Grand Hôtel-Dieu, 11 Palais de Justice, 20 tour métallique, 21 fontaine Bartholdi, 22 fontaine des Jacobins, 23 Gros Caillou, 24 théâtre gallo-romain, 25 Odéon, 26 clocher de la Charité.
