#!/bin/bash
# Images sur les machines gratuites de GitHub : rapides et sans charger notre petit serveur. Rend la main quand les images sont là.
#   tools/ferme/images.sh <nom> <dossier de sortie> '<lots JSON>'      un lot = une machine = une ouverture de page
#   ex. : tools/ferme/images.sh tour shots/tour '[{"vues":"bellecour,republique"},{"vues":"jacobins,terreaux","t":"1600x900"},{"page":"lab/voitures.js","vues":"avant,nuit"}]'
# Envoie l'état actuel du dossier (même non enregistré) sur une branche temporaire ; ne touche ni à la branche courante ni à l'index.
set -e; cd "$(dirname "$0")/../.."; NOM="$1-$(date +%H%M%S)"; SORTIE="$2"; LOTS="$3"; [ -n "$LOTS" ] || { sed -n 2,5p "$0"; exit 2; }
git remote get-url origin >/dev/null 2>&1 || { echo "pas encore de dépôt GitHub"; exit 3; }
echo "$LOTS" | python3 -c 'import sys,json; json.load(sys.stdin)'
I=$(mktemp -u /tmp/ferme-idx-XXXX); export GIT_INDEX_FILE=$I; cp .git/index $I 2>/dev/null || git read-tree HEAD; git add -A . 2>/dev/null; git add -f -- public/ville public/assets; git ls-files | grep -E '\.(tmp|t|neuf)$|~$' | xargs -r git rm -q --cached; B=$(echo "$LOTS" | git hash-object -w --stdin); git update-index --add --cacheinfo 100644,$B,tools/ferme/commande.json
T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree $T -p HEAD -m "images : $NOM"); rm -f $I; unset GIT_INDEX_FILE
git push -q origin "$C:refs/heads/images/$NOM"; echo "envoyé : $NOM"
for k in $(seq 1 180); do sleep 10; if git fetch -q origin "refs/heads/resultats/$NOM" 2>/dev/null; then mkdir -p "$SORTIE"; git archive FETCH_HEAD | tar -x -C "$SORTIE"; echo "reçu dans $SORTIE : $(git ls-tree --name-only FETCH_HEAD | tr '\n' ' ')"; git push -q origin --delete "images/$NOM" "resultats/$NOM" 2>/dev/null || true; exit 0; fi; done
echo "rien reçu en 30 minutes"; exit 1
