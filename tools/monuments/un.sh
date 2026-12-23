#!/bin/bash
# Fabrique quelques monuments prioritaires : un groupe (clés séparées par des virgules, trois au plus) = un tour dans la file commune, un processus par monument (300 à 600 Mo, rendus entre deux) ; puis range tout.
#   nohup setsid tools/monuments/un.sh hotel_de_ville,bartholdi fourviere … >> /tmp/v/un.log 2>&1 &      (les longues séries : lot.sh, place de fond)
cd "$(dirname "$0")"
for g in "$@"; do ../verrou.sh flock /tmp/mon_equipe bash -c "for c in ${g//,/ }; do [ -e /tmp/v/refaire ] && [ /home/claude/raw/eq_monuments/etapes/\$c.npz -nt /tmp/v/refaire ] && continue; timeout 1200 python3 fabrique.py \$c 2>&1 | grep -v quantize; done; python3 rangement.py 2>&1 | grep -v quantize | tail -2"; done
echo "$(date +%H:%M) prioritaires finis : $*"
