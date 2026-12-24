#!/bin/bash
# Retélécharge les photos d'un arrondissement (2 à 4 Go, une à deux minutes) : tools/ville/maquette.sh 8
# Les géométries déjà lues sont dans /home/claude/raw/pkl/ ; seules les images manquent quand le dossier a été effacé pour faire de la place.
set -e; for n in "$@"; do a=$([ "$n" = 1 ] && echo 1ER || echo ${n}EME); d=/home/claude/raw/maq/$a; if ls $d/LYON_${a}_2018/LYON_${a}_BATI_2018_appearance/*.jpg >/dev/null 2>&1; then echo "$a déjà là"; continue; fi
z=/home/claude/raw/maquette/LYON_$a.zip; mkdir -p $d; curl -s -f -L --retry 6 --retry-delay 10 -o $z https://download.data.grandlyon.com/files/grandlyon/imagerie/2018/maquette/LYON_${a}_2018.zip; (cd $d && unzip -q -o $z -x "*Thumbs.db" "*_TIN_2018_appearance/*" || true); rm -f $z; echo "$a prêt"; done
