#!/bin/bash
# Refait toutes les armes : modèles, masque cuit, version de loin, compression. Long (20 à 40 min) : tools/verrou.sh --fond tools/armes/tout.sh [noms séparés par des virgules]
cd "$(dirname "$0")/../.."
L=${1:-pistolet,gros_pistolet,revolver,impulsion,pm,pompe,assaut,carabine,precision,mitrailleuse,lance_grenades,lance_roquettes,couteau,batte,cle,matraque,pied_de_biche,bouteille,grenade,fumigene,cocktail,bombe,point_rouge,lunette,silencieux,lampe,laser}
for n in ${L//,/ }; do python3 -W ignore tools/armes/modeles.py $n --cuit 2>&1 | grep -E "total|cuit|Error|error"; done
node tools/armes/compresse.mjs ${L//,/ } 2>&1 | grep -E "triangles|loin|total|rror"
