#!/bin/bash
# Refabrique les véhicules demandés (ou tous) : dessin et occlusion (Python, fabrique.py), puis niveaux de détail et compression (Node), par lot.sh.
# Consigne du chef : les fabrications passent par la file de fond, un modèle à la fois ; les petits (deux-roues, bateaux… : 6 s et 0,4 Go) se font tout de suite, un par un.
#   tools/vehicules/tout.sh [compacte moto …]        python3 tools/vehicules/fabrique.py liste : tous les noms
cd "$(dirname "$0")/../.."; T=(${@:-$(python3 tools/vehicules/fabrique.py liste)}); LOURDS=" $(python3 tools/vehicules/fabrique.py lourds) "
for n in "${T[@]}"; do if [[ "$LOURDS" != *" $n "* ]]; then nice -n 10 tools/vehicules/lot.sh $n; fi; done
for n in "${T[@]}"; do if [[ "$LOURDS" == *" $n "* ]]; then tools/verrou.sh --fond tools/vehicules/lot.sh $n; fi; done; echo TOUT_FINI
