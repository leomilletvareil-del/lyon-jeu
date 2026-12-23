"""Corrections de forme et de position des maquettes, mesurées au laser 2023 (exactitude.py, coupes). P (n,3) en mètres -> P. Employées par details.py et par la mesure."""
import numpy as np


def hotel_de_ville(P):
    """base juste, corniches et toits 1 m trop hauts dans la maquette ; 25 cm de décalage"""
    P = P + np.array([-.25, 0, .25]); k = P[:, 1] > 12; P[k, 1] = 12 + (P[k, 1] - 12) * .934; return P


def opera_hauteur(y):
    """verrière à sa forme exacte mais 3,40 m plus haut que dans la maquette ; la façade de pierre ne bouge pas"""
    return y + 3.4 * np.clip((y - 23.27) / .8, 0, 1)


def opera(P): P = P.copy(); P[:, 1] = opera_hauteur(P[:, 1]); return P          # pour la mesure ; details.py laisse en place statues et corniches


CLOCHER = (-50, -2.3, 14.7, 23.7, 24.5, 26.6, 27.5, 30.5, 31.9, 34.8, 60), (-50, -2.3, 18.5, 31.0, 33.0, 35.0, 35.5, 39.9, 41.2, 45.6, 70.8)
def clocher_charite(P):
    """maquette écrasée d'un quart : chaque palier (corniche, dôme, lanterne, croix) retrouve sa hauteur mesurée"""
    P = P.copy(); P[:, 1] = np.interp(P[:, 1], *CLOCHER); return P


def tour_metallique(P):
    """hauteur juste (209,4 m), axe déplacé d'un mètre et demi"""
    return P + np.array([-1.2, 0, 1.4])


TOUT = dict(hotel_de_ville=hotel_de_ville, opera=opera, clocher_charite=clocher_charite, tour_metallique=tour_metallique)
