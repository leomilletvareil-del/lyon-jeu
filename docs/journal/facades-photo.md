# Journal de l'équipe FAÇADES-PHOTO

**Pour reprendre** : `cd /home/claude/raw/eq_photo && nohup setsid ./boucle.sh >> boucle.log 2>&1 &` : le centre (30 secteurs, le plus vu d'abord) puis toute la ville, tout seul ; une seconde boucle s'arrête d'elle-même. État : `eq_photo/etat.json` (par secteur : version, secondes de processeur, Mo). Après toute modification validée des outils : `./fige.sh` (la boucle travaille sur la copie figée `eq_photo/chaine/`).

## 24 décembre, 7 h 35 : pour reprendre
1. **Récolter la ville en version 12** : `tools/ferme/facades.sh recolte ville-071556` (essai regardé, bon ; à 7 h 32 un lot en route, treize en file). Secteur 2_4 déjà installé en version 12, le reste est en version 11, et 41 secteurs lointains de l'est et du sud en version 9.
2. Contrôler comme `eq_photo/qual/controle11.py` (volumes sans murs, immeubles disparus, pages d'images), puis regarder dans le jeu une rue du centre, la Part-Dieu (6_3) et Villeurbanne (8_2).
3. Refaire le comptage **sur les mêmes 60 façades** : `tools/verrou.sh python3 tools/facades/echantillon.py 60 @/home/claude/raw/eq_photo/pl/tirage60.json /home/claude/raw/eq_photo/pl/v12`, comparer à 15 / 26 / 19 et l'écrire dans `docs/EXACTITUDE.md`. Les photos du 3e, d'une partie du 4e et du 8e sont effacées : `python3 tools/facades/photos.py 3` les reprend.
4. Relancer l'horizon : `tools/verrou.sh --fond python3 tools/kit-facades/volumes.py horizon`.
La boucle locale reste en pause (`raw/eq_photo/pause`).

## 24 décembre, 6 h 50
- **En ligne : version 11 réparée** (publiée à 6 h 32). Cinq des six immeubles manquants du centre remis à 2 h 38 (`eq_photo/qual/remet6.py`, puis `greffe.py`) ; le sixième, 69382AK50, est une fiche vide de la maquette.
- **Version 12 partie : `ville-071556`** (toute la ville) et l'essai `essai12b-064134` (2_4, 8_2, 6_3). **Ne récolter la ville qu'après avoir regardé les planches de l'essai** (`tools/ferme/facades.sh recolte ville-071556`). `ville-021523` et `essai12-020955` sont abandonnés (erreur dans `prepare_vues` : aucune façade complétée depuis la rue ; annulé par moi à 2 h 40).
- **Murs sales : corrigés à la source** (`propre._detail`, `_longues`) : l'image proche ne garde que la couleur, les zones de matière et les longues lignes (6 m, ou deux étages, d'accord sur les trois quarts de leur longueur). Avant, un trait de 75 cm suffisait : halos de fenêtres, bords d'ombre et fenêtres mal lues devenaient des taches et des arcs fantômes, que le moteur creusait encore. Comparer : `eq_photo/qual/avap.py`.
- Volumes du laser : chaque mur est orienté d'après le toit qu'il porte (`immeubles.oriente`) ; marques `hors` (commune voisine) et `mo` (monument) prises en compte ; un immeuble « refait » ancien (avant 2016, écart de moins de 8 m) garde sa photo.

## 24 décembre, 2 h 30
**Où en est-on**
- **Version 11 récoltée, puis réparée sur place** : mon contrôle a trouvé 4 858 volumes du laser sans murs (toits flottants) et 96 immeubles « refaits » retirés sans remplaçant. `eq_photo/qual/repare11.py` retire ces volumes et remet les immeubles (images reprises de la version 9) ; 41 secteurs lointains sont remis en version 9. Contrôle : `eq_photo/qual/controle11.py`.
- **Version 12 partie sur la ferme : `ville-021523`** (223 secteurs) et l'essai `essai12-020955` (2_3, 6_3, 8_2, 0_8, avec planches `essai_I_J.jpg`). Récolte : `tools/ferme/facades.sh recolte ville-021523`, **après avoir regardé les planches de l'essai**.
- Version 12 : volumes du laser avec leurs murs (retournés dans `immeubles.py`), un immeuble « refait » ne part que si un volume neuf couvre sa place, plus de fenêtres inventées sur les murs aveugles (lot `mur`), fenêtres soudées sur deux étages séparées quand une travée voisine sert de repère, bureaux tout en verre en mur-rideau, image proche des monuments (`mo`), `rd.tm` = couleur mesurée du mur au rez-de-chaussée, immeubles neufs lus dans les vues de rue d'après mars 2023, 25 227 panoramas accordés par DEVANTURES.
- Garde-fous ajoutés à la récolte : un secteur dont plus de 4 % des immeubles n'ont aucun mur, ou qui perd plus de 2 % de ses immeubles, est refusé.
**Leçon** : regarder un secteur contenant les données nouvelles AVANT d'envoyer toute la ville, et compter les murs, pas seulement les immeubles.
**Comptage honnête (version 9, 60 façades au hasard) : 15 réussies, 26 moyennes, 19 ratées** (`docs/EXACTITUDE.md`, planches `eq_photo/pl/v9_0..3.jpg`). À refaire sur les mêmes façades avec la version 12.
**Reste faible** : façades cachées des rues étroites, immeubles récents complexes (balcons, bardages colorés), fenêtres soudées sans travée voisine, couleurs vives un peu affadies.

## 23 décembre, 21 h
**Fait**
- 20 h 30 : **toute la ville récoltée et posée en version 9** : 223 secteurs, 24 503 immeubles, `s_*` 101 Mo + `p_*` 42 Mo, aucun refusé. 40 263 façades ont leur couleur mesurée depuis la rue. Chef prévenu (« ville posée »).
- Horizon relancé avec les vraies teintes des neuf arrondissements (`eq_photo/horizon.log`).
**En cours : version 10, les vues de la rue dans la lecture** (`rue.py`, `marie()`) : là où un toit ou un arbre cache le mur à l'avion (48 415 façades, liste `besoins.json` faite par `facades_kit.py`), la façade est redressée depuis un panorama de la Métropole et prend la place de la partie cachée. La pose de chaque panorama est d'abord recalée sur les façades bien vues d'avion (`pose_vraie` : écart typique 1 à 2 m, deux caps sur vingt-quatre à l'envers). Vus ainsi : vrais premiers étages, vraies vitrines, vraies portes.
- **Partis sur la ferme, à récolter (dans n'importe quel ordre, ils se complètent) : `centre-213956`** (les 30 secteurs du centre) **et `ville-214505`** (les 193 autres), tous deux en version 11 : vues de rue du relevé en voiture partout, panoramas à pied accordés par DEVANTURES au centre (`poses_accord.npz` : `python3 tools/facades/rue.py accordes` après une nouvelle récolte de leur part), immeubles neufs et communes voisines du LASER (7 857 volumes). `tools/ferme/facades.sh recolte <nom>`, puis planches de contrôle du centre dans `raw/eq_photo/ferme/recu/centre-213956/essai_I_J.jpg`. (`ville-211336` et `essai2-211630` : annulés, dépassés.)
- Essai `essai-205114` (secteurs 2_5, 2_3, 5_1, 9_9) : part bien lue 2_5 49 -> 68 %, 2_3 41 -> 58 %, 5_1 -> 90 %, 9_9 -> 89 %. Les photos des maquettes sont reprises du travail 51373185637 (trois jours de garde, mêmes lots) : `PHOTOS_DU_TRAVAIL=51373185637 NOM=ville tools/ferme/facades_kit.py ville tout`, puis `facades.sh envoie ville`.
**Prochain pas** : juger les planches, envoyer toute la ville en version 10 avant 22 h 15, récolter ; comptage sur 60 façades (`echantillon.py 60 1`, planches `eq_photo/pl/v9_*.jpg`).
**La boucle locale est en pause** (`raw/eq_photo/pause`) : tout passe par la ferme.

## 23 décembre, 16 h 50 : TOUTE LA VILLE EST PARTIE SUR LA FERME
**Envoi : `ville-164512`** (branche `facades/ville-164512`, version 9, 14 lots, 223 secteurs, centre compris). **Pour récolter, même après un arrêt du serveur : `tools/ferme/facades.sh recolte ville-164512`** (contrôle chaque secteur, installe, refait les sommaires, efface les deux branches). État du travail : `gh run list -R leomilletvareil-del/lyon-jeu --workflow facades.yml`.
**Fait depuis 11 h**
- Centre complet (30 secteurs) à 11 h 33. Arrêt de la boucle à 11 h 35 : ma faute (fonction `perime` effacée en changeant l'ordre), corrigée.
- Ferme : `tools/ferme/facades.sh` (prepare, envoie, recolte, essai), `facades_kit.py`, `facades.py`, `facades_recolte.py`, `.github/workflows/facades.yml`. Essai du bloc 1,0 : 15 secteurs sur 15, 2 687 immeubles en 11 minutes de calcul (plus 15 min de téléchargement des photos à la Métropole).
- **Version 9 : couleurs étalonnées sur la rue** (`rue.py` : panoramas de la Métropole, placés à 10-30 cm ; couleur du mur entre les fenêtres, chaussée prise pour neutre). Mesuré sur 880 façades : mes murs étaient deux fois trop jaunes (log B/V -0,29 au lieu de -0,14), le rouge était juste. Chaque façade mesurée prend sa vraie couleur, les autres suivent leur immeuble. Champ `co: 1` dans chaque tuile des paquets étalonnés.
- Version 9 : portes d'allée posées d'après une preuve (entrée relevée, seuil, porte vue), sinon en bout de façade et plus au milieu des boutiques ; façades dont un ou deux étages dépassent des toits lues au lieu d'être composées.

**Prochain pas** : récolter ; comptage honnête sur 60 façades (`echantillon.py 60 1`) et mesure dans `docs/EXACTITUDE.md` ; prévenir FAÇADES-3D d'enlever sa correction de teinte pour les tuiles `co: 1`.

## 23 décembre, 11 h
**Fait**
- Boucle prioritaire (le chef l'a passée devant tout) : un secteur du centre toutes les 2 à 3 minutes. Centre en version 7 : 1_1 1_2 1_5 2_0 2_1 2_5 3_1 3_2 3_3 3_4 3_5 (et 1_0 en cours). Restent 3_0, 0_*, 4_*, puis les anciens 1_3 1_4 2_2 2_3 2_4 ; tout repasse ensuite en version 8.
- Version 8 (figée 10 h 57) : rangs coupés par un toit voisin rétablis, travées entières cachées par un voisin ajoutées, une baie par travée au rez-de-chaussée d'habitation, façades modèles triées (`exemplaire` : une fenêtre par case, vitres nettes, mur uni) et plus d'étage écrasé dans les façades composées.
- Souches, lucarnes et édicules du LASER pris à l'export (`ch`, `lu`, `ed`). Immeubles neufs et démolis (`raw/laser/neufs/`) : prévus dans `tools/ville/immeubles.py` ; la boucle réassemble les blocs quand le laser livre, et ne refait que les immeubles changés (`signature`).
- `tools/facades/locaux.py --sol I,J` : remet le pied des façades au relief du moment (4 s) ; la boucle le fait seule en fin de ville quand `relief/r_I_J.pk` est plus récent que le paquet.
- Quand tout est fini, la boucle veille (un passage toutes les dix minutes) au lieu de s'arrêter.

**Prochain pas** : comptage honnête sur 60 façades quand le centre est en version 8, à reporter dans `docs/EXACTITUDE.md` ; vues de rue redressées de DEVANTURES (`raw/eq_devantures/murs/`) pour les étages « partiel » et « synthèse » ; `volumes.py horizon` quand un arrondissement est fini.

**Pièges**
- Un bloc assemblé avant le relief a des sols faux (`sol` = pied du mur + 0,3) : effacer `raw/ville/blocs/fait_A_B.json`, la boucle le refait. Fait pour 0,0 et 2,2.
- Mesures sur plusieurs blocs : rappeler `secteur(I, J)` avant chaque façade (la carte des toits est celle du dernier secteur ouvert).

## 23 décembre, 10 h 25
**Fait**
- Version 6 de la chaîne (`tools/facades/`) : `propre.py` = mur propre (couleur par zone × détails bornés ; ni tache ni trace de fenêtre), `couleurs.py` = étalonnage des couleurs par quartier et orientation, `harmonise()` (synthese.py), portes d'allée aux vrais numéros et seuils (`portes_vraies`), murs peints gardés en photo (`mp`), réserve de façades modèles, réseau réécrit (`cmp3.onnx`, mêmes résultats), photos à la demande (`photos.py`).
- Temps : 0,5 s de processeur par immeuble du centre (1,5 s avant) ; 0,27 s dans le 8e.
- Toute la ville : `tools/ville/sources.py` (fait), `tools/ville/immeubles.py A,B` (blocs de 2 km ; faits : 0,0 et 2,2 ; les autres se font tout seuls), `tools/ville/relief.py` (sol du jeu : relief laser par secteur).
- 2_3 en version 6 (s 1,48 Mo, p 0,76 Mo). 1_3, 1_4, 2_2, 2_4 encore en version 5.

**En cours** : boucle de fond (attend son tour dans la file).

**Prochain pas** : regarder 2_3 dans le jeu assemblé ; balcons modernes et murs-rideaux (demandés par FAÇADES-3D : clé `mr`, 7e champ de `li`) ; comptage honnête sur 60 façades ; `teintes_ville.pkl` -> horizon.

**Pièges**
- Changer `VERSION` (traite.py) refait tout ; `seg/` (sorties du réseau du centre) reste valable tant que la géométrie ne bouge pas.
- `fige.sh` change la date des fichiers : la première tranche recompile numba (30 s).
