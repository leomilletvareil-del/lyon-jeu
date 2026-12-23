"""Volumes d'essai pour lab/rues.js : [y du pied, hauteur, contour]"""
import pickle, json
from commun import *
R = Relief(); out = []
for g, h, y in pickle.load(open(EQ + 'emprises.pkl', 'rb'))['l']:
    for q in polys(g):
        if q.area < 8 or h < 2.2: continue
        q = shapely.geometry.polygon.orient(q.simplify(.15), 1); c = np.array(q.exterior.coords)[:-1]; b = float(R.sol(*c.T).min()); out.append([round(b, 1), round(min(h, 60) if y == y else h, 1), [round(float(v), 2) for v in c.ravel()]])
json.dump(out, open(RAC + '/shots/rues/boites.json', 'w')); print(len(out))
