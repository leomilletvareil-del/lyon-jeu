#!/bin/bash
# Publie exactement l'état contrôlé par la ferme, même si les équipes ont continué à travailler depuis (réservé au CHEF).
#   tools/publication/candidat.sh <nom de l'envoi, ex. controle-203012> "message" [chemins à prendre dans le dossier de travail, ex. public/ville/facades src/son]
# L'envoi d'images (branche images/<nom>, ou commit) contient le programme et les données : on en tire les deux branches publiques, sans toucher au dossier de travail.
set -e; cd "$(dirname "$0")/../.."; N="$1"; M="$2"; [ -n "$M" ] || M="Mise en ligne"; ID=(-c user.name=Claude -c user.email=noreply@anthropic.com)
C=$(git rev-parse -q --verify "refs/candidats/$N" || git rev-parse -q --verify "$N^{commit}"); [ -n "$C" ] || { echo "état $N introuvable"; exit 1; }
I=$(mktemp -u /tmp/lyon-cand-XXXX); export GIT_INDEX_FILE=$I
# données : public/ville et public/assets seulement
git read-tree --empty; git ls-tree -r "$C" -- public/ville public/assets | git update-index --index-info; for x in "${@:3}"; do case "$x" in public/*) ;; *) continue;; esac; git ls-files -- "$x" | xargs -r -d '\n' git update-index --force-remove; git add -f -- "$x"; echo "pris dans le dossier de travail : $x"; done; git ls-files | grep -E '\.(tmp|t|neuf)$|~$' | xargs -r git rm -q --cached; T=$(git write-tree); V=$(git rev-parse -q --verify "refs/remotes/origin/donnees^{tree}" || true)
if [ "$T" != "$V" ]; then D=$(git "${ID[@]}" commit-tree "$T" -m "Données du jeu, $(date '+%d/%m/%Y %H:%M')"); git push -q -f origin "$D:refs/heads/donnees"; git update-ref refs/remotes/origin/donnees "$D"; echo "données envoyées : ${T:0:12}"; else echo "données inchangées : ${T:0:12}"; fi
# programme : tout le reste
git read-tree "$C"; git ls-files -- public/ville public/assets tools/ferme/commande.json | xargs -d '\n' git update-index --force-remove; for x in "${@:3}"; do case "$x" in public/*) continue;; esac; git ls-files -- "$x" | xargs -r -d '\n' git update-index --force-remove; git add -f -- "$x"; echo "pris dans le dossier de travail : $x"; done; B=$(printf '{ "donnees": "%s", "date": "%s" }\n' "${T:0:12}" "$(date '+%Y-%m-%d %H:%M')" | git hash-object -w --stdin); git update-index --add --cacheinfo "100644,$B,public/donnees.json"
P=$(git write-tree); rm -f "$I"; unset GIT_INDEX_FILE; H=$(git rev-parse HEAD); K=$(git "${ID[@]}" commit-tree "$P" -p "$H" -m "$M"); git push -q origin "$K:refs/heads/main"; git update-ref HEAD "$K"; git reset -q; git log --oneline | head -1
