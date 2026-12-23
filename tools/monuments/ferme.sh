#!/bin/bash
# Fabrique des monuments sur la ferme (une machine par groupe), puis les range ici : modèles, étapes, paquets, sommaire. Compter 6 à 12 minutes, quel que soit le nombre.
#   tools/monuments/ferme.sh <nom> <cles,groupe,1> <cles,groupe,2> …        aperçus : /tmp/v/ferme_<nom>/ap/<cle>.jpg
#   Le kit de données est sur la branche kit/monuments (kit.py, à renvoyer seulement si la liste des monuments change).
cd "$(dirname "$0")/../.."; N=$1; shift; R=/tmp/v/ferme_$N; mkdir -p $R
L=$(python3 -c "import sys,json; print(json.dumps([dict(outil='tools/monuments/ferme.mjs',args=[g],garde='shots/ferme_monuments') for g in sys.argv[1:]]))" "$@")
tools/ferme/images.sh "mon-$N" $R "$L" || exit 1
python3 tools/monuments/recolte.py $R
