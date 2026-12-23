"""Raccorde les secteurs entre eux : bord commun identique, écart effacé sur 12 m de part et d'autre ; le centre (équipe RUES) ne bouge pas.
usage : couture.py     (après relief.py et ouvrages.py ; réécrit les r_I_J.npz touchés et tous les paquets relief/pk/ hors du centre)"""
import time
from commun import *
import relief as R
W = np.clip(1 - np.arange(13) / 12, 0, 1); W = (W * W * (3 - 2 * W)).astype(np.float32)
def fige(I, J): return 0 <= I <= 3 and 0 <= J <= 5
def principal():
    t = time.time(); L = [s for s in fins() if os.path.exists(R.R + f'r_{s[0]}_{s[1]}.npz')]; H = {s: np.load(R.R + f'r_{s[0]}_{s[1]}.npz')['h'].copy() for s in L}; T = set(); pire = 0
    for passe in range(4):
        for dI, dJ in ((1, 0), (0, 1)):
            for s in L:
                v = (s[0] + dI, s[1] + dJ)
                if v not in H: continue
                A, B = H[s], H[v]; a, b = (A[:, ::-1].T, B.T) if dI else (A[::-1], B); d = b[0] - a[0]; m = float(np.abs(d).max())
                if passe == 0: pire = max(pire, m)
                if m < 5e-4: continue
                fa, fb = fige(*s), fige(*v)
                if fa and fb: continue
                # secteurs I = 4 : fixes jusqu'à x = 1152 seulement ; le bord avec J voisin y est donc figé en partie
                w = np.full(d.shape, 0. if fa else 1. if fb else .5, np.float32)
                if dJ and s[0] == 4: q = np.arange(513) <= CENTRE[2] - origine(4, 0)[0]; w[q] = np.where(0 <= s[1] <= 5, 0. if 0 <= s[1] <= 5 else w[q], w[q]) if 0 <= s[1] <= 5 else (1. if 0 <= v[1] <= 5 else .5)
                if 0 <= s[1] <= 5 and 0 <= v[1] <= 5 and dJ and s[0] == 4: d = np.where(np.arange(513) <= CENTRE[2] - origine(4, 0)[0], 0, d)
                a[:13] += W[:, None] * (d * w)[None]; b[:13] -= W[:, None] * (d * (1 - w))[None]; T.add(s); T.add(v)
    for (I, J) in L:                                                       # même valeur au bit près
        for v, f in (((I + 1, J), lambda A, B: B.__setitem__((slice(None), 0), A[:, -1])), ((I, J + 1), lambda A, B: B.__setitem__(0, A[-1]))):
            if v in H:
                if fige(*v) and not fige(I, J): (H[I, J].__setitem__((slice(None), -1), H[v][:, 0]) if v[0] > I else H[I, J].__setitem__(-1, H[v][0]))
                else: f(H[I, J], H[v])
    S = R.Sources(); n = 0
    for s in L:
        if fige(*s): continue
        f = R.R + f'r_{s[0]}_{s[1]}.npz'; d = {k: v for k, v in np.load(f).items()}
        if np.abs(d['h'] - H[s]).max() > 1e-6: d['h'] = H[s].astype(np.float32); sauve(f, **d); n += 1
        R.ecrit_pk(S, *s, d)
    print('plus grand écart avant', round(pire, 2), 'm ;', n, 'secteurs repris', round(time.time() - t, 1), 's')
if __name__ == '__main__': principal()
