"""Relief à 1 m de l'équipe LASER (raw/laser/relief/r_I_J.npz : h sol, p tablier ou NaN, eau niveau ou NaN), lu en n'importe quels points."""
import os, functools
import numpy as np
D = '/home/claude/raw/laser/relief/'; X0, Z0, C = -1280, -2176, 512
@functools.lru_cache(24)
def secteur(I, J):
    f = f'{D}r_{I}_{J}.npz'
    if not os.path.exists(f): return None
    z = np.load(f); return {k: z[k] for k in ('h', 'p', 'eau')}
def lit(k, x, z, vide=np.nan):
    """valeurs de la couche k (interpolées ; NaN là où un des quatre voisins manque)"""
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); o = np.full(x.shape, vide, float); I, J = np.floor((x - X0) / C).astype(int), np.floor((z - Z0) / C).astype(int)
    for i, j in set(zip(I.ravel().tolist(), J.ravel().tolist())):
        d = secteur(i, j)
        if d is None: continue
        m = (I == i) & (J == j); a = d[k]; n = a.shape[0]; u, v = np.clip(x[m] - X0 - i * C, 0, n - 1.0001), np.clip(z[m] - Z0 - j * C, 0, n - 1.0001); iu, iv = u.astype(int), v.astype(int); fu, fv = u - iu, v - iv
        iu1, iv1 = np.minimum(iu + 1, n - 1), np.minimum(iv + 1, n - 1); o[m] = (a[iv, iu] * (1 - fu) + a[iv, iu1] * fu) * (1 - fv) + (a[iv1, iu] * (1 - fu) + a[iv1, iu1] * fu) * fv
    return o
def sol(x, z):
    """altitude du sol ; hors des secteurs connus : la valeur du bord le plus proche"""
    o = lit('h', x, z); m = ~np.isfinite(o)
    if m.any():
        x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float)); o = np.array(o); q = lambda t: t[~m]; o[m] = np.interp(np.arange(m.sum()), [0], [np.nanmean(q(o)) if (~m).any() else 0.])
    return o
def grille(k, x0, z0, nx, nz):
    """tableau (nz, nx) des valeurs aux points entiers à partir de (x0, z0) ; NaN là où rien n'est connu"""
    o = np.full((nz, nx), np.nan, np.float32); x0, z0 = int(round(x0)), int(round(z0))
    for I in range((x0 - X0) // C, (x0 + nx - 1 - X0) // C + 1):
        for J in range((z0 - Z0) // C, (z0 + nz - 1 - Z0) // C + 1):
            d = secteur(I, J)
            if d is None: continue
            a = d[k]; i, j = X0 + I * C - x0, Z0 + J * C - z0; i0, j0, i1, j1 = max(0, i), max(0, j), min(nx, i + a.shape[1]), min(nz, j + a.shape[0]); o[j0:j1, i0:i1] = a[j0 - j:j1 - j, i0 - i:i1 - i]
    return o
def masque(k, x0, z0, x1, z1):
    """la couche k est-elle connue, point par point (grille de 1 m)"""
    return np.isfinite(grille(k, x0, z0, int(round(x1 - x0)) + 1, int(round(z1 - z0)) + 1)).astype(np.uint8)
