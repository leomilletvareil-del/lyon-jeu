"""Emprise des chaussées d'un secteur (image 0/1), d'après la couche officielle des bords de chaussée et les axes d'OpenStreetMap.
Sert à retirer la hauteur des trottoirs du relief tant que les couches t et k de l'équipe RUES ne sont pas faites pour le secteur."""
import pickle, cv2, shapely
from scipy import ndimage as ndi
from commun import *
F = LAS + 'bords.pkl'
def bords():
    """[(boîte, points)]"""
    if os.path.exists(F): return pickle.load(open(F, 'rb'))
    L = []
    for f in json.load(open(OFF + 'couches/bords_chaussee.geojson'))['features']:
        for c in f['geometry']['coordinates'] if f['geometry']['type'][0] == 'M' else [f['geometry']['coordinates']]:
            q = np.asarray(c, float)[:, :2]; q = np.stack([q[:, 0] - OX, OY - q[:, 1]], 1)
            for i in range(0, len(q) - 1, 60): r = q[i:i + 61]; L.append((*r.min(0), *r.max(0), r.astype(np.float32)))
    pickle.dump(L, open(F + '.tmp', 'wb')); os.replace(F + '.tmp', F); return L
class Chaussees:
    def __init__(s, voies): s.b = bords(); s.v = voies; s.bb = np.array([q[:4] for q in s.b]); s.vb = np.array([q[0] for q in voies])
    def image(s, x0, z0, n, o=4):
        """n x n nœuds au pas de 1 m -> image (n-1)*o+1 au pas 1/o ; 1 = chaussée"""
        N = (n - 1) * o + 1; x1, z1 = x0 + n - 1, z0 + n - 1; f = lambda q: np.round((np.asarray(q) - [x0, z0]) * o * 16).astype(np.int32)
        mur = np.zeros((N, N), np.uint8); k = (s.bb[:, 0] < x1) & (s.bb[:, 2] > x0) & (s.bb[:, 1] < z1) & (s.bb[:, 3] > z0)
        cv2.polylines(mur, [f(s.b[i][4]) for i in np.nonzero(k)[0]], False, 1, 1, cv2.LINE_8, 4); axe = np.zeros((N, N), np.uint8); pres = np.zeros((N, N), np.uint8)
        for i in np.nonzero((s.vb[:, 0] < x1) & (s.vb[:, 2] > x0) & (s.vb[:, 1] < z1) & (s.vb[:, 3] > z0))[0]:
            b, l, q, pont, tunnel = s.v[i][:5]
            if tunnel: continue
            cv2.polylines(axe, [f(q)], False, 1, 1, cv2.LINE_8, 4); cv2.polylines(pres, [f(q)], False, 1, int(min(l + 4, 30) * o), cv2.LINE_8, 4)
        lab, m = ndi.label(mur == 0); a = np.bincount(lab.ravel(), minlength=m + 1); c = np.bincount(lab[axe > 0], minlength=m + 1); ok = (c / o * 13 > .22 * a / o ** 2) & (c > 6 * o); ok[0] = False   # assez d'axe pour la surface : c'est une rue
        R = (ok[lab] | (mur > 0)) & (pres > 0); R = cv2.morphologyEx(R.astype(np.uint8), cv2.MORPH_OPEN, np.ones((o + 1, o + 1), np.uint8)); return R
