#!/bin/bash
# Fabrique à la suite les monuments inscrits dans /home/claude/raw/eq_monuments/a_faire.txt (une clé par ligne), par tranches de dix minutes dans la place de fond du verrou commun, puis range tout.
# Un seul calcul de l'équipe à la fois : /tmp/mon_equipe, pris monument par monument ; une photo en cours fait rendre la place commune aussitôt.
#   photos : tools/verrou.sh flock /tmp/mon_equipe env LYON_VERROU=1 node tools/photo.mjs lab/monuments.js …
#   printf '%s\n' ainay bourse >> …/a_faire.txt ; nohup setsid tools/monuments/lot.sh >> /tmp/v/lot.log 2>&1 &
F=/home/claude/raw/eq_monuments/a_faire.txt; cd "$(dirname "$0")"; exec 8>/tmp/lot_monuments; flock -n 8 || { echo "déjà en route"; exit 0; }
while [ -s $F ]; do flock /tmp/mon_equipe true; ../verrou.sh --fond python3 fabrique.py --lot 600 8>&-; python3 rangement.py 2>&1 8>&- | grep -v quantize; done
echo "$(date +%H:%M) liste finie"
