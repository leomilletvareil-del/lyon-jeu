"""Couches t et k du relief (marche des trottoirs) d'un secteur, d'après plan.py : hauteurs de bordure mesurées par les géomètres.
usage : trottoir_secteur.py I_J …  -> eq_rues/tk/I_J.npz  {t int8 (513, 513), 1 m, unité 2 cm, > 0 côté trottoir ; k uint8 (257, 257), 2 m, mm}
        trottoir_secteur.py --centre   recopie les secteurs du centre dans public/ville/relief.pk"""
import sys, os, pickle, math
import numpy as np, cv2, shapely
from shapely.geometry import Polygon, box
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
from plan import EQ, X0, Z0, C, polys, AUTO, nombre
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def raster(g, x0, z0, pas, w, h):
    """1 aux nœuds x0 + i * pas dans la surface"""
    m = np.zeros((h, w), np.uint8)
    for p in polys(g): cv2.fillPoly(m, [np.round((np.asarray(r.coords)[:, :2] - [x0, z0]) / pas * 16).astype(np.int32) for r in [p.exterior, *p.interiors]], 1, cv2.LINE_8, 4)
    return m
def tk(P, marge=0):
    """P : plan du secteur. Tableaux (513 + 2 marge)² et (257 + marge)² ; marge en mètres, paire"""
    I, J = P['I'], P['J']; x0, z0 = X0 + I * C - marge, Z0 + J * C - marge; n = C + 2 * marge + 1; R = P['R']; o = 4; big = raster(R, x0 - 6, z0 - 6, 1 / o, (n - 1 + 12) * o + 1, (n - 1 + 12) * o + 1)
    s = (cv2.distanceTransform(1 - big, cv2.DIST_L2, 5) - cv2.distanceTransform(big, cv2.DIST_L2, 5)) / o; T = np.clip(np.round(s[6 * o:6 * o + (n - 1) * o + 1:o, 6 * o:6 * o + (n - 1) * o + 1:o] / .02), -127, 127).astype(np.int8)
    # hauteur attendue selon la voie la plus proche, puis hauteurs mesurées
    m = n // 2 + 1; gx, gz = np.meshgrid(x0 + 2. * np.arange(m), z0 + 2. * np.arange(m)); q = np.c_[gx.ravel(), gz.ravel()]; A, H = [], []
    for v in P['voies']:
        if v['pont'] or v['t'] > 7: continue
        A.append(v['XZ']); H.append(np.full(len(v['XZ']), {6: .06, 7: .04}.get(v['t'], .14)))
    K = np.full(len(q), .13)
    if A: A, H = np.concatenate(A), np.concatenate(H); d, k = cKDTree(A).query(q); w = np.clip((d - 14) / 8, 0, 1); K = H[k] * (1 - w) + .13 * w
    hb = P['bordures']
    if len(hb):
        d, k = cKDTree(hb[:, :2]).query(q, k=min(4, len(hb))); d = d.reshape(len(q), -1); k = k.reshape(len(q), -1); w = 1 / (d + .4) ** 2; v = (hb[k, 2] * w).sum(1) / w.sum(1); a = np.clip((9 - d[:, 0]) / 5, 0, 1); K = K * (1 - a) + np.maximum(v, .015) * a
    # bateaux : bordures abaissées et débouchés piétons d'OpenStreetMap
    bas = P.get('bateaux')
    if bas is not None and len(bas): d, k = cKDTree(bas[:, :2]).query(q); f = np.clip((d - bas[k, 2]) / 1.6, 0, 1); K = .02 + (K - .02) * f
    return T, np.clip(np.round(K.reshape(m, m) * 1000), 0, 255).astype(np.uint8)
def ecrit(I, J):
    P = pickle.load(open(f'{EQ}plan/{I}_{J}.pkl', 'rb')); t, k = tk(P); os.makedirs(EQ + 'tk', exist_ok=True); f = f'{EQ}tk/{I}_{J}.npz'; np.savez_compressed(f + '.tmp.npz', t=t, k=k); os.replace(f + '.tmp.npz', f); print(I, J, 'k médian', np.median(k), 'mm ; chaussée', round(float((t < 0).mean()), 3), flush=True)
def centre():
    sys.path.insert(0, RAC + '/tools/ville'); import paquet, glob
    d = paquet.lit(RAC + '/public/ville/relief.pk'); m = d['meta']; nx, nz = (m['nx'] - 1) * 2 + 1, (m['nz'] - 1) * 2 + 1; T = np.frombuffer(d['t'], np.int8).reshape(nz, nx).copy(); K = np.frombuffer(d['k'], np.uint8).reshape(m['nz'], m['nx']).copy(); n = 0
    for f in glob.glob(EQ + 'tk/*.npz'):
        I, J = map(int, os.path.basename(f)[:-4].split('_')); i, j = I * C, J * C
        if i < 0 or j < 0 or i >= nx or j >= nz: continue
        a = np.load(f); h, w = min(513, nz - j), min(513, nx - i); T[j:j + h, i:i + w] = a['t'][:h, :w]; h, w = min(257, m['nz'] - j // 2), min(257, m['nx'] - i // 2); K[j // 2:j // 2 + h, i // 2:i // 2 + w] = a['k'][:h, :w]; n += 1
    f = RAC + '/public/ville/relief.pk'; paquet.ecrit(f + '.tmp', {'meta': (m, 'json'), 'h': (d['h'], 'bin.gz'), 'p': (d['p'], 'bin.gz'), 't': (T, 'bin.gz'), 'k': (K, 'bin.gz')}); os.replace(f + '.tmp', f); print('relief.pk :', n, 'secteurs', os.path.getsize(f) // 1024, 'Ko')
if __name__ == '__main__':
    if sys.argv[1:] == ['--centre']: centre()
    else:
        for a in sys.argv[1:]: ecrit(*map(int, a.split('_')))
