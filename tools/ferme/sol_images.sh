#!/bin/bash
# Après la récolte d'un envoi du sol : images de contrôle du vrai jeu et des lieux d'essai, sur la ferme, en quatre lots. Survit à l'arrêt des équipes.
#   nohup setsid tools/ferme/sol_images.sh sol/centre-reste-214403 shots/rues/soir > /tmp/sol_images.log 2>&1 &
cd "$(dirname "$0")/../.."; B=$1; S=${2:-shots/rues/soir}; [ -n "$B" ] || { sed -n 2,3p "$0"; exit 2; }
echo "$(date +%H:%M:%S) j'attends la fin de $B"; while pgrep -f "sol_recolte.sh $B" > /dev/null; do sleep 30; done
echo "$(date +%H:%M:%S) récolte finie, images"; exec tools/ferme/images.sh rues-soir "$S" '[
 {"vues":"bellecour,terreaux,quai_saint_antoine,saint_jean,grande_cote,jacobins","t":"1280x720"},
 {"page":"lab/rues.js","vues":"lafayette,blandan,tremie,tremie_dedans,tunnel_cr,tunnel_cr_dedans","t":"1280x720","p":"facades=1"},
 {"page":"lab/rues.js","vues":"v_place_des_terreaux,v_rue_merciere,v_rue_emile_zola,v_rue_saint_jean,v_montee_de_la_grande_cote,v_rue_de_la_republique","t":"1280x720","p":"facades=1"},
 {"fumee":["--mobile","--iphone","--memoire","--q","legere"]}]'
