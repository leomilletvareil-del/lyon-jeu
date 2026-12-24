#!/bin/bash
# Après les récoltes en cours : axes et bornes, silhouettes d'arbres, sommaire, mesures, contrôle des rues barrées. Survit à l'arrêt des équipes.
#   nohup setsid tools/ferme/sol_suite.sh sol/ponts-… sol/ville-… > /tmp/sol_suite.log 2>&1 &
cd "$(dirname "$0")/../.."
for B in "$@"; do echo "$(date +%H:%M:%S) j'attends $B"; while pgrep -f "sol_recolte.sh $B" > /dev/null; do sleep 30; done; done
echo "$(date +%H:%M:%S) récoltes finies"; python3 -W ignore tools/sol/files_libres.py --ecrit | tail -3 | cut -c1-300
python3 -W ignore tools/sol/arbres_secteur.py --loin | tail -1; python3 tools/index_ville.py > /dev/null; python3 -W ignore tools/sol/exactitude.py --ecrit | tail -1
node tools/sol/rues_libres.mjs --sortie /tmp/rues_barrees.json --n 60 | grep -v "\[jeu\]"; echo "$(date +%H:%M:%S) suite finie"
