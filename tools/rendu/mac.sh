#!/bin/bash
# Vitesse réelle, sur un Mac de GitHub, du dossier de travail tel qu'il est (et non du site en ligne) : tools/rendu/mac.sh <dossier de sortie> [niveau] [1512x945] [chromium,webkit]
# Envoie l'état actuel sur une branche temporaire, y construit le jeu, le sert sur place et lance tools/ferme/mac.mjs (cinq lieux et une conduite). Compter 20 à 30 minutes. OUTIL=tools/rendu/mac_passes.mjs : ce que coûte chaque partie de l'image. LOTS=lots.json OUTIL=tools/rendu/mac_lots.mjs : photos du vrai jeu sur une vraie carte, en quelques minutes.
set -e; cd "$(dirname "$0")/../.."; S="$1"; N="lumiere-$(date +%H%M%S)"; D=$(python3 -c "import json; print(json.load(open('package.json'))['repository']['depot'])")
I=$(mktemp -u /tmp/ferme-idx-XXXX); export GIT_INDEX_FILE=$I; cp .git/index $I 2>/dev/null || git read-tree HEAD; git add -A . 2>/dev/null || true; for e in 1 2 3 4 5; do git add -f -- public/ville public/assets 2>/dev/null && break; sleep 2; done; git ls-files | grep -E '\.(tmp|t|neuf)$|~$' | xargs -r git rm -q --cached
Y=$(python3 - "${2:-haute} ${3:-1512x945} ${4:-chromium,webkit}" "${OUTIL:-tools/ferme/mac.mjs}" <<'P' | git hash-object -w --stdin
import sys
s = open('.github/workflows/mac.yml', encoding='utf-8').read()
a = "- run: mkdir -p sortie; node tools/ferme/mac.mjs $(cat tools/ferme/mac.txt) > sortie/journal.txt 2>&1 || true; cat sortie/journal.txt"
assert s.count(a) == 1
print(s.replace(a, "- run: (node scripts/dev.mjs > /tmp/dev.txt 2>&1 &) ; for i in $(seq 60); do curl -sf -o /dev/null http://localhost:8000/js/jeu.js && break; sleep 2; done; tail -3 /tmp/dev.txt; mkdir -p sortie && (node " + sys.argv[2] + " http://localhost:8000/ " + sys.argv[1] + " > sortie/journal.txt 2>&1 || true); cat sortie/journal.txt"))
P
); git update-index --add --cacheinfo 100644,$Y,.github/workflows/mac.yml
[ -n "$LOTS" ] && git update-index --add --cacheinfo 100644,$(git hash-object -w "$LOTS"),tools/rendu/mac_lots.json
T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree $T -p HEAD -m "mesure : $N"); rm -f $I; unset GIT_INDEX_FILE; git push -q origin "$C:refs/heads/mac/$N"; echo "$(date +%T) envoyé : $N"
for k in $(seq 1 200); do sleep 15; id=$(gh api "repos/$D/actions/runs?branch=mac/$N&per_page=1" --jq '.workflow_runs[0] | select(.status=="completed") | .id' 2>/dev/null); [ -n "$id" ] || continue; mkdir -p "$S"; a=$(gh api "repos/$D/actions/runs/$id/artifacts" --jq '.artifacts[0].id'); gh api "repos/$D/actions/artifacts/$a/zip" > /tmp/lum_mac.zip && unzip -qo /tmp/lum_mac.zip -d "$S"; rm -f /tmp/lum_mac.zip; echo "$(date +%T) reçu dans $S"; exit 0; done; echo 'rien reçu en 50 minutes'; exit 1
