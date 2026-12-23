#!/bin/bash
# Vraies devantures de Lyon lues sur les photos de rue Panoramax, par les machines gratuites de GitHub.
#   tools/ferme/devantures.sh prepare [centre | tout | 2,4 2,3 …]    kit (façades, fenêtres, commerces attendus, positions des panoramas, réseaux : 60 Mo) et commande
#   tools/ferme/devantures.sh envoie [nom]                           envoie outils + kit sur la branche devantures/<nom>-<heure> ; rend la main aussitôt et écrit ce nom
#   tools/ferme/devantures.sh recolte <nom-heure> [minutes]          range chaque lot dès son retour dans raw/eq_devantures/robes (600 min au plus) ; relançable
#   tools/ferme/devantures.sh essai 2,4                              les trois à la suite, sur un secteur
#   tools/ferme/devantures.sh pages <nom> <envoi des bandes> [I,J …]  met en forme les bandes déjà revenues (lumière, trous, atlas) ; puis recolte_pages <nom-heure>
# L'envoi est un commit sans parent, fait dans un dépôt jetable de /tmp : notre dépôt ne grossit pas et rien n'y bouge.
set -e; cd "$(dirname "$0")/../.."; RAW=/home/claude/raw/eq_devantures; KIT=$RAW/ferme/kit; REC=$RAW/ferme/recu
prepare() { tools/verrou.sh python3 tools/devantures/ferme_kit.py "${NOM:-ville}" "${@:-centre}"; }
envoie() {
  local N="${1:-ville}-$(date +%H%M%S)" U D T C; U=$(git remote get-url origin); [ -f tools/ferme/commande_devantures.json ] || { echo "d'abord : tools/ferme/devantures.sh prepare"; exit 2; }
  D=$(mktemp -d /tmp/ferme-dev-XXXX); export GIT_DIR="$D/depot" GIT_WORK_TREE="$PWD"; git init -q
  git add -f -- .github/workflows/devantures.yml tools/devantures tools/ferme
  git ls-files | grep -E '\.(tmp|t|neuf|pyc|nbc|nbi)$|~$|__pycache__' | xargs -r git rm -q -f --cached >&2
  rm -f "$KIT"/kit.tar.gz.p*; split -b 90M -d "$KIT/kit.tar.gz" "$KIT/kit.tar.gz.p"; for f in "$KIT"/kit.tar.gz.p*; do git update-index --add --cacheinfo "100644,$(git hash-object -w "$f"),kit/$(basename "$f")"; done; rm -f "$KIT"/kit.tar.gz.p*
  T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree "$T" -m "devantures : $N")
  for e in 1 2 3; do git -c http.postBuffer=300000000 push -q "$U" "$C:refs/heads/devantures/$N" >&2 && break; [ $e = 3 ] && { echo "envoi impossible" >&2; exit 1; }; sleep 10; done; mkdir -p $RAW/ferme/envois; cp tools/ferme/commande_devantures.json "$RAW/ferme/envois/$N.json"; unset GIT_DIR GIT_WORK_TREE; rm -rf "$D"; echo "$N"
}
recolte() {                                                       # range chaque lot dès qu'il est revenu ; rend la main quand tous sont là
  local N="$1" U D k b l n; U=$(git remote get-url origin); n=$(python3 -c "import json,sys; print(len(json.load(open('$RAW/ferme/envois/$N.json'))['lots']))"); mkdir -p "$REC/$N" $RAW/robes $RAW/poses
  for k in $(seq 1 $(( ${2:-600} * 2 ))); do
    for b in $(git ls-remote --heads "$U" "refs/heads/resultats/devantures-$N-l*" 2>/dev/null | sed 's#.*refs/heads/##'); do
      l=${b##*-l}; [ -e "$REC/$N/recu_$l" ] && continue; D=$(mktemp -d /tmp/ferme-dev-XXXX); git init -q --bare "$D"
      if git -C "$D" fetch -q --depth 1 "$U" "refs/heads/$b:refs/heads/r"; then git -C "$D" archive r | tar -x -C "$REC/$N"; : > "$REC/$N/recu_$l"; for f in "$REC/$N"/r_*.pkl; do [ -e "$f" ] && mv -f "$f" $RAW/robes/; done; for f in "$REC/$N"/a_*.pkl; do [ -e "$f" ] && mv -f "$f" $RAW/poses/; done; mkdir -p $RAW/pages; for f in "$REC/$N"/h_*.json.gz "$REC/$N"/[rb]_*.webp; do [ -e "$f" ] && mv -f "$f" $RAW/pages/; done; echo "$(date +%H:%M) lot $l reçu : $(tail -n 1 "$REC/$N/journal_$l.txt" 2>/dev/null)"; git push -q "$U" --delete "$b" 2>/dev/null || true; fi; rm -rf "$D"
    done
    [ "$(ls "$REC/$N"/recu_* 2>/dev/null | wc -l)" -ge "$n" ] && { git push -q "$U" --delete "devantures/$N" 2>/dev/null || true; echo "$N : tout est là"; return 0; }; sleep 30
  done; echo "$N : il manque des lots"; return 1
}
pages() {                                                         # met en forme des bandes déjà revenues : pages <nom> <envoi des bandes> [I,J …]
  local N="$1-$(date +%H%M%S)" S="$2" U D T C n=$1; U=$(git remote get-url origin); shift 2; python3 tools/devantures/ferme_pages.py prepare "$n" "$S" "$@" >&2
  D=$(mktemp -d /tmp/ferme-dev-XXXX); export GIT_DIR="$D/depot" GIT_WORK_TREE="$PWD"; git init -q; git add -f -- .github/workflows/devantures_pages.yml tools/devantures tools/ferme
  git ls-files | grep -E '\.(tmp|t|neuf|pyc|nbc|nbi)$|~$|__pycache__' | xargs -r git rm -q -f --cached >&2
  split -b 90M -d "$KIT/pages.tar.gz" "$KIT/pages.tar.gz.p"; for f in "$KIT"/pages.tar.gz.p*; do git update-index --add --cacheinfo "100644,$(git hash-object -w "$f"),kit/$(basename "$f")"; done; rm -f "$KIT"/pages.tar.gz.p*
  T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree "$T" -m "pages : $N"); git push -q "$U" "$C:refs/heads/pages/$N" >&2; mkdir -p $RAW/ferme/envois; cp tools/ferme/commande_pages.json "$RAW/ferme/envois/pages-$N.json"; unset GIT_DIR GIT_WORK_TREE; rm -rf "$D"; echo "$N"
}
recolte_pages() {                                                 # range h_I_J.json.gz et les pages dans raw/eq_devantures/pages
  local N="$1" U D k b l n; U=$(git remote get-url origin); n=$(python3 -c "import json; print(len(json.load(open('$RAW/ferme/envois/pages-$N.json'))['lots']))"); mkdir -p "$REC/p-$N" $RAW/pages
  for k in $(seq 1 $(( ${2:-120} * 3 ))); do
    for b in $(git ls-remote --heads "$U" "refs/heads/resultats/pages-$N-l*" 2>/dev/null | sed 's#.*refs/heads/##'); do
      l=${b##*-l}; [ -e "$REC/p-$N/recu_$l" ] && continue; D=$(mktemp -d /tmp/ferme-dev-XXXX); git init -q --bare "$D"
      if git -C "$D" fetch -q --depth 1 "$U" "refs/heads/$b:refs/heads/r"; then git -C "$D" archive r | tar -x -C "$REC/p-$N"; : > "$REC/p-$N/recu_$l"; mv -f "$REC/p-$N"/*.webp "$REC/p-$N"/h_*.json.gz $RAW/pages/ 2>/dev/null || true; echo "$(date +%H:%M) pages, lot $l : $(grep photos "$REC/p-$N/journal_$l.txt" 2>/dev/null | tail -n 1)"; fi; rm -rf "$D"
    done
    [ "$(ls "$REC/p-$N"/recu_* 2>/dev/null | wc -l)" -ge "$n" ] && { echo "$N : toutes les pages sont là"; return 0; }; sleep 20
  done; echo "$N : il manque des pages"; return 1
}
case "$1" in
  pages) shift; pages "$@";;
  recolte_pages) recolte_pages "$2" "$3";;
  prepare) shift; prepare "$@";;
  envoie) envoie "$2";;
  recolte) recolte "$2" "$3";;
  essai) shift; NOM=essai prepare "$@"; N=$(envoie essai); echo "envoyé : devantures/$N"; recolte "$N" 200;;
  *) sed -n 2,8p "$0"; exit 2;;
esac
