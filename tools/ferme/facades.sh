#!/bin/bash
# Vraies façades de Lyon calculées sur les machines gratuites de GitHub, sans charger notre petit serveur.
#   tools/ferme/facades.sh prepare [tout | "1,0" "1,1" …]   kit et commande (blocs de 4 x 4 secteurs, A = I // 4, B = J // 4) ; à refaire quand les sources ou les outils changent (2 à 4 min la première fois)
#   tools/ferme/facades.sh envoie [nom]                      envoie outils + kit sur la branche facades/<nom>-<heure> ; rend la main aussitôt et écrit ce nom
#   tools/ferme/facades.sh recolte <nom-heure> [minutes]     attend les résultats (150 min par défaut), les contrôle, les installe dans le jeu, efface les deux branches
#   tools/ferme/facades.sh essai "2,0"                       les trois à la suite, sur un seul paquet
# L'envoi est un commit sans parent (outils, kit, relief : 100 Mo), fait dans un dépôt jetable de /tmp : notre dépôt ne grossit pas et rien n'y bouge.
set -e; cd "$(dirname "$0")/../.."; KIT=/home/claude/raw/eq_photo/ferme/kit; REC=/home/claude/raw/eq_photo/ferme/recu
prepare() { tools/verrou.sh python3 tools/ferme/facades_kit.py "${NOM:-ville}" "${@:-tout}"; }
envoie() {
  local N="${1:-ville}-$(date +%H%M%S)" U D T C; U=$(git remote get-url origin); [ -f tools/ferme/commande_facades.json ] || { echo "d'abord : tools/ferme/facades.sh prepare"; exit 2; }
  D=$(mktemp -d /tmp/ferme-fac-XXXX); export GIT_DIR="$D/depot" GIT_WORK_TREE="$PWD"; git init -q
  git add -f -- .github/workflows/facades.yml tools/facades tools/ville tools/ferme public/ville/relief public/ville/monuments/emprises.json
  git ls-files | grep -E '\.(tmp|t|neuf|pyc|nbc|nbi)$|~$|__pycache__' | xargs -r git rm -q -f --cached >&2
  for f in "$KIT"/*.tar.xz "$KIT"/photos.json; do git update-index --add --cacheinfo "100644,$(git hash-object -w "$f"),kit/$(basename "$f")"; done
  T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree "$T" -m "facades : $N")
  git push -q "$U" "$C:refs/heads/facades/$N" >&2; unset GIT_DIR GIT_WORK_TREE; rm -rf "$D"; echo "$N"
}
recolte() {
  local N="$1" U D k; U=$(git remote get-url origin)
  for k in $(seq 1 $(( ${2:-150} * 3 ))); do
    if git ls-remote --exit-code "$U" "refs/heads/resultats/facades-$N" >/dev/null 2>&1; then
      rm -rf "$REC/$N"; mkdir -p "$REC/$N"; D=$(mktemp -d /tmp/ferme-fac-XXXX); git init -q --bare "$D"; git -C "$D" fetch -q --depth 1 "$U" "refs/heads/resultats/facades-$N:refs/heads/r"; git -C "$D" archive r | tar -x -C "$REC/$N"; rm -rf "$D"
      tail -n 2 "$REC/$N"/journal_*.txt 2>/dev/null || true
      if tools/verrou.sh python3 tools/ferme/facades_recolte.py "$REC/$N"; then git push -q "$U" --delete "facades/$N" "resultats/facades-$N" 2>/dev/null || true; rm -f "$REC/$N"/*.pk "$REC/$N"/*.xz; fi; return 0
    fi; sleep 20
  done; echo "rien reçu pour $N"; return 1
}
case "$1" in
  prepare) shift; prepare "$@";;
  envoie) envoie "$2";;
  recolte) recolte "$2" "$3";;
  essai) shift; NOM=essai prepare "$@"; N=$(envoie essai); echo "envoyé : facades/$N"; recolte "$N" 90;;
  *) sed -n 2,8p "$0"; exit 2;;
esac
