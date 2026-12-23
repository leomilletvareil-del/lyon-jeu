#!/bin/bash
# Un lot de la ferme des voix : installe les outils de l'étape, calcule, renvoie les résultats sur resultats/voix-<nom>-<n>. Appelé par .github/workflows/voix.yml.
N="$1"; mkdir -p sortie; J=sortie/journal_$N.txt; NOM="${GITHUB_REF_NAME#voix/}"
rend() { ( rm -rf /tmp/g && mkdir -p /tmp/g && cd /tmp/g && git init -q && cp -r "$GITHUB_WORKSPACE/sortie/." . && git add -A && git -c user.name=ferme -c user.email=ferme@users.noreply.github.com commit -qm "voix $NOM lot $N" && for e in 1 2 3 4 5; do git push -q -f "https://x-access-token:$JETON@github.com/$DEPOT.git" "HEAD:refs/heads/resultats/voix-$NOM-$N" && break; sleep $((e*7)); done ) ; }
export -f rend; export NOM JETON DEPOT N
{ date; lscpu | grep -E 'Model name|^CPU\(s\)|Flags' | sed 's/Flags.*\(avx512f\).*/avx512/;s/Flags.*/avx2/'; free -g | head -2; df -h / | tail -1; } > "$J" 2>&1
E=$(jq -r --arg n "$N" '.lots[] | select((.n|tostring)==$n) | .etape' tools/son/commande.json)
bash tools/son/installe.sh "$E" >> "$J" 2>&1
export OMP_NUM_THREADS=4 PYTHONPATH=tools/son HF_HUB_DISABLE_PROGRESS_BARS=1 TOKENIZERS_PARALLELISM=false PYTHONUNBUFFERED=1
timeout 19800 python3 -u -W ignore tools/son/etape.py "$N" 2>&1 | tee -a "$J" | tail -n 400
date >> "$J"; rend
