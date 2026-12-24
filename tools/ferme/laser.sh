#!/bin/bash
# Relief définitif, arbres, hauteurs, toits et immeubles nouveaux de tout Lyon sur les machines gratuites de GitHub.
#   tools/ferme/laser.sh envoie <nom> [--etapes=neufs,…] tout | I_J I_J …     prépare le kit (1 à 3 min la première fois) et l'envoie sur la branche calcul-laser-<nom>-<heure> ; écrit ce nom et rend la main
#   tools/ferme/laser.sh recolte <calcul-laser-…> [min]    attend les résultats (90 min par défaut), les range dans raw/laser/ (tools/ferme/laser_range.py), efface les deux branches
# L'envoi est un commit sans parent fait dans un dépôt jetable de /tmp : notre dépôt n'est pas touché.
set -e; cd "$(dirname "$0")/../.."; KIT=/home/claude/raw/laser/ferme/kit; REC=/home/claude/raw/laser/ferme/recu; U=$(git remote get-url origin)
case "$1" in
  envoie) N="calcul-laser-$2-$(date +%H%M%S)"; shift 2; python3 tools/ferme/laser_kit.py "$N" "$@" >&2; D=$(mktemp -d /tmp/ferme-las-XXXX); export GIT_DIR="$D/depot" GIT_WORK_TREE="$PWD"; git init -q
    git add -f -- .github/workflows/laser.yml tools/laser tools/ville/paquet.py tools/ville/gml.py tools/ferme/laser_lot.py tools/ferme/commande_laser.json public/ville/relief.pk
    git ls-files | grep -E '\.(tmp|pyc|nbc|nbi|new)$|__pycache__' | xargs -r git rm -q -f --cached >&2
    for f in "$KIT"/*.xz; do git update-index --add --cacheinfo "100644,$(git hash-object -w "$f"),kit/$(basename "$f")"; done
    T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree "$T" -m "laser : $N"); git push -q "$U" "$C:refs/heads/$N" >&2; unset GIT_DIR GIT_WORK_TREE; rm -rf "$D"; echo "$N";;
  recolte) N="$2"; for k in $(seq 1 $(( ${3:-90} * 3 ))); do
      if git ls-remote --exit-code "$U" "refs/heads/resultats/$N" >/dev/null 2>&1; then
        rm -rf "$REC"; mkdir -p "$REC"; D=$(mktemp -d /tmp/ferme-las-XXXX); git init -q --bare "$D"; git -C "$D" fetch -q --depth 1 "$U" "refs/heads/resultats/$N:refs/heads/r"; git -C "$D" archive r | tar -x -C "$REC"; rm -rf "$D"
        python3 tools/ferme/laser_range.py "$REC" && { git push -q "$U" --delete "$N" "resultats/$N" 2>/dev/null || true; }; exit 0; fi; sleep 20; done; echo "rien reçu pour $N"; exit 1;;
  *) sed -n 2,5p "$0"; exit 2;;
esac
