# Équipe LASER : relief de toute la ville, arbres, toits, immeubles nouveaux

Repère du jeu partout : x est, z sud, y = altitude NGF - 168. Secteurs de 512 m, 258 au relief fin (`commun.fins()` : les 9 arrondissements et 120 m autour), du centre vers les bords.

## Tout relancer
Les calculs partent sur les machines gratuites de GitHub (`.github/workflows/laser.yml`, `tools/ferme/laser_*.py`) :
```bash
tools/ferme/laser.sh envoie ville tout                 # relief, arbres, hauteurs, toits, neufs des 258 secteurs : 15 min de calcul ; écrit le nom de la branche
tools/ferme/laser.sh envoie neufs --etapes=neufs tout  # une seule étape ; ou une liste de secteurs : 6_3 -1_1
tools/ferme/laser.sh recolte calcul-laser-ville-HHMMSS # attend, range dans raw/laser/ (rien n'est publié)
tools/laser/finit.sh                                   # relief : ponts manquants, recalage sur les points levés, raccords, publication, tunnels, contrôle (journal : raw/laser/finit.log)
python3 tools/laser/dessous.py                         # ouvrages d'art à la bonne hauteur, dans relief/essai/ (3 min) ; --zone=x0,z0,x1,z1 : un coin de ville, pour essayer
node tools/laser/roues.mjs --relief /home/claude/raw/laser/relief/essai/pk     # 991 km de rues suivies avec le lecteur du jeu : marches de plus de 30 cm (sans --relief : le relief en service)
python3 tools/laser/dessous.py --pose                  # installe l'essai ; puis controle.mjs, tunnels.py, structures.py, et la liste des secteurs à RUES (relief/essai/dessous.json)
```
Certaines machines de GitHub ne joignent pas le serveur de la Métropole : leur lot s'arrête tout de suite, renvoyer ses secteurs. Un lot fini se récupère sans attendre les autres : `gh run download <id> -n lot-<n>`.
Ici, sans la ferme : `tools/laser/boucle.sh` (deux boucles légères), `python3 tools/laser/relief.py --secteurs="5,2 -2,1"`.

## Ce qui est livré
| Fichier | Contenu |
|---|---|
| `public/ville/relief/loin.pk` | 16 m, ville et 3,2 km autour (monts d'Or, Miribel, plaine), `ech` 0,02 |
| `public/ville/relief/r_I_J.pk` | 2 m : `h`, `p` (ponts), `t` `k` (trottoirs : au centre ceux de RUES ; ailleurs quand `eq_rues/tk/I_J.npz` existe) ; meta `version`, `eau` (niveau principal), `eaux` [[nom, y]] |
| `public/ville/relief/etat.json` | version et source de chaque secteur : 1 = modèle 2018 calé sur les points levés, **2 = laser, définitif** |
| `public/ville/relief/eaux.json` | plans d'eau : `[{ nom, genre: rhone·saone·port·lac·bassin, y, contour, trous }]` |
| `public/ville/relief/tunnels.json` | tunnels et trémies, voir plus bas |
| `raw/laser/relief/r_I_J.npz` | 1 m, pour les outils : `h`, `p` (NaN = pas de pont), `eau` (niveau ou NaN), `src`, `x0`, `z0` ; lecture : `lecteur.py` |
| `raw/laser/arbres/I_J.npz` | un arbre par ligne : `x, z, y, h, r, hb, esp, src, dx, dz` ; `bu` buissons (x, z, y, h, r) ; `ha` haies (x0, z0, x1, z1, largeur, hauteur, y) ; essences dans `arbres/especes.json`. RUES publie la couche du jeu |
| `raw/laser/haut/I_J.npz` | `d` uint8 (1024, 1024) : hauteur au-dessus du sol, 0,5 m, unité 0,1 m |
| `raw/laser/toits/I_J.json` | par immeuble (`BUILDINGID`) : `dy` correction de hauteur, `ch` souches (format de facades-3d.md), `lu` lucarnes, `ed` édicules, `demoli`, `refait` |
| `raw/laser/neufs/I_J.pkl` | immeubles construits depuis 2018, même forme que les maquettes lues par `tools/ville/gml.py` ; `I_J.json` : liste lisible (`hors: 1` = commune voisine, `mo` = monument) et identifiants à retirer ; `neufs/liste.json` : ceux de Lyon, du plus haut au plus bas |
| `raw/laser/structures.json` | ponts, viaducs, passerelles : nom, genre, contour, altitude du tablier, hauteur libre (`structures.py`) |
| `raw/laser/dalles/*.npz` | le laser 2023 réduit (3 à 5 Mo par dalle de 500 m), assez riche pour tout refaire sans retélécharger : `dalles.fenetre(x0, z0, cote)` |

## Conventions du relief
- `h` = sol à ciel ouvert, au niveau de la **chaussée prolongée sous les trottoirs** (la marche `t`, `k` s'ajoute). Dans l'eau, `h` = niveau de l'eau. Sous un pont, `h` = la rue ou l'eau qui passe dessous. Tout ce qui est couvert par la terre ou par une rue est dans `tunnels.json`, jamais dans `h` (y compris les rues `covered=yes` d'OpenStreetMap : quais couverts sous l'échangeur de Perrache).
- Saône, Rhône, darse, port Édouard-Herriot : -6,00 partout (162,00 NGF, retenue de Pierre-Bénite ; mesuré à ± 0,3 m selon le débit). Lac de la Tête d'Or : -3,28.
- Centre (x -1280 à 1152, z -2176 à 896) : valeurs de l'équipe RUES, au bit près ; le raccord se fait au-dehors, sur 32 m.

## Tunnels
`{ tunnels: [{ cle, nom, genre: route·doux·metro·tram·train·funiculaire·desaffecte, voie, largeur, hauteur, sens (1 : dans l'ordre de l'axe, 0 : double), axe: [[x, z, y], …], bouts: [portail·suite·fond, …], vitesse?, voies?, pietons?, velos?, pente }], portails: [{ x, z, y, cap, famille }] }`
`y` = chaussée ou rail. Un personnage ou un véhicule est dans un tunnel s'il y est entré par un portail : ensuite, tant qu'il est à moins de `largeur / 2` de l'axe et sous `y + hauteur`, son sol est l'`y` interpolé le long de l'axe, pas `hAt`. `suite` : le tunnel continue dans un autre qui a le même bout. Métro : profondeur estimée aux stations (`PROFONDEUR`, `STATION` dans `tunnels.py`), tout le reste est calculé.

## La chaîne
1. `tin.py`, `ept.py`, `fond.py` (modèle 2018, laser 2018 grossier), `pcrs.py`, `points.py` (5 millions de points levés), `osm.py`, `eaux.py` : préparation, faite une fois.
2. `relief.py` : `calcule2` = médianes à 0,5 m du laser 2023 (20 points au sol par m²), ses trous bouchés par celui de 2018 (`sol2018.py`, 4 par m²), moins la hauteur des trottoirs (`marche`), recalées sur les points levés, eau aplanie, rues prolongées sous les ponts, tabliers (classe 10 du laser, maquettes en secours), raccord au centre. Puis `ouvrages.py` (ponts que le laser n'a pas classés, points aberrants des tabliers, culées, creux et bosses de moins de 16 m qui couperaient une rue ; contrôle de 1 180 km de rues dans `raw/laser/controle_rues.json`), `couture.py --recale` (dernier recalage sur les points levés, bords identiques entre voisins), `publie.py` (les 24 secteurs pleins du centre appartiennent à RUES : jamais réécrits), `node tools/laser/controle.mjs` (relit tout avec le lecteur du jeu, 29 repères géodésiques).
   `dessous.py` (après `finit.sh`, hors du centre) : le laser classe « sol » le ballast et beaucoup de tabliers, et mêle au bord des ponts des points du dessus et du dessous. Pour chaque pont d'OpenStreetMap (804), le tablier est refait le long de son axe : à chaque mètre, les niveaux mesurés dans la largeur, puis le chemin le plus régulier d'une terre ferme à l'autre (`chemin`, il peut enjamber un trou de mesure). La rue, la voie ferrée ou la promenade qui passe dessous retrouve son niveau, en ligne droite entre ses deux sorties, si elle montait de plus de 90 cm avec plus de 2,20 m de hauteur libre. Les originaux sont dans `relief/avant_dessous/`, l'outil repart toujours d'eux.
3. `dalles.py` : laser 2023, une dalle à la fois sur le disque (7 s de processeur et 450 Mo pour 20 millions de points). `suite.py` : `arbres.py`, `toits.py`, `neufs.py` pour chaque secteur dont les dalles sont là. `batis.py` range les maquettes par secteur.
4. `arbres.py` : hauteur de végétation à 0,5 m, graines = pieds connus (inventaire, plan à 10 cm) puis sommets, partage par ligne d'eau, bas de couronne par l'histogramme vertical, essence des voisins de même taille quand elle est inconnue.
