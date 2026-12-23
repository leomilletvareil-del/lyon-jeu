#!/bin/bash
# Enregistre et envoie le projet sur GitHub (réservé au CHEF) : la branche donnees d'abord (un seul commit, sans historique), puis main. La mise en ligne Cloudflare part de main.
#   tools/publication/pousse.sh "message"          --code : le programme seulement
set -e; cd "$(dirname "$0")/../.."; M="$1"; [ -n "$M" ] || M="Point d'étape"; ID=(-c user.name=Claude -c user.email=noreply@anthropic.com)
if [ "$2" != "--code" ]; then
  python3 tools/index_ville.py >/dev/null 2>&1 || true
  I=$(mktemp -u /tmp/lyon-idx-XXXX); export GIT_INDEX_FILE=$I; git add -f -- public/ville public/assets; git ls-files | grep -E '\.(tmp|t|neuf)$|~$' | xargs -r git rm -q --cached; T=$(git write-tree); rm -f "$I"; unset GIT_INDEX_FILE
  V=$(git rev-parse -q --verify "refs/remotes/origin/donnees^{tree}" || true)
  if [ "$T" != "$V" ]; then C=$(git "${ID[@]}" commit-tree "$T" -m "Données du jeu, $(date '+%d/%m/%Y %H:%M')"); git push -q -f origin "$C:refs/heads/donnees"; git update-ref refs/remotes/origin/donnees "$C"; echo "{ \"donnees\": \"${T:0:12}\", \"date\": \"$(date '+%Y-%m-%d %H:%M')\" }" > public/donnees.json; echo "données envoyées : ${T:0:12}"; fi
fi
git add -A; git "${ID[@]}" commit -qm "$M" || echo "rien de neuf dans le programme"; git push -q origin HEAD:main; git log --oneline | head -1
