#!/bin/bash
# Régénère tout public/assets/gens à partir des fichiers bruts (≈ 6 min). Voir docs/equipes/gens.md.
cd "$(dirname "$0")/../.." || exit 1; I=$(cat tools/gens/choisis.txt)
[ "$1" = vite ] || { node tools/gens/exporte.mjs; python3 tools/gens/etoffes.py; }
python3 tools/gens/variantes.py   # corps repris sous un autre nom (femmes âgées)
for g in $(echo $I | xargs -n 7 | tr ' ' ','); do python3 tools/gens/avatars.py ${g//,/ } > /dev/null && python3 tools/gens/textures.py ${g//,/ } > /dev/null || { echo "ERREUR $g"; exit 1; }; done
python3 tools/gens/lod_prepare.py && node tools/gens/lod.mjs && python3 tools/gens/emballe.py; du -sk public/assets/gens
