#!/bin/bash
# Met en service le nouveau sol, les nouveaux arbres et le nouveau mobilier. À lancer une fois, quand les 30 secteurs du centre sont faits et vérifiés en images.
#   tools/sol/bascule.sh          met en service        tools/sol/bascule.sh retour      revient à l'ancien sol (et aux trottoirs d'avant dans le relief)
set -e; cd "$(dirname "$0")/../.."; F=public/ville/sol/bascule_0_0.json
if [ "$1" = retour ]; then rm -f $F; python3 tools/sol/tk_relief.py --rend; [ -e /home/claude/raw/eq_rues/relief_avant/relief.pk ] && cp /home/claude/raw/eq_rues/relief_avant/relief.pk public/ville/relief.pk; python3 tools/index_ville.py > /dev/null; echo "ancien sol remis"; exit 0; fi
for I in 0 1 2 3 4; do for J in 0 1 2 3 4 5; do for c in t m v p; do [ -s public/ville/sol/${c}_${I}_$J.pk ] || { echo "manque ${c}_${I}_$J.pk : rien n'est changé"; exit 1; }; done; [ -s /home/claude/raw/eq_rues/tk/${I}_$J.npz ] || { echo "manque tk ${I}_$J : rien n'est changé"; exit 1; }; done; done
mkdir -p /home/claude/raw/eq_rues/relief_avant; [ -e /home/claude/raw/eq_rues/relief_avant/relief.pk ] || cp public/ville/relief.pk /home/claude/raw/eq_rues/relief_avant/relief.pk
python3 -W ignore tools/sol/trottoir_secteur.py --centre; python3 -W ignore tools/sol/tk_relief.py --publie
echo "{\"quand\": \"$(date '+%d/%m %H:%M')\"}" > $F.tmp; mv $F.tmp $F; python3 tools/index_ville.py | tail -1; echo "nouveau sol en service : $(ls public/ville/sol/t_*.pk | wc -l) secteurs"
