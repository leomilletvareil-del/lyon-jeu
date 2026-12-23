"""Planche « vrai, avant, après » : python3 tools/rendu/planche.py [sortie.jpg]
Avant : shots/lumiere/brut/<vue>-a.jpg (ou <vue>.jpg) ; après : shots/lumiere/apres/<vue>.jpg ; vrai : shots/compare/vrai_<vue>.jpg (Panoramax, Licence Ouverte 2.0)."""
import sys, os, cv2, numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'shots'); W, H = 640, 360
LIEUX = ['rue_victor_hugo', 'rue_president_edouard_herriot', 'place_des_jacobins', 'quai_saint_antoine', 'rue_emile_zola', 'rue_gasparin', 'rue_de_brest', 'place_des_terreaux']
HEURES = [('m_republique', 'matin'), ('o_quai', 'heure dorée'), ('c_republique', 'crépuscule'), ('n_republique', 'nuit'), ('n_victor_hugo', 'nuit'), ('p_republique', 'pluie'), ('p_quai', 'pluie'), ('n_terreaux', 'nuit')]
def lit(*f):
    for x in f:
        im = cv2.imread(os.path.join(D, x))
        if im is not None: return cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA if im.shape[1] > W else cv2.INTER_CUBIC)
    return np.zeros((H, W, 3), np.uint8)
def dit(im, t): cv2.putText(im, t, (10, 22), 0, .55, (0, 0, 0), 4); cv2.putText(im, t, (10, 22), 0, .55, (255, 255, 255), 1, cv2.LINE_AA); return im
L = [np.hstack([dit(lit(f'compare/vrai_{v}.jpg'), v.replace('_', ' ') + ' : vrai'), dit(lit(f'lumiere/brut/{v}-a.jpg'), 'avant'), dit(lit(f'lumiere/apres/{v}.jpg'), 'apres')]) for v in LIEUX]
P = [np.hstack([dit(lit(f'lumiere/brut/{v}-a.jpg', f'lumiere/brut/{v}.jpg'), f'{v[2:]}, {h} : avant'), dit(lit(f'lumiere/apres/{v}.jpg'), 'apres')]) for v, h in HEURES]
s = sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'lumiere', 'planche_lieux.jpg'); cv2.imwrite(s, np.vstack(L), [1, 86]); cv2.imwrite(s.replace('lieux', 'heures'), np.vstack(P), [1, 86]); print(s)
