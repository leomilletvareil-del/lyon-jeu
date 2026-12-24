#!/bin/bash
# Reprend tout de suite les images d'un lancement de la ferme, lot par lot, sans attendre la fin ni passer par git, un dossier par lot : tools/rendu/recolte.sh <nom complet, ex. lumiere-205010> <dossier> [lots, ex. "0 1 2"]
cd "$(dirname "$0")/../.."; D=$(python3 -c "import json; print(json.load(open('package.json'))['repository']['depot'])"); ID=$(gh api "repos/$D/actions/runs?branch=images/$1&per_page=1" --jq '.workflow_runs[0].id'); mkdir -p "$2"
gh api "repos/$D/actions/runs/$ID/jobs?per_page=30" --jq '.jobs[] | select(.name != "plan") | [.status,(.conclusion // "-"),.name[0:70]] | @tsv'
gh api "repos/$D/actions/runs/$ID/artifacts?per_page=30" --jq '.artifacts[] | [.id,.name] | @tsv' | while read a n; do k=${n#lot-}; [ -n "$3" ] && ! echo " $3 " | grep -q " $k " && continue; gh api "repos/$D/actions/artifacts/$a/zip" > /tmp/lum_$a.zip 2>/dev/null && mkdir -p "$2/$k" && unzip -qo /tmp/lum_$a.zip -d "$2/$k" && echo "lot $k reçu"; rm -f /tmp/lum_$a.zip; done
