"""Lecture du relief fabriqué (r_I_J.npz, 1 m) en n'importe quels points, pour les outils : L = Lecteur() ; L.sol(x, z), L.pont(x, z), L.eau(x, z)."""
from commun import *
from outils import bil
class Lecteur:
    def __init__(s, dossier=LAS + 'relief/'): s.d = dossier; s.c = {}; s.l = None
    def secteur(s, I, J):
        if (I, J) not in s.c:
            f = s.d + f'r_{I}_{J}.npz'; s.c[I, J] = {k: v for k, v in np.load(f).items()} if os.path.exists(f) else None
            if len(s.c) > 60: s.c.pop(next(iter(s.c)))
        return s.c[I, J]
    def _lit(s, k, x, z):
        x = np.atleast_1d(np.asarray(x, float)); z = np.atleast_1d(np.asarray(z, float)); o = np.full(x.shape, np.nan); I = np.floor((x - TX0) / COTE).astype(int); J = np.floor((z - TZ0) / COTE).astype(int)
        for i, j in set(zip(I.ravel().tolist(), J.ravel().tolist())):
            d = s.secteur(i, j)
            if d is None: continue
            m = (I == i) & (J == j); ox, oz = origine(i, j); o[m] = bil(d[k], x[m] - ox, z[m] - oz)
        return o
    def sol(s, x, z):
        """altitude du sol ; hors des secteurs fins : le fond à 16 m"""
        o = s._lit('h', x, z); m = ~np.isfinite(o)
        if m.any():
            if s.l is None: import paquet; d = paquet.lit(s.d + 'loin.pk'); q = d['meta']; s.l = (q, np.frombuffer(d['h'], np.int16).reshape(q['nz'], q['nx']) * float(q['ech']))
            q, h = s.l; x = np.atleast_1d(np.asarray(x, float)); z = np.atleast_1d(np.asarray(z, float)); o[m] = bil(h, np.clip((x[m] - q['x0']) / q['pas'], 0, q['nx'] - 1.01), np.clip((z[m] - q['z0']) / q['pas'], 0, q['nz'] - 1.01))
        return o
    def pont(s, x, z): return s._lit('p', x, z)
    def eau(s, x, z): return s._lit('eau', x, z)
