"""Hauteur du sol du jeu, lue comme le fait src/core/relief.js : public/ville/relief/r_I_J.pk (2 m) s'il existe, sinon relief.pk (centre), sinon rien.
   S = Sol(); S.h(xs, zs) -> altitudes (NaN là où le relief n'est pas encore fait) ; trottoirs compris."""
import os, functools, numpy as np
from paquet import lit
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))) + '/public/ville/'
TX0, TZ0, COTE = -1280., -2176., 512.
class Grille:
    def __init__(s, d, x0=None, z0=None):
        m = d['meta']; s.x0, s.z0 = (m['x0'], m['z0']) if x0 is None else (x0, z0); s.pas = m['pas']; s.nx, s.nz = (m['nx'], m['nz']) if 'nx' in m else (m['n'], m['n']); s.ech = m['ech']
        a = lambda k, t, w: np.frombuffer(d[k], t).reshape(-1, w) if k in d else None; s.hh = a('h', np.int16, s.nx); s.n1 = (s.nx - 1) * int(s.pas) + 1; s.t = a('t', np.int8, s.n1); s.k = a('k', np.uint8, s.nx)
    def bil(s, T, u, v):
        nz, nx = T.shape; u, v = np.clip(u, 0, nx - 1.001), np.clip(v, 0, nz - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
        return (T[j, i] * (1 - a) + T[j, i + 1] * a) * (1 - b) + (T[j + 1, i] * (1 - a) + T[j + 1, i + 1] * a) * b
    def h(s, x, z):
        u, v = (x - s.x0) / s.pas, (z - s.z0) / s.pas; y = s.bil(s.hh, u, v) * s.ech
        if s.t is not None and s.k is not None:
            d = s.bil(s.t, x - s.x0, z - s.z0) * .02; k = s.k[np.clip((v + .5).astype(int), 0, s.nz - 1), np.clip((u + .5).astype(int), 0, s.nx - 1)] / 1000.; y = y + np.where(d > 0, k * np.minimum(1, d / .08), 0)
        return y
class Sol:
    def __init__(s): s.date = None; s.un = Grille(lit(R + 'relief.pk')) if os.path.exists(R + 'relief.pk') else None
    @functools.lru_cache(maxsize=24)
    def secteur(s, I, J):
        p = f'{R}relief/r_{I}_{J}.pk'
        try: return Grille(lit(p), TX0 + I * COTE, TZ0 + J * COTE) if os.path.exists(p) else None
        except Exception: return None
    def h(s, x, z):
        x, z = np.atleast_1d(np.asarray(x, np.float64)), np.atleast_1d(np.asarray(z, np.float64)); y = np.full(x.shape, np.nan); I, J = np.floor((x - TX0) / COTE).astype(int), np.floor((z - TZ0) / COTE).astype(int)
        for i, j in {(int(a), int(b)) for a, b in zip(I.ravel(), J.ravel())}:
            m = (I == i) & (J == j); g = s.secteur(i, j)
            if g is None and s.un is not None: u = s.un; m &= (x >= u.x0) & (x <= u.x0 + (u.nx - 1) * u.pas) & (z >= u.z0) & (z <= u.z0 + (u.nz - 1) * u.pas); g = u
            if g is not None and m.any(): y[m] = g.h(x[m], z[m])
        return y
if __name__ == '__main__':
    import sys; S = Sol(); print(S.h([0, 150, float(sys.argv[1]) if len(sys.argv) > 2 else -640], [0, -455, float(sys.argv[2]) if len(sys.argv) > 2 else -470]))
