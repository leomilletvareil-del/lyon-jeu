# Journal de l'équipe monuments

## 23 décembre, 10 h 20 (reprise après la coupure de 4 h 32)
**En place dans le jeu** : nouveau moteur `src/monuments/` (`index.js`, `matieres.js`, `reserve.js`, `lecture.js`, `ouvrier.js`, `collisions.js`, `fontaines.js`). Trois niveaux (loin `loin.pk`, moyen `s_I_J.pk`, près `<cle>.glb`), décodage hors du fil principal, volumes de collision. 21 monuments au nouveau format.
**En cours** : `nohup setsid tools/monuments/lot.sh >> /tmp/v/lot.log 2>&1 &` fabrique la liste `/home/claude/raw/eq_monuments/a_faire.txt` (ponts d'abord, puis Beaux-Arts, Bourse, Ainay, gare Saint-Paul, postes, mairies) et range tout. Aperçu de chaque fabrication : `/tmp/v/ap_<cle>.jpg` (points de vue : `tools/monuments/vues.json`).
**Ensuite** : Fourvière dans le vrai jeu, au plus haut niveau ; théâtres romains (laser 2023 à 0,5 m : `tools/laser/dalles.py`, `fenetre()`) ; relecture à hauteur d'homme ; puis tout Lyon (`importe_gml.py` a tout converti, `remplace.json` donne les bâtiments ordinaires remplacés).
**Règles** : un seul calcul de l'équipe à la fois, `flock /tmp/mon_equipe node tools/photo.mjs …` ; `lot.sh` prend ce verrou tout seul.
**Pièges** : `pip install embreex` après un changement de machine (occlusion vingt fois plus rapide) ; `planche.py <cle>` = toutes les façades quadrillées avec leur numéro ; `monuments.json` n'est réécrit que s'il ne perd rien.
