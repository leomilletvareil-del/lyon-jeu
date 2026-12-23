#!/bin/bash
# File d'attente des travaux lourds, commune à toutes les équipes (2 cœurs, 8 Go : au-delà, la machine échange sur le disque et tout ralentit).
#   tools/verrou.sh <commande…>        essais courts, servis dans l'ordre d'arrivée : 1 place pour les images (photo.mjs, smoke.mjs, navigateur), 1 place pour le reste
#   tools/verrou.sh --fond <commande…> longs calculs : 1 place, priorité basse (façades et photos de rue ont chacune la leur)
# Rien ne démarre tant qu'il reste moins de 1,3 Go de mémoire libre. Tout script qui prend plus de 500 Mo doit passer par ici, même s'il est court.
FOND=0; if [ "$1" = "--fond" ]; then FOND=1; shift; fi
case "$*" in *facades/ville.py*|*facades/segmente.py*|*boutiques/interieurs.py*|*sol/maillage.py*|*immeubles_rapide.py*|*ville/immeubles.py*|*ville_entiere*|*lidar*|*officiel*|*devantures/rues.py*) FOND=1;; esac
memoire() { local k=0; while [ "$(awk '/MemAvailable/{print int($2/1024)}' /proc/meminfo)" -lt "$1" ] && [ $k -lt 200 ]; do sleep 3; k=$((k+1)); done; }
if [ $FOND = 1 ]; then
  F=/tmp/lyon-verrou-fond; P=19; G=12
  case "$*" in *facades/ville.py*) F=/tmp/lyon-verrou-facades; P=15; G=8;; *devantures/rues.py*) F=/tmp/lyon-verrou-devantures; P=5; G=2;; *sol/atelier.sh*|*ville_entiere*) F=/tmp/lyon-verrou-rues; P=0; G=0;; esac   # 23 décembre 15 h 25 : les façades du centre sont faites, tout Lyon passe par la ferme GitHub ; ici, les essais du jeu d'abord
  exec 9>$F
  while ! flock -n 9; do sleep 3; done
  memoire 1300
  echo $G > /proc/self/autogroup 2>/dev/null   # le noyau partage le processeur entre sessions : « nice » seul ne joue qu'à l'intérieur d'une session
  nice -n $P "$@"; exit $?
fi
C=2; case "$*" in *photo.mjs*|*smoke.mjs*|*studio.mjs*|*tour.mjs*|*playwright*|*chrom*|*tour.sh*) C=1;; esac
# un ticket par demande ; les tickets des processus morts sont retirés
T=/tmp/lyon-file-$C; mkdir -p $T; t=$T/$(date +%s%N)-$$; : > "$t"; trap 'rm -f "$t"' EXIT
while :; do
  [ -e "$t" ] || : > "$t"   # ticket effacé par un ménage : on le refait
  for f in "$T"/*; do [ -e "$f" ] && ! kill -0 "${f##*-}" 2>/dev/null && rm -f "$f"; done
  if [ "$(ls "$T" | sort | head -1)" = "${t##*/}" ]; then
    exec 9>/tmp/lyon-verrou-$C
    if flock -n 9; then rm -f "$t"; memoire 1300; [ $C = 1 ] && echo -7 > /proc/self/autogroup 2>/dev/null; "$@"; exit $?; fi   # les images sont le goulot de tous : elles passent devant
  fi
  sleep 1
done
