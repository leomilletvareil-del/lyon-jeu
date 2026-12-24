"""Hauteur des trottoirs : couches ajoutées à relief.pk (à refaire après classes.py).
 t : distance signée à la bordure de chaussée, 1 m, int8, 1 unité = 2 cm (> 0 : côté trottoir) ; k : hauteur du trottoir, 2 m, uint8, 1 unité = 1 mm"""
import pickle, cv2
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from commun import *
import relief as RL
D = pickle.load(open(EQ + 'chaussees.pkl', 'rb')); d = np.load(RAW + 'relief_1m.npz'); NX, NZ = X1 - X0 + 1, Z1 - Z0 + 1
# hauteur de bordure selon la voie la plus proche : 13 cm, 6 cm en zone de rencontre, 3 cm pour une desserte
Hb = np.zeros((NZ, NX), np.float32); 
for niv, h in ((7, .03), (6, .07), (5, .13)):
    g = shapely.union_all([v['G'] for v in D['voies'] if (v['t'] == niv if niv > 5 else v['t'] <= 5) and not v['pont']]); Hb[masque(g) > 0] = h
cz = masque(D['chaussee'].buffer(.3)); Hb[(cz > 0) & (Hb == 0)] = .13
vide = (Hb == 0); dist, idx = ndi.distance_transform_edt(vide, return_indices=True)
near = Hb[tuple(idx)]; w = np.clip((dist - 3) / 6, 0, 1); K = near * (1 - w) + .13 * w; K = cv2.blur(K.astype(np.float32), (3, 3))
# bateaux : passages piétons, et débouchés des rues piétonnes
bas = [b for b in D['bas']]
for p, g, c in osm():
    if g.geom_type == 'LineString' and p.get('highway') in ('pedestrian', 'cycleway') and g.length > 6:
        for q in (g.coords[0], g.coords[-1]):
            if D['chaussee'].distance(Point(q)) < 1.5: bas.append((q[0], q[1], 3.2 if p['highway'] == 'pedestrian' else 1.6))
b = np.array(bas); gx, gz = np.meshgrid(np.arange(X0, X1 + 1), np.arange(Z0, Z1 + 1))
t = cKDTree(b[:, :2]); r, i = t.query(np.c_[gx.ravel(), gz.ravel()], k=2, distance_upper_bound=9)
f = np.ones(len(r))
for q in (0, 1):
    ok = np.isfinite(r[:, q]); rr = b[i[ok, q], 2]; f[ok] = np.minimum(f[ok], np.clip((r[ok, q] - rr) / 1.6, 0, 1))
f = f.reshape(K.shape).astype(np.float32); K = .02 + (K - .02) * f; np.savez_compressed(EQ + 'trottoir_1m.npz', K=K)
# distance signée, calculée sur une image à 0,25 m par bandes
S = np.zeros((NZ, NX), np.int8)
for j0 in range(0, NZ, 256):
    n = min(256, NZ - j0); m = masque(D['chaussee'].intersection(box(X0 - 9, Z0 + j0 - 8, X1 + 9, Z0 + j0 + n + 8)), .25, X0, Z0 + j0 - 6, (NX - 1) * 4 + 1, (n + 12) * 4)
    s = (cv2.distanceTransform(1 - m, cv2.DIST_L2, 5) - cv2.distanceTransform(m, cv2.DIST_L2, 5)) * .25
    S[j0:j0 + n] = np.clip(np.round(s[24:24 + n * 4:4, ::4] / .02), -127, 127)
RL.sortie(d['h'], d['p'], marche={'t': (S, 'bin.gz'), 'k': (np.round(K[::2, ::2] * 1000).clip(0, 255).astype(np.uint8), 'bin.gz')}, faits='12345679')
