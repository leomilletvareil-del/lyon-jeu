#!/bin/bash
# Un lot de la ferme des voix : installe les outils de l'étape, calcule, renvoie les résultats sur resultats/voix-<nom>-<n>. Appelé par .github/workflows/voix.yml.
# Les outils peuvent avoir changé depuis l'envoi : la branche resultats/voix-outils (tools/son/ferme.sh outils) passe devant.
N="$1"; mkdir -p sortie; J=sortie/journal_$N.txt; NOM="${GITHUB_REF_NAME#voix/}"; U="https://x-access-token:$JETON@github.com/$DEPOT.git"; cp tools/son/commande.json /tmp/commande.json
if git fetch -q --depth 1 "$U" refs/heads/resultats/voix-outils 2>/dev/null; then rm -rf tools/son src/histoire/repliques; git archive FETCH_HEAD | tar -x; cp /tmp/commande.json tools/son/commande.json; echo "outils à jour : $(git log -1 --format=%s FETCH_HEAD)" >> "$J"; fi
rend() { rm -rf /tmp/g; mkdir -p /tmp/g; cd /tmp/g && git init -q && cp -r "$GITHUB_WORKSPACE/sortie/." . && git add -A && git -c user.name=ferme -c user.email=ferme@users.noreply.github.com commit -qm "voix $NOM lot $N"; for e in 1 2 3 4 5 6; do git push -q -f "$U" "HEAD:refs/heads/resultats/voix-$NOM-$N" && break; sleep $((e*7)); done; cd "$GITHUB_WORKSPACE"; }
for d in /mnt:8G /:5G; do sudo fallocate -l ${d#*:} ${d%:*}/echange 2>/dev/null && sudo chmod 600 ${d%:*}/echange && sudo mkswap ${d%:*}/echange >/dev/null && sudo swapon ${d%:*}/echange && break; sudo rm -f ${d%:*}/echange; done   # 16 Go ne suffisent pas toujours aux grands modèles
{ date; lscpu | grep -E 'Model name|^CPU\(s\)'; grep -o -w -E 'avx512f|avx512_bf16|avx512_vnni|amx_bf16|amx_tile' /proc/cpuinfo | sort -u | tr '\n' ' '; echo; free -g | head -2; df -h / | tail -1; } >> "$J" 2>&1
G=$(jq -r --arg n "$N" '[.phases[][]] | .[] | select((.n|tostring)==$n) | .garde // empty' tools/son/commande.json)   # lot témoin (ou branche refs) : s'il n'a rien donné, on ne brûle pas de machine pour rien
if [ -n "$G" ]; then B="resultats/voix-$NOM-$G"; [ "$G" = refs ] && B=resultats/voix-refs; if ! { git fetch -q --depth 1 "$U" "refs/heads/$B" && git ls-tree -r --name-only FETCH_HEAD | grep -qE '\.(mp3|flac|wav|ogg)$'; }; then echo "$B n'a rien donné : ce lot s'abstient"; exit 0; fi; fi
E=$(jq -r --arg n "$N" '[.phases[][]] | .[] | select((.n|tostring)==$n) | .etape' tools/son/commande.json)
bash tools/son/installe.sh "$E" >> "$J" 2>&1
export NOM JETON DEPOT N OMP_NUM_THREADS=4 PYTHONPATH=tools/son HF_HUB_DISABLE_PROGRESS_BARS=1 TOKENIZERS_PARALLELISM=false PYTHONUNBUFFERED=1
timeout 19000 python3 -u -W ignore tools/son/etape.py "$N" 2>&1 | grep --line-buffered -v -E '^\s*$|it/s\]' | tee -a "$J"
date >> "$J"; rend
