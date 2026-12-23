#!/bin/bash
# Récupère des résultats déjà calculés par la ferme (après un arrêt du serveur, par exemple).
#   tools/ferme/reprend.sh <nom complet, ex. recette-164138> <dossier de sortie> [autre nom, autre dossier…]
cd "$(dirname "$0")/../.."; exec 8>/tmp/lyon-ferme-git
while [ -n "$1" ]; do N=$1; S=$2; shift 2; flock 8; git fetch -q origin "+refs/heads/resultats/$N:refs/ferme/$N" && { mkdir -p "$S"; git archive "refs/ferme/$N" | tar -x -C "$S"; echo "$(date +%H:%M:%S) reçu dans $S : $(git ls-tree --name-only "refs/ferme/$N" | wc -l) fichiers"; git update-ref -d "refs/ferme/$N"; } || echo "$N : introuvable"; flock -u 8; done
