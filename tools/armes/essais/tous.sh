#!/bin/bash
# Tous les essais sans navigateur de l'équipe ARMES, l'un après l'autre (3 à 6 min) : tools/verrou.sh tools/armes/essais/tous.sh > /tmp/essais.log
cd "$(dirname "$0")/../../.."; E=tools/armes/essais
for t in balles projectiles mur silhouette sac son "combat 1,3,4,5,6" "combat 2" commandes armurerie stand route jeu riposte "rue 274 -500 60"; do set -- $t; n=$1; shift; echo "== $n $*"; timeout 280 node $E/$n.mjs "$@" 2>&1 | grep -E "RATÉ|OK :|ÉCHEC|rror|étoiles|durées| s ; police" | cut -c1-420; done
echo "== vues"; timeout 280 node tools/armes/studio.mjs vues 2>&1 | grep -E "FAUTES|aucune faute|erreurs|aucune erreur|ÉCHEC|inconnue" | cut -c1-300; echo fini
