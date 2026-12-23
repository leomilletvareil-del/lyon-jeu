#!/bin/bash
# Images et essais du jeu sur les machines gratuites de GitHub (4 cœurs chacune, 18 à la fois) : rapide, sans charger notre petit serveur. Rend la main quand tout est revenu.
#   tools/ferme/images.sh <nom> <dossier de sortie> '<lots JSON>'      un lot = une machine = une ouverture de page ; formats : voir tools/ferme/lot.mjs
#   ex. : tools/ferme/images.sh tour shots/tour '[{"vues":"bellecour,republique"},{"vues":"jacobins","t":"1600x900"},{"page":"lab/voitures.js","vues":"avant,nuit"},{"fumee":["--joue","h00"]}]'
# Envoie l'état actuel du dossier (même non enregistré) sur une branche temporaire ; ne touche ni à la branche courante ni à l'index. Compter 3 à 6 minutes, plus l'attente quand la ferme est pleine (tools/ferme/file.sh).
set -e; cd "$(dirname "$0")/../.."; NOM="$1-$(date +%H%M%S)"; SORTIE="$2"; LOTS="$3"; [ -n "$LOTS" ] || { sed -n 2,5p "$0"; exit 2; }
D=$(python3 -c "import json; print(json.load(open('package.json'))['repository']['depot'])"); echo "$LOTS" | python3 -c 'import sys,json; json.load(sys.stdin)'
exec 8>/tmp/lyon-ferme-git 7>/tmp/lyon-ferme-git-b   # deux places : au plus deux échanges git à la fois vers le dépôt
prend() { local t=0; while true; do flock -n 8 && { PL=8; return; }; flock -n 7 && { PL=7; return; }; sleep 0.$((RANDOM%5+3)); t=$((t+1)); done; }
essaie() { for e in 1 2 3 4 5 6; do prend; "$@" 2>/tmp/ferme-git-$$ && { flock -u $PL; return 0; }; flock -u $PL; sleep $((e*5)); done; cat /tmp/ferme-git-$$ | tail -3; return 1; }
I=$(mktemp -u /tmp/ferme-idx-XXXX); export GIT_INDEX_FILE=$I; cp .git/index $I 2>/dev/null || git read-tree HEAD; git add -A . 2>/dev/null || true; git add -f -- public/ville public/assets; git ls-files | grep -E '\.(tmp|t|neuf)$|~$' | xargs -r git rm -q --cached; B=$(echo "$LOTS" | git hash-object -w --stdin); git update-index --add --cacheinfo 100644,$B,tools/ferme/commande.json
T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree $T -p HEAD -m "images : $NOM"); rm -f $I; unset GIT_INDEX_FILE; case "$1" in controle*) git update-ref "refs/candidats/$NOM" $C;; esac   # état contrôlé : publiable tel quel par tools/publication/candidat.sh
essaie git push -q origin "$C:refs/heads/images/$NOM"; echo "$(date +%H:%M:%S) envoyé : $NOM"
# dès que toutes les machines ont fini, on prend leurs images directement, sans attendre l'étape de rangement (qui refait la queue)
direct() { local id; id=$(gh api "repos/$D/actions/runs?branch=images/$NOM&per_page=1" --jq '.workflow_runs[0].id // empty' 2>/dev/null); [ -n "$id" ] || return 1; local e; e=$(gh api "repos/$D/actions/runs/$id/jobs?per_page=100" --jq '[.jobs[]|select(.name|startswith("photo"))|.status]|if length==0 then "rien" elif all(.=="completed") then "fini" else "attend" end' 2>/dev/null); [ "$e" = fini ] || return 1
  local t; t=$(mktemp -d /tmp/ferme-r-XXXX); gh run download "$id" -R "$D" -D "$t" >/dev/null 2>&1 || { rm -rf "$t"; return 1; }; mkdir -p "$SORTIE"; for d in "$t"/lot-*; do [ -d "$d" ] && cp -r "$d"/. "$SORTIE"/; done; echo "$(date +%H:%M:%S) reçu dans $SORTIE : $(ls "$t"/lot-* -1 2>/dev/null | grep -v : | grep . | tr '\n' ' ')"; rm -rf "$t"; return 0; }
for k in $(seq 1 400); do sleep 15; direct && exit 0; if [ $((k%4)) = 0 ] && gh api "repos/$D/git/ref/heads/resultats/$NOM" >/dev/null 2>&1; then
  essaie git fetch -q origin "+refs/heads/resultats/$NOM:refs/ferme/$NOM"; mkdir -p "$SORTIE"; git archive "refs/ferme/$NOM" | tar -x -C "$SORTIE"; echo "$(date +%H:%M:%S) reçu dans $SORTIE : $(git ls-tree --name-only refs/ferme/$NOM | tr '\n' ' ')"; git update-ref -d "refs/ferme/$NOM"; exit 0; fi; done
echo "rien reçu en 100 minutes (voir : tools/ferme/file.sh ; plus tard : tools/ferme/reprend.sh $NOM $SORTIE)"; exit 1
