#!/bin/bash
# Enchaîne les étapes d'un secteur : tools/verrou.sh tools/sol/chaine.sh "plan peinture tk tuiles mobilier arbres" 2_3 1_3 …
cd "$(dirname "$0")/../.."; L=/home/claude/raw/eq_rues/log; mkdir -p $L; E="$1"; shift
for s in "$@"; do for e in $E; do
  case $e in photo) c="ortho5.py $s";; plan) c="plan.py $s";; image) c="plan.py --image $s";; peinture) c="peinture.py $s";; tk) c="trottoir_secteur.py $s";; tuiles) c="tuiles.py $s";; mobilier) c="mobilier_secteur.py $s";; arbres) c="arbres_secteur.py $s";; pietons) c="pietons_secteur.py $s";; modeles) c="arbres2.py tout";; index) python3 tools/index_ville.py > /dev/null; continue;; esac
  python3 -W ignore tools/sol/$c > $L/${e}_$s.log 2>&1 && tail -1 $L/${e}_$s.log || { echo "ÉCHEC $e $s"; tail -4 $L/${e}_$s.log; break; }
done; done
