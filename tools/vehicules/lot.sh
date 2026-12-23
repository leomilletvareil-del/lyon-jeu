#!/bin/bash
# Fabrique plusieurs modèles à la suite (appelé par tout.sh sous un seul verrou).
cd "$(dirname "$0")/../.."
for n in "$@"; do nice -n 5 python3 tools/vehicules/fabrique.py $n && nice -n 5 node tools/vehicules/compresse.mjs $n || echo "ECHEC $n"; rm -f /home/claude/raw/eq_vehicules/atelier/$n.glb; done
