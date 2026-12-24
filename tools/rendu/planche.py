"""Planche « vrai, avant, après » : python3 tools/rendu/planche.py [sortie.jpg]
Avant : shots/lumiere/brut/<vue>-a.jpg (ou <vue>.jpg) ; après : shots/lumiere/apres/<vue>.jpg ; vrai : shots/compare/vrai_<vue>.jpg (Panoramax, Licence Ouverte 2.0)."""
import sys, os, cv2, numpy as np
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'shots'); W, H = 640, 360
LIEUX = ['rue_victor_hugo', 'rue_president_edouard_herriot', 'place_des_jacobins', 'quai_saint_antoine', 'rue_emile_zola', 'rue_gasparin', 'rue_de_brest', 'place_des_terreaux']
HEURES = [('m_republique', 'matin'), ('j_republique', 'apres-midi'), ('o_republique', 'heure doree'), ('o_quai', 'heure doree'), ('c_republique', 'crepuscule'), ('c_quai', 'crepuscule'), ('n_republique', 'nuit'), ('n_victor_hugo', 'nuit'), ('n_terreaux', 'nuit'), ('p_republique', 'pluie'), ('p_quai', 'pluie'), ('pn_victor_hugo', 'nuit, pluie')]
def lit(*f):
    for x in f:
        im = cv2.imread(os.path.join(D, x))
        if im is not None: return cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA if im.shape[1] > W else cv2.INTER_CUBIC)
    return np.zeros((H, W, 3), np.uint8)
def dit(im, t): (l, h), _ = cv2.getTextSize(t, 0, .5, 1); cv2.rectangle(im, (0, 0), (l + 16, h + 14), (20, 20, 20), -1); cv2.putText(im, t, (8, h + 7), 0, .5, (255, 255, 255), 1, cv2.LINE_AA); return im
L = [np.hstack([dit(lit(f'compare/vrai_{v}.jpg'), v.replace('_', ' ') + ' : vrai'), dit(lit(f'lumiere/brut/{v}-a.jpg'), 'avant'), dit(lit(f'lumiere/apres/{v}.jpg'), 'apres')]) for v in LIEUX]
P = [np.hstack([dit(lit(*([f'lumiere/brut2/{v}.jpg'] if v[0] == 'c' else [f'lumiere/brut/{v}-a.jpg', f'lumiere/brut/{v}.jpg', f'lumiere/brut2/{v}.jpg'])), f'{v.split(chr(95), 1)[1]}, {h} : ' + ('avant' if not v.startswith('pn') else 'pas d image avant')), dit(lit(f'lumiere/apres/{v}.jpg'), 'apres')]) for v, h in HEURES]
s = sys.argv[1] if len(sys.argv) > 1 else os.path.join(D, 'lumiere', 'planche_lieux.jpg'); cv2.imwrite(s, np.vstack(L), [1, 86]); cv2.imwrite(s.replace('lieux', 'heures'), np.vstack(P), [1, 86]); print(s)
