#!/bin/bash
# Récupère des résultats déjà calculés par la ferme (après un arrêt du serveur, par exemple).
#   tools/ferme/reprend.sh <nom complet, ex. recette-164138> <dossier de sortie> [autre nom, autre dossier…]
# Cherche d'abord la branche resultats/<nom>, sinon les images gardées un jour par GitHub avec l'envoi images/<nom>.
cd "$(dirname "$0")/../.."; exec 8>/tmp/lyon-ferme-git; D=$(python3 -c "import json; print(json.load(open('package.json'))['repository']['depot'])")
while [ -n "$1" ]; do N=$1; S=$2; shift 2
  if gh api "repos/$D/git/ref/heads/resultats/$N" >/dev/null 2>&1; then flock 8; git fetch -q origin "+refs/heads/resultats/$N:refs/ferme/$N" && { mkdir -p "$S"; git archive "refs/ferme/$N" | tar -x -C "$S"; echo "$(date +%H:%M:%S) reçu dans $S : $(git ls-tree --name-only "refs/ferme/$N" | wc -l) fichiers"; git update-ref -d "refs/ferme/$N"; }; flock -u 8; continue; fi
  id=$(gh api "repos/$D/actions/runs?branch=images/$N&per_page=1" --jq '.workflow_runs[0].id // empty' 2>/dev/null); [ -n "$id" ] || { echo "$N : introuvable"; continue; }
  t=$(mktemp -d /tmp/ferme-r-XXXX); gh run download "$id" -R "$D" -D "$t" >/dev/null 2>&1; n=0; mkdir -p "$S"; for d in "$t"/lot-*; do [ -d "$d" ] && cp -r "$d"/. "$S"/ && n=$((n+1)); done; rm -rf "$t"; echo "$(date +%H:%M:%S) reçu dans $S : $n lot(s) fini(s) de $N"
done
