# Exactitude : la règle de Léo (23 décembre, 10 h 15)

> « Je veux aussi l'exactitude des éléments, y compris des commerces. Je veux que chaque commerce soit le vrai commerce qui se trouve à cet endroit en réalité. Avec le même nom, la même devanture au maximum, etc. »

Elle vaut pour **toutes les équipes** et passe avant la fantaisie : un Lyonnais doit reconnaître sa rue, sa boulangerie, son arrêt de bus, l'arbre devant chez lui.

## Les cinq règles
1. **Vrai d'abord.** Tout élément visible (commerce, immeuble, porte, arbre, banc, lampadaire, potelet, arrêt, feu, plaque de rue, statue, fontaine, terrasse, sens de circulation) vient d'une source officielle ou relevée (Métropole, OpenStreetMap, registre des entreprises, photos). On n'invente que ce qu'aucune source ne donne.
2. **À sa place.** Position de la source au plus près ; pas de décalage « pour faire joli ». Si le vrai et le jeu s'opposent, c'est la règle du jeu qui s'adapte.
3. **À jour.** Entre deux sources, la plus récente gagne. Un commerce fermé en 2026 est un local vide (rideau baissé, vitrine blanchie), pas l'enseigne de 2018.
4. **Rien d'inventé à la place d'un vrai.** Les lieux du jeu (armurerie, garages, planques, commerces de l'histoire) ont un nom inventé et s'installent seulement là où il n'y a pas de commerce réel : local relevé vide, étage, cour, sous-sol, entrepôt, péniche. Un vrai commerce garde son nom, son métier, ses horaires ; on peut y entrer et acheter, il n'est ni braqué ni moqué dans une mission.
5. **On le dit.** Chaque équipe tient à jour sa ligne dans le tableau : ce qui est vrai, ce qui est déduit, ce qui est inventé, et le taux mesuré.

## Tableau (à remplir par chaque équipe, une ligne par type d'élément)
| Équipe | Élément | Source | Vrai / déduit / inventé | Mesure |
|---|---|---|---|---|
| CHEF | Commerces nommés des 6 premiers secteurs du centre | OpenStreetMap | vrai (nom, métier, position) | 1 673 sur 1 830 posés à moins de 25 m (91 %) |
| CHEF | Dessin des devantures | photos aériennes 2018, style par métier | déduit | à remplacer par les photos de rue |
| FAÇADES-PHOTO | Immeubles : volumes, étages, fenêtres, balcons, couleurs des murs | maquettes et photos aériennes 2018 de la Métropole | vrai là où la photo montre le mur ; parties cachées déduites des étages visibles (clé `q` = part vraiment vue) ; murs invisibles composés d'après une façade voisine (`syn: 1`) | à remplir quand le centre est fini |
| FAÇADES-PHOTO | Portes d'allée et numéros | numéros de voirie de la Métropole, seuils du plan à 10 cm | vrai (position à 0,5 m près) | 443 numéros et 392 seuils dans le seul secteur 2_3 |
| FAÇADES-PHOTO | Murs peints | OpenStreetMap et photos 2018 | vrai (la photo elle-même) | 112 fresques nommées à Lyon |
| FAÇADES-3D | Volumes et toits de tout Lyon (24 492 immeubles) | maquettes 2018 de la Métropole ; laser 2023 pour les immeubles neufs ou disparus | vrai | 100 % des immeubles des maquettes ; corrections de 2023 appliquées au fil des dalles laser |
| FAÇADES-3D | Souches de cheminées, lucarnes, édicules | laser 2023 (équipe LASER) ; sinon ombre sur la photo ; sinon placées sur les faîtages | vrai / déduit | souches mesurées sur 350 immeubles sur 376 dans le secteur 2_3 |
| FAÇADES-3D | Façades des secteurs que la photo n'a pas encore atteints | volume, année, étages et couleur réels ; percements composés selon le style | déduit, remplacé dès que la photo arrive | voir `gen: 1` |
| FAÇADES-3D | Communes voisines à l'horizon (Villeurbanne, Caluire…) | emprises BDNB, hauteurs BD TOPO | emprise et hauteur vraies, toit et couleur déduits | environ 11 100 immeubles |
| FAÇADES-3D | Menuiseries, ferronneries, volets quand la photo ne les montre pas ; linge, plantes, rideaux, silhouettes, guirlandes de décembre | style lyonnais de l'époque de l'immeuble | inventé | aucun élément nominatif |
| BOUTIQUES | Nom, métier, place des commerces de rue | lots de FAÇADES-PHOTO (OpenStreetMap), puis registre DEVANTURES | vrai | un lieu inventé ne peut plus couvrir un commerce nommé (garde-fou dans `ouvrier.js`) |
| BOUTIQUES | Horaires, rideau, lumière | OpenStreetMap (`opening_hours`) ; heures habituelles du métier à défaut | vrai / déduit | 9 105 commerces de Lyon avec horaires relevés, 1 % illisibles |
| BOUTIQUES | Forme, couleurs, store, vitrine | style de l'immeuble et métier, couleur de la photo de 2018 ; relevé `dv` dès qu'il existe | déduit | mesures lues, pas encore livrées |
| INTÉRIEURS | 64 lieux où l'on entre | locaux vides, étages, cours, sous-sols, entrepôts | inventé (nom, intérieur), adresse réelle | 0 sur un commerce nommé d'OpenStreetMap ; 18 déplacés le 23 décembre |
| LUMIÈRE | Soleil, lune, étoiles | calcul astronomique (Lyon, 28 août, heure légale) | vrai (place minute par minute) | midi solaire à 13 h 41, soleil au plus haut à 53,3° |
| LUMIÈRE | Montagnes à l'horizon | sommets d'OpenStreetMap, Terre ronde et réfraction | vrai pour les sommets, déduit entre deux sommets | Mont Blanc à 158,2 km, azimut 86,35°, 1,01° au-dessus de l'horizon |
| LUMIÈRE | Lampadaires vus de loin, la nuit | mobilier du jeu (RUES) au centre, OpenStreetMap ailleurs | vrai là où ils sont relevés ; supposés tous les 30 m dans les rues sans relevé | 18 918 lampadaires relevés dans la zone |
| LUMIÈRE | Circulation lointaine, la nuit | rues et sens de circulation d'OpenStreetMap | inventé (véhicules), vrai (axes et sens) | décor, au-delà de 450 m |

## Images et signes
- Une photo de rue sous licence ouverte peut servir de texture telle quelle. On ne redessine jamais un logo : sans photo utilisable, le nom s'écrit en lettres simples.
- Jamais un visage, une plaque d'immatriculation ou une personne reconnaissable dans une texture : on retire les passants et les voitures (plusieurs prises de vue du même mur), sinon on n'utilise pas la zone.