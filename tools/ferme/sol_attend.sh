#!/bin/bash
# Attend que l'équipe LASER ait publié son relief définitif hors du centre (annonce dans docs/journal/demandes.md, ou 150 paquets public/ville/relief/r_I_J.pk refaits puis deux minutes de calme), envoie toute la ville sur la ferme et range les lots au fil de l'eau. Survit à l'arrêt des équipes.
#   nohup setsid tools/ferme/sol_attend.sh > /tmp/sol_attend.log 2>&1 &
cd "$(dirname "$0")/../.."; T=$(mktemp /tmp/sol-attend-XXXX); echo "$(date +%H:%M:%S) j'attends le relief de LASER"
while true; do
  N=$(find public/ville/relief -name 'r_*.pk' -newer "$T" | grep -vE '/r_[0-4]_[0-5]\.pk$' | wc -l); R=$(find public/ville/relief -name 'r_*.pk' -mmin -2 | wc -l)
  A=$(grep -E 'de LASER \(2[1-3] h|de LASER \(0?[0-9] h' docs/journal/demandes.md | grep -ciE 'relief définitif (de toute la ville )?(est )?publié|relief publié')
  [ "$R" = 0 ] && { [ "$N" -ge 150 ] || [ "$A" -gt 0 ]; } && break; sleep 30
done
echo "$(date +%H:%M:%S) relief prêt ($N paquets refaits, annonce $A) : j'envoie toute la ville"; rm -f "$T"
tools/ferme/sol.sh ville tout > /tmp/sol_ville2.log 2>&1 &
while ! grep -q '^[0-9:]* envoyé : sol/' /tmp/sol_ville2.log 2>/dev/null; do sleep 15; kill -0 $! 2>/dev/null || { echo "$(date +%H:%M:%S) envoi manqué : voir /tmp/sol_ville2.log"; tail -3 /tmp/sol_ville2.log; exit 1; }; done
B=$(grep -o 'sol/ville-[0-9]*' /tmp/sol_ville2.log | head -1); echo "$(date +%H:%M:%S) envoyé : $B"; sleep 90; tools/ferme/sol_recolte.sh "$B"
python3 -W ignore tools/sol/arbres_secteur.py --loin | tail -1; python3 tools/index_ville.py > /dev/null; echo "$(date +%H:%M:%S) ville rangée"
