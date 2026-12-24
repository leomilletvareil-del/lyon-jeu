"""Trous du sol fabriqué, cherchés au calcul : chaque tuile de 128 m vue du dessus à 12,5 cm, faces tournées vers le haut seulement (comme la carte graphique) ; une tache vide de 0,06 à 60 m2 hors des immeubles est un trou par lequel on voit le ciel.
usage : trous.py [I_J …] [--ville] [--n 40] [--sortie fichier.json]      (SOL_SORTIE=dossier : lit les paquets d'essai)"""
import sys, os, json, math, pickle, glob
import numpy as np, numba as nb, shapely
from shapely import STRtree
sys.argv0 = sys.argv; import apercu as A
from scipy import ndimage as ndi
@nb.njit(cache=True)
def coche(P, I, M, ox, oz, e):
    """coche les points de la grille couverts par un triangle tourné vers le haut ; dos = 2 si seule une face retournée passe là"""
    n = M.shape[0]
    for t in range(len(I)):
        a, b, c = P[I[t, 0]], P[I[t, 1]], P[I[t, 2]]; x0, z0, x1, z1, x2, z2 = (a[0] - ox) * e, (a[2] - oz) * e, (b[0] - ox) * e, (b[2] - oz) * e, (c[0] - ox) * e, (c[2] - oz) * e
        ar = (x1 - x0) * (z2 - z0) - (x2 - x0) * (z1 - z0)
        if abs(ar) < 1e-7: continue
        v = 1 if ar < 0 else 2; i0, i1 = max(0, int(math.floor(min(x0, x1, x2) - .5))), min(n - 1, int(math.ceil(max(x0, x1, x2)))); j0, j1 = max(0, int(math.floor(min(z0, z1, z2) - .5))), min(n - 1, int(math.ceil(max(z0, z1, z2))))
        for j in range(j0, j1 + 1):
            for i in range(i0, i1 + 1):
                if M[j, i] == 1: continue
                px, pz = i + .5, j + .5; u = ((px - x0) * (z2 - z0) - (x2 - x0) * (pz - z0)) / ar; w = ((x1 - x0) * (pz - z0) - (px - x0) * (z1 - z0)) / ar
                if u >= -.02 and w >= -.02 and u + w <= 1.02: M[j, i] = v
def secteur(q, B, tb, E=8, bord=1.):
    I, J = map(int, q.split('_')); d = A.secteur(I, J); T = []
    if d is None or d[0] is None: return None
    d, m = d[0], d[1]
    for k, e in m['t'].items():
        if not e or not e[0]: continue
        i, j = map(int, k.split('_')); o = A.tuile(m, bytes(d[f'{k}_0']), e[0], i, j); ox, oz = A.X0 + i * 128., A.Z0 + j * 128.; M = np.zeros((128 * E, 128 * E), np.uint8); a = o['nappe']; coche(a['P'].astype(np.float64), a['I'].astype(np.int64), M, ox, oz, float(E))
        for g, P, *_r in o.get('murs', []): coche(np.asarray(P, np.float64), np.asarray(_r[2], np.int64), M, ox, oz, float(E))
        L, n = ndi.label(M != 1)
        if not n: continue
        s = np.bincount(L.ravel())[1:]; bo = ndi.find_objects(L); ok = [r for r in range(n) if .06 * E * E < s[r] < 60 * E * E]
        for r in ok:
            jj, ii = np.nonzero(L[bo[r]] == r + 1); x, z = ox + (ii + bo[r][1].start + .5) / E, oz + (jj + bo[r][0].start + .5) / E; pt = shapely.points(x, z); k_ = tb.query(shapely.box(x.min(), z.min(), x.max(), z.max()), 'dwithin', .4); de = np.ones(len(x), bool)
            for h in k_: de &= shapely.distance(pt, B[h]) > .3
            ar = de.sum() / E / E
            if ar < .06: continue
            g = np.zeros((np.ptp(jj) + 3, np.ptp(ii) + 3), bool); g[jj[de] - jj.min() + 1, ii[de] - ii.min() + 1] = 1; ep = float(ndi.distance_transform_edt(g).max()) / E * 2; dos = float((M[bo[r]][jj, ii][de] == 2).mean())
            if ep >= .12: T.append(dict(s=q, x=round(float(x[de].mean()), 2), z=round(float(z[de].mean()), 2), m2=round(float(ar), 2), large=round(ep, 2), dos=round(dos, 2)))
    return T
if __name__ == '__main__':
    a = sys.argv[1:]; opt = lambda n, d: a[a.index(n) + 1] if n in a else d; N = int(opt('--n', 40)); F = opt('--sortie', None); S = [q for q in a if q.lstrip('-')[:1].isdigit() and '_' in q] or ([os.path.basename(f)[2:-3] for f in sorted(glob.glob(A.D + 't_*.pk'))] if '--ville' in a else [f'{i}_{j}' for i in range(4) for j in range(6)])
    B = [g for g, h, y in pickle.load(open(A.EQ + 'emprises.pkl', 'rb'))['l']]; tb = STRtree(B); T = []; k = 0
    for q in S:
        t = secteur(q, B, tb)
        if t is None: continue
        k += 1; T += t; print(q, len(t), 'trous', round(sum(u['m2'] for u in t), 1), 'm2', 'dont faces retournées', sum(u['dos'] > .5 for u in t), flush=True)
    T.sort(key=lambda u: -u['m2']); print(len(T), 'trous dans', k, 'secteurs')
    for u in T[:N]: print(f"  {u['m2']:6.2f} m2  large {u['large']:.2f}  [{u['x']}, {u['z']}]  {u['s']}" + ('  face retournée' if u['dos'] > .5 else ''))
    if F: json.dump(T, open(F, 'w'))
