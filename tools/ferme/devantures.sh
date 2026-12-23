#!/bin/bash
# Vraies devantures de Lyon lues sur les photos de rue Panoramax, par les machines gratuites de GitHub.
#   tools/ferme/devantures.sh prepare [centre | tout | 2,4 2,3 …]    kit (façades, fenêtres, commerces attendus, positions des panoramas, réseaux : 60 Mo) et commande
#   tools/ferme/devantures.sh envoie [nom]                           envoie outils + kit sur la branche devantures/<nom>-<heure> ; rend la main aussitôt et écrit ce nom
#   tools/ferme/devantures.sh recolte <nom-heure> [minutes]          attend (330 min par défaut), range dans raw/eq_devantures/, republie les secteurs reçus, efface les deux branches
#   tools/ferme/devantures.sh essai 2,4                              les trois à la suite, sur un secteur
# L'envoi est un commit sans parent, fait dans un dépôt jetable de /tmp : notre dépôt ne grossit pas et rien n'y bouge.
set -e; cd "$(dirname "$0")/../.."; RAW=/home/claude/raw/eq_devantures; KIT=$RAW/ferme/kit; REC=$RAW/ferme/recu
prepare() { tools/verrou.sh python3 tools/devantures/ferme_kit.py "${NOM:-ville}" "${@:-centre}"; }
envoie() {
  local N="${1:-ville}-$(date +%H%M%S)" U D T C; U=$(git remote get-url origin); [ -f tools/ferme/commande_devantures.json ] || { echo "d'abord : tools/ferme/devantures.sh prepare"; exit 2; }
  D=$(mktemp -d /tmp/ferme-dev-XXXX); export GIT_DIR="$D/depot" GIT_WORK_TREE="$PWD"; git init -q
  git add -f -- .github/workflows/devantures.yml tools/devantures tools/ferme
  git ls-files | grep -E '\.(tmp|t|neuf|pyc|nbc|nbi)$|~$|__pycache__' | xargs -r git rm -q -f --cached >&2
  git update-index --add --cacheinfo "100644,$(git hash-object -w "$KIT/kit.tar.xz"),kit/kit.tar.xz"
  T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree "$T" -m "devantures : $N")
  git push -q "$U" "$C:refs/heads/devantures/$N" >&2; unset GIT_DIR GIT_WORK_TREE; rm -rf "$D"; echo "$N"
}
recolte() {
  local N="$1" U D k; U=$(git remote get-url origin)
  for k in $(seq 1 $(( ${2:-330} * 3 ))); do
    if git ls-remote --exit-code "$U" "refs/heads/resultats/devantures-$N" >/dev/null 2>&1; then
      rm -rf "$REC/$N"; mkdir -p "$REC/$N" $RAW/robes $RAW/poses; D=$(mktemp -d /tmp/ferme-dev-XXXX); git init -q --bare "$D"; git -C "$D" fetch -q --depth 1 "$U" "refs/heads/resultats/devantures-$N:refs/heads/r"; git -C "$D" archive r | tar -x -C "$REC/$N"; rm -rf "$D"
      tail -n 3 "$REC/$N"/journal_*.txt 2>/dev/null || true
      for f in "$REC/$N"/r_*.pkl; do [ -e "$f" ] && mv -f "$f" $RAW/robes/; done; for f in "$REC/$N"/a_*.pkl; do [ -e "$f" ] && mv -f "$f" $RAW/poses/; done
      python3 tools/devantures/publie.py; git push -q "$U" --delete "devantures/$N" "resultats/devantures-$N" 2>/dev/null || true; return 0
    fi; sleep 20
  done; echo "rien reçu pour $N"; return 1
}
case "$1" in
  prepare) shift; prepare "$@";;
  envoie) envoie "$2";;
  recolte) recolte "$2" "$3";;
  essai) shift; NOM=essai prepare "$@"; N=$(envoie essai); echo "envoyé : devantures/$N"; recolte "$N" 200;;
  *) sed -n 2,8p "$0"; exit 2;;
esac
