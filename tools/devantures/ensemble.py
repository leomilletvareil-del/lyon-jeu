"""Même travail répété, sur un ou plusieurs cœurs (LYON_COEURS, 1 par défaut). Les ouvriers naissent par copie du processus : ils lisent l'état commun sans qu'on le leur envoie."""
import os, multiprocessing as mp
COEURS = int(os.environ.get('LYON_COEURS', '1'))
def _pret():
    import cv2; cv2.setNumThreads(1)
def carte(f, L, paquet=None):
    """[f(x) for x in L], dans l'ordre"""
    L = list(L)
    if COEURS < 2 or len(L) < 4: return [f(x) for x in L]
    with mp.get_context('fork').Pool(min(COEURS, len(L)), _pret) as p: return p.map(f, L, paquet or max(1, len(L) // (COEURS * 8)))
