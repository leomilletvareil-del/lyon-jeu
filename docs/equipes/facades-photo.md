# Équipe façades-photo : de la photo aérienne à l'immeuble du jeu

Entrée : maquettes photographiées de 2018, fiches BDNB, OpenStreetMap, plan à 10 cm, numéros de rue, relief laser. Sortie, par secteur : `public/ville/facades/s_I_J.pk` (géométrie, lecture, images lointaines) et `p_I_J.pk` (images proches). Format : `docs/IMMEUBLES.md`.

## Toute la ville : la ferme GitHub (45 minutes)
```bash
PHOTOS_DU_TRAVAIL=<numéro> NOM=ville python3 tools/ferme/facades_kit.py ville tout   # kit (100 Mo) et commande ; la clé, facultative, reprend les photos d'un travail de moins de trois jours (30 min gagnées)
N=$(tools/ferme/facades.sh envoie ville)      # branche facades/<N> : 14 machines, une par lot de blocs
tools/ferme/facades.sh recolte $N             # contrôle chaque secteur, l'installe, met à jour etat.json, teintes_ville.pkl, sommaires, efface les branches
ESSAI=2_5,5_1 NOM=essai python3 tools/ferme/facades_kit.py essai tout                 # quelques secteurs, avec planches essai_I_J.jpg dans raw/eq_photo/ferme/recu/<N>/
```
Suivi : `gh run list -R <dépôt> --workflow facades.yml`. Changer `VERSION` (`traite.py`) quand la lecture change. Dans une tuile, `co: 1` = couleurs étalonnées sur la rue ; sur une façade, `vr: 1` = complétée ou lue depuis la rue.
La boucle locale (`raw/eq_photo/boucle.sh`, relancée par `demarre.sh`) est en pause tant que le fichier `raw/eq_photo/pause` existe.

## À la main
```bash
tools/verrou.sh python3 tools/ville/sources.py              # une fois : range les sources par secteur (raw/ville/src/)
tools/verrou.sh python3 tools/ville/immeubles.py 0,1        # un bloc de 4 x 4 secteurs -> raw/ville/s_I_J.pkl (fait tout seul par la boucle)
tools/verrou.sh python3 tools/facades/ville.py 2,4          # un seul secteur (code 3 = pas fini, relancer)
python3 tools/facades/export.py 2,4                         # réassembler les paquets d'un secteur déjà lu (10 s)
python3 tools/facades/locaux.py 2,4                         # reporter les corrections de l'équipe DEVANTURES (1 s)
python3 tools/facades/photos.py 8                           # reprendre les photos d'un arrondissement
python3 tools/facades/echantillon.py 60 1                   # planches de contrôle, façades au hasard (photo, lecture, lointain, proche)
```

## La chaîne
1. **`tools/ville/immeubles.py`** : murs coplanaires réunis, partie cachée par le voisin retirée, classe rue / cour / pignon ; commerces, numéros, seuils relevés et murs peints posés sur la bonne façade ; sol du jeu au pied.
2. **`base.py`** : photo redressée. **`lumiere.py`** : rayons du mur vers l'avion dans la carte des toits = parties cachées, au demi-mètre ; arbres d'après leur couleur ; ombre portée prédite par le soleil du vol, calée au pixel.
3. **`lecture.py`** : SegFormer CMP Facade (24 px/m, OpenVINO, ONNX en secours), puis géométrie : rangs et travées, arêtes recalées sur la photo, rangs coupés par un toit voisin rétablis, travées et étages cachés déduits du pas et du nombre d'étages officiel, haut du rez-de-chaussée, bandeaux, corniche, balcons, frontons, volets.
4. **`propre.py`** : le mur propre = couleur par zone x longues lignes d'architecture (bandeaux, corniches, pilastres, descentes : 6 m ou deux étages au moins) ; ni ombre, ni tache, ni trace de fenêtre : le grain, la salissure et les encadrements viennent du moteur. **`refait.py`** : la partie cachée reprend un étage visible de la même façade.
5. **`couleurs.py`** : étalonnage quartier par quartier et orientation par orientation ; **`rue.py`** : vraie couleur de 40 000 façades, relevée entre leurs fenêtres dans les panoramas de la Métropole (chaussée prise pour neutre) : elle l'emporte sur la photo d'avion, un mur non mesuré suit son immeuble (`de_la_rue`).
   Depuis la version 10, `rue.marie()` complète aussi la photo d'avion : pose de chaque panorama recalée sur les façades bien vues (`pose_vraie`), façade redressée, superposée à la photo d'avion (`cale`, refusée si les contours ne s'accordent pas), mise à la place de ce que cachait un toit ou un arbre.
6. **`synthese.py`** : façade illisible = vraie façade voisine du même style et de la même époque (réserve de la ville : `modeles_facades.pkl`), aux bonnes dimensions, dans la teinte de l'immeuble. Marquée `syn: 1`.
7. **`traite.py`** : portes d'allée aux vrais numéros et seuils, murs-rideaux (`mr`), murs peints gardés en photo (`mp`). **`toits.py`** : toits et souches. **`export.py`** : pages d'images, identifiants des locaux, corrections.

## Pour les autres équipes
- Un local = `<immeuble>/<façade j>/<local i>`, stable. Corrections de commerces : `public/ville/devantures/locaux/l_I_J.json`, appliquées à chaque export (en tête de `locaux.py`). Écriture des paquets : `with locaux.verrou(I, J):`.
- Teintes de toute la ville pour l'horizon : `/home/claude/raw/eq_photo/teintes_ville.pkl` = `{id: {te, tt, m, st, niv}}`, complété secteur par secteur.
- `q` = part vraiment vue, `s: 1` = ouverture déduite, `syn: 1` = façade composée, `rd.dev: 1` = rez-de-chaussée invisible.

## Pièges
- Toute mesure sur des façades de blocs différents : rappeler `secteur(I, J)` avant chacune, la carte des toits est celle du dernier secteur ouvert.
- Les photos obliques ne montrent presque jamais le rez-de-chaussée des rues étroites : seules des vues de rue le diront (`raw/eq_devantures/murs/`).
- `fige.sh` change la date des fichiers : la tranche suivante recompile numba (30 s).
