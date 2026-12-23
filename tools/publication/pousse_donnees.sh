#!/bin/bash
# Envoie seulement les données (branche donnees), sans rien mettre en ligne : les envois d'images des équipes redeviennent légers, car GitHub a déjà les gros fichiers. Réservé au CHEF.
set -e; cd "$(dirname "$0")/../.."; ID=(-c user.name=Claude -c user.email=noreply@anthropic.com); python3 tools/index_ville.py >/dev/null 2>&1 || true
I=$(mktemp -u /tmp/lyon-idx-XXXX); export GIT_INDEX_FILE=$I; git add -f -- public/ville public/assets; git ls-files | grep -E '\.(tmp|t|neuf)$|~$' | xargs -r git rm -q --cached; T=$(git write-tree); rm -f "$I"; unset GIT_INDEX_FILE
V=$(git rev-parse -q --verify "refs/remotes/origin/donnees^{tree}" || true); [ "$T" = "$V" ] && { echo "données inchangées"; exit 0; }
C=$(git "${ID[@]}" commit-tree "$T" -m "Données du jeu, $(date '+%d/%m/%Y %H:%M')"); git push -q -f origin "$C:refs/heads/donnees"; git update-ref refs/remotes/origin/donnees "$C"; echo "$(date +%T) données envoyées : ${T:0:12}"
