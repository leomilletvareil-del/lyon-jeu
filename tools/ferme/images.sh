#!/bin/bash
# Images et essais du jeu sur les machines gratuites de GitHub (4 cœurs chacune, 18 à la fois) : rapide, sans charger notre petit serveur. Rend la main quand tout est revenu.
#   tools/ferme/images.sh <nom> <dossier de sortie> '<lots JSON>'      un lot = une machine = une ouverture de page ; formats : voir tools/ferme/lot.mjs
#   ex. : tools/ferme/images.sh tour shots/tour '[{"vues":"bellecour,republique"},{"vues":"jacobins","t":"1600x900"},{"page":"lab/voitures.js","vues":"avant,nuit"},{"fumee":["--joue","h00"]}]'
# Envoie l'état actuel du dossier (même non enregistré) sur une branche temporaire ; ne touche ni à la branche courante ni à l'index. Compter 2 à 6 minutes.
set -e; cd "$(dirname "$0")/../.."; NOM="$1-$(date +%H%M%S)"; SORTIE="$2"; LOTS="$3"; [ -n "$LOTS" ] || { sed -n 2,5p "$0"; exit 2; }
D=$(python3 -c "import json; print(json.load(open('package.json'))['repository']['depot'])"); echo "$LOTS" | python3 -c 'import sys,json; json.load(sys.stdin)'
exec 8>/tmp/lyon-ferme-git 7>/tmp/lyon-ferme-git-b   # deux places : au plus deux échanges git à la fois vers le dépôt
prend() { local t=0; while true; do flock -n 8 && { PL=8; return; }; flock -n 7 && { PL=7; return; }; sleep 0.$((RANDOM%5+3)); t=$((t+1)); done; }
essaie() { for e in 1 2 3 4 5 6; do prend; "$@" 2>/tmp/ferme-git-$$ && { flock -u $PL; return 0; }; flock -u $PL; sleep $((e*5)); done; cat /tmp/ferme-git-$$ | tail -3; return 1; }
I=$(mktemp -u /tmp/ferme-idx-XXXX); export GIT_INDEX_FILE=$I; cp .git/index $I 2>/dev/null || git read-tree HEAD; git add -A . 2>/dev/null || true; git add -f -- public/ville public/assets; git ls-files | grep -E '\.(tmp|t|neuf)$|~$' | xargs -r git rm -q --cached; B=$(echo "$LOTS" | git hash-object -w --stdin); git update-index --add --cacheinfo 100644,$B,tools/ferme/commande.json
T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree $T -p HEAD -m "images : $NOM"); rm -f $I; unset GIT_INDEX_FILE; case "$1" in controle*) git update-ref "refs/candidats/$NOM" $C;; esac   # état contrôlé : publiable tel quel par tools/publication/candidat.sh
essaie git push -q origin "$C:refs/heads/images/$NOM"; echo "$(date +%H:%M:%S) envoyé : $NOM"
for k in $(seq 1 240); do sleep 8; if gh api "repos/$D/git/ref/heads/resultats/$NOM" >/dev/null 2>&1; then
  essaie git fetch -q origin "+refs/heads/resultats/$NOM:refs/ferme/$NOM"; mkdir -p "$SORTIE"; git archive "refs/ferme/$NOM" | tar -x -C "$SORTIE"; echo "$(date +%H:%M:%S) reçu dans $SORTIE : $(git ls-tree --name-only refs/ferme/$NOM | tr '\n' ' ')"; git update-ref -d "refs/ferme/$NOM"; exit 0; fi; done
echo "rien reçu en 32 minutes (voir : gh api repos/$D/actions/runs?per_page=3)"; exit 1
