#!/bin/bash
# Maille toute la ville, secteur par secteur (chacun dure quelques secondes : pas besoin du verrou). À lancer après « maillage.py prepa ».
cd "$(dirname "$0")/../.."
for s in 1_3 2_3 2_2 1_2 2_4 1_4 2_1 1_1 2_0 1_0 3_2 3_3 3_1 0_3 0_2 0_4 3_0 0_1 0_0 3_4 4_0 4_1 4_2 4_3 4_4 0_5 1_5 2_5 3_5 4_5; do python3 -W ignore tools/sol/maillage.py $s; done
