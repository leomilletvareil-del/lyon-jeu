#!/bin/bash
# Mes deux postes de travail, toujours par tools/verrou.sh :
#   nohup setsid tools/sol/atelier.sh fond &      longs calculs, place réservée à l'équipe (le chef, 11 h 15)
#   nohup setsid tools/sol/atelier.sh court &     petits scripts (file commune). Les images passent par `node tools/photo.mjs …`, qui prend sa place tout seul.
# À relancer après un redémarrage du serveur. Files : /home/claude/raw/eq_rues/liste_fond et liste_court, une commande par ligne, modifiables à tout moment. Journal : log/atelier.log.
# Quand liste_fond est vide et que le fichier VILLE existe (il contient les options, par exemple --jusqu_a 30), le poste « fond » avance la ville (ville_entiere.py). Arrêt propre : créer /home/claude/raw/eq_rues/STOP.
cd "$(dirname "$0")/../.."; E=/home/claude/raw/eq_rues; J=$E/log/atelier.log; G=${1:-court}; L=$E/liste_$G; [ $G = fond ] && MAX=1080 || MAX=240
if [ "$2" = place ]; then
  export LYON_VERROU=1; T=$SECONDS; echo "=== $(date +%H:%M:%S) $G : place obtenue" >> $J
  while [ ! -e $E/STOP ] && [ -s $L ] && [ $((SECONDS - T)) -lt $MAX ]; do c=$(head -1 $L); sed -i 1d $L; [ -z "$c" ] && continue; t=$SECONDS; echo "--- $(date +%H:%M:%S) $c" >> $J; bash -c "$c" 9>&- >> $J 2>&1; echo "    ($((SECONDS - t)) s, code $?)" >> $J; done
  R=$((MAX - SECONDS + T)); if [ $G = fond ] && [ -e $E/VILLE ] && [ ! -e $E/STOP ] && [ $R -gt 60 ]; then python3 -W ignore tools/sol/ville_entiere.py --duree $R $(cat $E/VILLE) 9>&- >> $J 2>&1; fi
  echo "=== $(date +%H:%M:%S) $G : place rendue" >> $J; exit 0
fi
mkdir -p /tmp/rues; touch $L; exec 7>/tmp/rues-poste-$G; flock -n 7 || { echo "déjà en route"; exit 1; }
while [ ! -e $E/STOP ]; do if [ -s $L ] || { [ $G = fond ] && [ -e $E/VILLE ]; }; then [ $G = fond ] && tools/verrou.sh --fond tools/sol/atelier.sh fond place 7>&- || tools/verrou.sh tools/sol/atelier.sh court place 7>&-; fi; sleep 2; done
