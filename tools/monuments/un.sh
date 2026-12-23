#!/bin/bash
# Fabrique quelques monuments prioritaires, un par un : chacun est un essai court (moins d'une minute de calcul, 300 à 600 Mo) et reprend son tour dans la file commune ; puis range tout.
#   nohup setsid tools/monuments/un.sh fourviere saint_jean … >> /tmp/v/un.log 2>&1 &      (les longues séries : lot.sh, place de fond)
cd "$(dirname "$0")"
for c in "$@"; do ../verrou.sh flock /tmp/mon_equipe bash -c "timeout 1200 python3 fabrique.py $c 2>&1 | grep -v quantize; python3 rangement.py 2>&1 | grep -v quantize | tail -1"; done
echo "$(date +%H:%M) prioritaires finis : $*"
