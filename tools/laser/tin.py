"""Modèle de terrain 2018 -> grille générale au pas de 1 m (altitude du jeu), un arrondissement à la fois.
usage : tin.py <arr>   ajoute l'arrondissement à /home/claude/raw/laser/tin/h_1m.npy (NZ x NX, float32, NaN = rien ; triangles qui se superposent : le plus bas)"""
import pickle, gc, time
import numba as nb
from commun import *
F = LAS + 'tin/h_1m.npy'
@nb.njit(cache=True)
def raster(T, M, x0, z0):
    nz, nx = M.shape
    for t in range(len(T)):
        ax, ay, az = T[t, 0]; bx, by, bz = T[t, 1]; cx, cy, cz = T[t, 2]
        if min(ay, by, cy) < 100 or max(ay, by, cy) > 420: continue
        d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
        if abs(d) < 1e-6: continue
        i0 = max(0, int(np.ceil(min(ax, bx, cx) - x0))); i1 = min(nx - 1, int(np.floor(max(ax, bx, cx) - x0)))
        j0 = max(0, int(np.ceil(min(az, bz, cz) - z0))); j1 = min(nz - 1, int(np.floor(max(az, bz, cz) - z0)))
        for j in range(j0, j1 + 1):
            z = z0 + j
            for i in range(i0, i1 + 1):
                x = x0 + i; u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d; v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; w = 1 - u - v
                if u >= -1e-4 and v >= -1e-4 and w >= -1e-4:
                    y = u * ay + v * by + w * cy - 168.0
                    if np.isnan(M[j, i]) or y < M[j, i]: M[j, i] = y
def principal(a):
    t = time.time(); os.makedirs(LAS + 'tin', exist_ok=True)
    if not os.path.exists(F):
        M = np.lib.format.open_memmap(F + '.tmp.npy', mode='w+', dtype=np.float32, shape=(NZ, NX)); M[:] = np.nan; M.flush(); del M; os.replace(F + '.tmp.npy', F)
    gc.disable(); o = pickle.load(open(RAW + f'pkl/tin_{a}.pkl', 'rb')); T = []
    for ob in o:
        for s in ob['surfs']:
            r = s['rings'][0]
            for i in range(1, len(r) - 2): T.append(r[[0, i, i + 1]])
    T = np.array(T, np.float64); del o; gc.enable()
    M = np.lib.format.open_memmap(F, mode='r+'); raster(T, M, GX0, GZ0); M.flush()
    q = T.reshape(-1, 3); print(a, len(T), 'triangles', q.min(0).round(1), q.max(0).round(1), 'couvert', int(np.isfinite(M).sum()) / 1e6, 'km2', round(time.time() - t, 1), 's', flush=True)
if __name__ == '__main__': principal(sys.argv[1])
