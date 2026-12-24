# Journal de l'équipe RUES

## 23 décembre, 4 h 10 (deuxième équipe)
**Constat** : le centre d'avant (30 secteurs, chaîne `surfaces.py` -> `classes.py` -> `maillage.py`) est complet et marche. Je refais la chaîne sur le plan officiel, secteur par secteur, pour toute la ville ; l'ancienne reste en place tant que la nouvelle n'est pas meilleure.

**Nouvelle chaîne** (`tools/sol/`)
| Étape | Commande | Sortie |
|---|---|---|
| plan topographique officiel lu une fois | `pcrs.py 1 2 … 9` (1 min par arrondissement, 1er par WFS) | `raw/eq_rues/pcrs/a<n>.npz` |
| tout rangé par secteur | `sources.py osm bati pcrs couches` (1 min chacun) | `raw/eq_rues/src/*_I_J.*`, `secteurs.json` (234 secteurs, du centre vers les bords) |
| photo 2023 à 5 cm | `ortho5.py centre` ou `I_J …` (20 s par dalle, 30 Mo) | `raw/eq_rues/ortho/*.jpg` (à effacer après usage) |
| plan exact d'un secteur | `plan.py [--image] I_J` (30 à 60 s) | `raw/eq_rues/plan/I_J.pkl` |
| véhicules sur la photo | `autos.py` (réseau YOLO11-OBB, outil) | sert à écarter les voitures des marquages |

**Pièges** : les polygones de `plan.py` viennent de `polygonize` ; toujours `grid_size=.01` dans les unions. Altitude 0 dans le PCRS = inconnue : les vraies altitudes sont dans les points levés (`leve`, un point par sommet). Les cercles `habe` de thème 3 (0,3 à 0,5 m) sont des potelets et des bornes. `affe / affp` : nature 1 avaloir, 2 coffret, 3 regard, 4 bouche à clé, 5 incendie, 6 poteau de feu ou de réseau, 7 candélabre.

**Prochain pas** : marquages lus sur la photo (`peinture.py`), nouveau maillage par secteur (matière du sol à moi, carte de teinte), puis mobilier et arbres par secteur.

## 23 décembre, 11 h 20
**État** : la nouvelle chaîne est complète et tourne de bout en bout sur un secteur (2_3, quai Saint-Antoine et Jacobins). Le calcul des 30 secteurs du centre est lancé dans la place réservée par le chef.

| Fait depuis 4 h 10 | Où |
|---|---|
| marquages relevés sur la photo 2023 : lignes, passages complétés, BUS, vélos, flèches, même à l'ombre ; véhicules et reflets écartés | `peinture.py`, `autos.py` |
| nouveau maillage du sol, cartes de teinte, de creux, de feuilles mortes et de matières ; murets et garde-corps exportés | `tuiles.py`, `trottoir_secteur.py`, `litiere.py` |
| mobilier et arbres par secteur, chacun avec sa source comptée | `mobilier_secteur.py`, `arbres_secteur.py`, `exactitude.py` |
| réseau à pied, vraies places de stationnement (véhicules vus), arrêts | `pietons_secteur.py`, `src/sol/pietons.js` |
| 22 modèles d'arbres, 6 modèles de mobilier de plus (grands mâts de Bellecour compris), panneaux de zone | `arbres2.py`, `modeles.py`, `panneaux.py` |
| fond lointain et eau de toute la ville | `loin.py`, `src/sol/loin.js` (24 blocs faits) |
| moteur : sol, mobilier, végétation par secteur, libération complète | `src/{sol,mobilier,vegetation}/ville.js` |
| bascule automatique quand les 30 secteurs existent ; `?rues=2` pour essayer avant | `src/sol/bascule.js` |
| Rhône et Saône entiers, aussi dans l'ancien sol (plus d'aplat blanc à l'est) | `src/sol/index.js` |

**Commandes** : `nohup setsid tools/sol/atelier.sh fond &` et `… court &` (files `raw/eq_rues/liste_fond`, `liste_court` ; `raw/eq_rues/VILLE` = options de `ville_entiere.py` ; arrêt : `raw/eq_rues/STOP`). Suivi : `tail raw/eq_rues/log/atelier.log`, état des secteurs dans `raw/eq_rues/etat.json`.

**Pas encore vu** : aucune image du nouveau moteur (file des images longue). **Prochain pas** : regarder 2_3, corriger, puis `tuiles mobilier arbres pietons` sur les 30 secteurs, prévenir LASER pour `t` et `k`, bascule.

## 23 décembre, 17 h
**État** : toute la ville (234 secteurs) est partie sur la ferme à 16 h 56 (`sol/ville-164721`). Neuf secteurs du centre sont faits dans la nouvelle version. Rien n'est basculé.

| Fait depuis 15 h 15 | Où |
|---|---|
| ferme du sol : kit serré (190 Mo pour la ville), réserve, un seul envoi à la fois ; panne du premier essai corrigée (murs de moins d'un millimètre) | `tools/ferme/sol.sh`, `sol_kit.py`, `sol_lot.py`, `plan.seg` |
| moteur : un seul lot par matière pour toutes les tuiles ; 69 appels de dessin aux Jacobins, tout compris, au lieu de 144 | `src/sol/lots.js`, `ville.js`, `src/mobilier/ville.js` |
| haies posées en exemplaires : 2 s de calcul et 25 Mo de moins par secteur boisé | `src/vegetation/ville.js` |
| cartes de teinte et fond lointain calculés dans l'ouvrier ; secteurs montés par petits morceaux | `ouvrier_v2.js`, `decode_v2.js` |
| bornes et potelets d'après leur taille au plan, ceux qui ne sont plus sur la photo de 2023 sont retirés ; clous des passages écartés | `mobilier_secteur.py`, `modeles.py` |
| pavés de granit sciés aux teintes mêlées, dalles teintées une à une, rangs en travers de la rue | `matieres.py` |
| bassins fermés (parois et contremarches), dalles des places posées dans le sens lu sur la photo | `tuiles.py` |

**Mesurer sans navigateur** : `node tools/sol/moteur.mjs` (appels de dessin et triangles par vue) et `--trajet " x0,z0,x1,z1,m/s"` (fuites, arrêts). Vues aux places exactes des vraies photos de `shots/compare/` : `lab/rues.js`, vues `v_<nom>`.

**Pas encore dans l'envoi de la ville** : la reconnaissance des trottoirs en pierre claire (`tuiles.pierre`, version 8). À refaire pour le centre ensuite.

**Bloque la bascule** : les couches `t` et `k` du relief publié (dossier de LASER). Outil prêt et essayé sur une copie, `tools/sol/tk_relief.py` ; accord demandé au chef.

**Au retour de la ferme** : `python3 tools/ferme/sol_range.py <dossier>` si `sol.sh` a été coupé (résultats sur la branche `resultats/sol-ville-164721`), puis essai `rues=2`, puis `bascule_0_0.json`.

## 23 décembre, 21 h 45
**État** : le nouveau sol est **en service depuis 21 h 12** (199 secteurs sur 234, `t` et `k` du relief posés, originaux dans `raw/eq_rues/relief_avant/`). Retour en arrière : `tools/sol/bascule.sh retour`.

| Fait depuis 17 h | Où |
|---|---|
| ville `sol/ville-164721` rangée (192 secteurs sur 210) ; pannes corrigées : topologie, secteur sans immeuble, garde-fou de 15 min | `solide.py`, `plan.py`, `ville_entiere.py` |
| récolte par lots, au fil de l'eau, sans git | `tools/ferme/sol_recolte.sh` |
| tunnels et trémies : intérieur maillé, terrain percé aux bouches, lignes, lampes, `sol.hauteur` jusque dans le tunnel | `souterrains.py`, `src/sol/tunnels.js` |
| la rue d'un pont continue jusqu'au tablier ; murets, parapets et garde-corps ne barrent plus une rue ni l'entrée d'un pont | `plan.abords`, `tuiles.Passages` |
| sol assombri (0,84), feuillage plus clair, bornes et piliers des Terreaux | `matiere.js`, `src/vegetation/ville.js`, `mobilier_secteur.py` |

**Envois en cours** : `sol/centre-211508` (30 secteurs du centre) ; puis un envoi « centre et manquants » (les 30, plus les 35 secteurs sans sol) ; puis **toute la ville** dès que LASER a publié son relief définitif : `tools/ferme/sol_attend.sh` le guette en fond, envoie et range tout seul (`/tmp/sol_attend.log`, `/tmp/sol_ville2.log`).

**Après une coupure** : `ps aux | grep sol_` ; si `sol_attend.sh` ne tourne plus, le relancer (`nohup setsid tools/ferme/sol_attend.sh > /tmp/sol_attend.log 2>&1 &`) ; pour un envoi déjà parti, `tools/ferme/sol_recolte.sh sol/<nom-heure>` reprend la récolte où elle en était. Rien ne se perd : les lots restent chez GitHub.
**Ensuite** : images des six lieux et des tunnels, « publiable » au chef, `arbres_secteur.py --loin`, `index_ville.py`, `exactitude.py --ecrit`, ménage (anciens `s_*.pk`, `arbres.pk`, `mobilier.pk`, `raw/eq_rues/ortho/`).

## 24 décembre, 2 h 40
**État** : le centre est en ligne depuis 1 h 24. Toute la ville est repartie sur la ferme avec le relief définitif de LASER : `sol/ponts-020655` (centre, 34 secteurs) et `sol/ville-023056` (210 secteurs). Récoltes et suite automatiques : `/tmp/recolte_ponts.log`, `/tmp/recolte_ville.log`, `/tmp/sol_suite.log`.

| Fait cette nuit | Où |
|---|---|
| **rues barrées** : contrôle au calcul de toutes les files sur le sol dessiné (179 endroits au centre au départ) ; le tablier rejoint la terre, la rue monte jusqu'à lui, les ressauts sont remis en pente douce, les rampes descendent jusqu'aux bouches de tunnel | `rues_libres.mjs`, `tuiles.jonctions`, `tuiles.rubans` |
| murs, murets et clôtures en travers d'une rue ouverts ; garde-corps sans dents de scie | `tuiles.Passages`, `niveaux`, `lisse` |
| axes écartés des vrais mâts, bornes en pleine file ôtées (136 gênes au centre, il en reste 5) | `files_libres.mjs`, `files_libres.py` |
| faux tunnels écartés (traboules, porches, dessous de ponts), voûte et lignes droites | `souterrains.py` |
| dalles des Terreaux (une place claire est en pierre), pierre moins blanche au soleil, reflets de bordure pris pour de la peinture | `tuiles.pierre`, `matiere.js`, `tuiles.marques` |
| feuilles qui fondent près de la caméra, ombres de feuillage éclaircies au loin, secteur du joueur chargé d'abord | `src/vegetation/ville.js`, `src/sol/ville.js` |
| envoi de toute la ville en deux minutes, sans refaire le kit | `tools/ferme/sol_vite.sh` |
| lots bloqués trois heures : une demande de photo aérienne sans limite de temps ; un lot qui n'a pas sa photo échoue et se relance ailleurs | `ortho5.py`, `sol_lot.py`, `sol_recolte.sh` |

**Après une coupure** : `tools/ferme/sol_recolte.sh sol/ponts-020655`, `tools/ferme/sol_recolte.sh sol/ville-023056`, puis `tools/ferme/sol_suite.sh sol/ponts-020655 sol/ville-023056` (rien ne se perd chez GitHub pendant un jour). Lire ensuite `/tmp/rues_barrees.json`.
**Reste** : échangeur de Perrache et montée de Choulans à revoir après la récolte ; JEU doit refaire `reseau.pk` ; fente d'un demi-mètre aux bouches de tunnel (corrigée dans `souterrains.py` après l'envoi) ; ménage des anciens fichiers.

## 24 décembre, 7 h 25
**État** : les 17 lots finis de `sol/ville-023056` sont installés ; toute la ville est repartie avec le code corrigé : `sol/reprise-073213` (54 secteurs : le centre, les trois lots échoués, huit secteurs refusés) et `sol/reste-073224` (180 secteurs). Récoltes et suite en fond (`/tmp/recolte_reprise.log`, `/tmp/recolte_reste.log`, `/tmp/sol_suite.log`). **Après une coupure** (les travaux de fond ne survivent pas à un redémarrage du serveur) : `tools/ferme/sol_recolte.sh sol/reprise-073213`, `tools/ferme/sol_recolte.sh sol/reste-073224`, puis `tools/ferme/sol_suite.sh sol/reprise-073213 sol/reste-073224`.

| Corrigé ce matin | Où |
|---|---|
| paquets illisibles (NaN) : deux secteurs du centre, huit ailleurs ; cause corrigée, contrôle à la récolte | `tuiles.rubans`, `sol_range.py` |
| fausses dalles au-dessus des quais et des rues du dessous, de part et d'autre des ponts : le raccord ne suit plus que la rue du pont et celles qui s'y accrochent ; la rampe s'éteint en talus | `tuiles.jonctions` |
| une rue passe-t-elle sur le pont ou dessous : décidé rue par rue | `tuiles.rubans` |
| crête des quais lissée (triangles gris devant le mur, face au palais de justice) ; altitude lue sur le plat derrière le bord | `tuiles.assemble`, `zsol` |
| garde-corps des ponts : ceux des modèles sont laissés à MONUMENTS, les autres montent sur le tablier (ils étaient au ras de l'eau) | `tuiles.clotures`, `niveaux` |
| perrons de MONUMENTS respectés | `tuiles.perrons` |
| « BUS » relus un par un sur la photo, neuf fausses lectures ôtées | `peinture.py`, `shots/rues/bus_photo_aerienne.jpg` |
| feuilles trop proches : elles disparaissent entières | `src/vegetation/ville.js` |
| **rails du tramway et du train**, chacun levé au plan à 10 cm, et traverses sur le ballast | `tuiles.marques` |

**Mesures** : `rues_libres.mjs --ville` : 1 306 km de files, 1 287 endroits barrés avant cette passe (dont 540 rues qui sortent simplement de la carte). Les pires : échangeur de Perrache (`2_6`, plusieurs tabliers l'un sur l'autre, qu'une seule couche de tablier ne sait pas dire), périphérique nord, boulevard des Hespérides (le relief y prend un tablier pour le sol).
