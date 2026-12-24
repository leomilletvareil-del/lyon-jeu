"""Voyageurs et conducteurs figés, vus à travers les vitres : corps de l'équipe MOUVEMENT (Rocketbox, licence MIT, voir docs/credits/gens.md) posés assis, au volant ou debout,
couleurs des images rangées dans les sommets. Origine : milieu du bassin ; z devant, y en haut, x à gauche.
    cd tools/vehicules && nice python3 -W ignore voyageurs.py  ->  atelier/voyageurs.glb, puis  node tools/vehicules/compresse.mjs voyageurs
Matières : 0 = couleur de l'image (peau, cheveux, chaussures) ; 22 haut, 23 bas : teinte tirée au sort par le jeu, l'image ne donne que les plis."""
import os, sys, json, numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); GENS = os.path.join(ICI, '../gens'); sys.path.insert(0, GENS); os.chdir(GENS)
from commun import OS, IP, BRUT, SEXE, NB_ if False else OS, IP, BRUT, SEXE
