#!/bin/bash
# Calculs de fond de l'équipe LASER, avec reprise, du centre vers les bords. À relancer après un redémarrage :
#   cd /home/claude/lyon-jeu && nohup setsid tools/laser/boucle.sh >> /home/claude/raw/laser/boucle.log 2>&1 &
# Rien ne passe par les files d'attente : chaque commande est légère (3 à 10 s de processeur, moins de 700 Mo, priorité basse), et il n'y en a jamais plus de deux à la fois :
#   secteurs : relief version 2 (relief.py), puis arbres, toits, immeubles nouveaux des secteurs dont les dalles sont là (suite.py) ;
#   dalles   : laser 2023, une dalle à la fois (dalles.py).
# touch /home/claude/raw/laser/STOP pour arrêter.
cd "$(dirname "$0")/../.."; L=/home/claude/raw/laser; S=$L/STOP; T=tools/laser; M=$1
if [ -z "$M" ]; then rm -f $S; python3 -c 'import laspy, lazrs' 2>/dev/null || pip install -q laspy lazrs 2>/dev/null; for m in secteurs dalles; do setsid $T/boucle.sh $m & done; exit 0; fi
exec 8>/tmp/laser-boucle-$M; flock -n 8 || { echo "boucle $M déjà lancée"; exit 0; }
va() { nice -n 10 python3 "$@" 8>&-; local c=$?; sleep 3; return $c; }
echo "--- $(date '+%d %H:%M') début ($M)"
if [ $M = dalles ]; then
  while [ ! -e $S ]; do va $T/dalles.py --une; c=$?; case $c in 3) ;; 0) touch $L/dalles.finies; break;; *) sleep 120;; esac; done
else
  r=3; d=3
  while [ ! -e $S ]; do
    if [ $r != 0 ]; then va $T/relief.py --un; r=$?
      if [ $r = 0 ]; then va $T/couture.py && va $T/publie.py > $L/publie.log; while [ ! -e $S ]; do va $T/relief.py --centre --un; [ $? = 3 ] || break; done; fi; [ $r = 3 ] || [ $r = 0 ] || sleep 30; fi
    va $T/suite.py --un; d=$?
    if [ $r = 0 ] && [ $d != 3 ]; then [ -e $L/dalles.finies ] && break; sleep 120; fi
  done
fi
echo "--- $(date '+%d %H:%M') fin ($M)"
