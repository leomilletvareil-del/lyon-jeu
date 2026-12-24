#!/bin/bash
# Dernière étape du relief, quand tous les r_I_J.npz sont là : ponts manquants, recalage sur les points levés, raccords entre secteurs, publication, tunnels, contrôle avec le lecteur du jeu.
#   tools/laser/finit.sh       journal : /home/claude/raw/laser/finit.log
cd "$(dirname "$0")/../.."; T=tools/laser; set -e; exec > /home/claude/raw/laser/finit.log 2>&1
date; python3 $T/ouvrages.py; date; python3 $T/couture.py --recale; date; python3 $T/publie.py; date; node $T/controle.mjs | tee /home/claude/raw/laser/controle.txt | grep -v '^     ' || true
python3 $T/tunnels.py | head -3; python3 $T/structures.py | head -1; date; echo FINI
