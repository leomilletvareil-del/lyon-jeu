"""Raccorde les secteurs entre eux : bord commun identique, écart effacé sur 12 m de part et d'autre ; le centre (équipe RUES) ne bouge pas.
usage : couture.py [--recale]     (après relief.py et ouvrages.py ; réécrit les r_I_J.npz touchés et tous les paquets relief/pk/ hors du centre)"""
import time
from commun import *
import relief as R
W = np.clip(1 - np.arange(13) / 12, 0, 1); W = (W * W * (3 - 2 * W)).astype(np.float32)
def fige(I, J): return 0 <= I <= 3 and 0 <= J <= 5
def recale(H, S):
    """ramène le relief sur les points levés des géomètres (± 2 cm), en champ lisse ; à faire une fois, sur des secteurs calculés sans ces points"""
    from scipy.spatial import cKDTree
    from outils import bil, champ
    P = {}
    for q in H:                                                            # points de chaque secteur, trottoir retranché
        ox, oz = origine(*q); p = np.array(S.points(ox, oz, ox + COTE, oz + COTE))
        if len(p) < 5: continue
        g = RAW + f'eq_rues/tk/{q[0]}_{q[1]}.npz'
        if os.path.exists(g): t = np.load(g); d = bil(t['t'].astype(np.float32) * .02, p[:, 0] - ox, p[:, 1] - oz); m = np.where(d > 0, bil(t['k'].astype(np.float32) / 1000, (p[:, 0] - ox) / 2, (p[:, 1] - oz) / 2) * np.minimum(1, d / .08), 0)
        else: m = bil(R.marche(S, *q, ox - R.M, oz - R.M)[0], p[:, 0] - ox + R.M, p[:, 1] - oz + R.M)
        P[q] = np.c_[p[:, :2], p[:, 2] - m]
    O = {}; B = 20; ec = []
    for q in H:
        ox, oz = origine(*q); W = np.full((COTE + 1 + 2 * B, COTE + 1 + 2 * B), np.nan, np.float32); W[B:-B, B:-B] = H[q]; T = []
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                v = (q[0] + a, q[1] + b)
                if v in P: T.append(P[v])
                if (a or b) and v in H:
                    g = lambda k: (slice(0, B), slice(COTE - B, COTE)) if k < 0 else (slice(COTE + 1 + B, None), slice(1, B + 1)) if k > 0 else (slice(B, B + COTE + 1), slice(None)); (dj, sj), (di, si) = g(b), g(a); W[dj, di] = H[v][sj, si]
        if not T: O[q] = H[q]; continue
        W = np.where(np.isfinite(W), W, np.pad(H[q], B, mode='edge')); p = np.concatenate(T); u, v = p[:, 0] - ox + B, p[:, 1] - oz + B; k = (u > 1) & (v > 1) & (u < W.shape[1] - 2) & (v < W.shape[0] - 2); u, v, y = u[k], v[k], p[k, 2]
        if len(u) < 10: O[q] = H[q]; continue
        d = y - bil(W, u, v); k = np.abs(d) < .3; ec.append((np.median(d[k]), np.percentile(np.abs(d[k]), 80))); D = champ(u[k], v[k], np.clip(d[k], -.25, .25), W.shape, (1.5, 4), .04); O[q] = (H[q] + D[B:-B, B:-B]).astype(np.float32)
    print('recalé sur les points levés :', len(ec), 'secteurs, écart médian avant', round(float(np.median([e[0] for e in ec])), 3), 'm, 80 % sous', round(float(np.median([e[1] for e in ec])), 3), 'm', flush=True); return O
def principal():
    t = time.time(); L = [s for s in fins() if os.path.exists(R.R + f'r_{s[0]}_{s[1]}.npz')]; H = {s: np.load(R.R + f'r_{s[0]}_{s[1]}.npz')['h'].copy() for s in L}; T = set(); pire = 0; S = R.Sources()
    if '--recale' in sys.argv:
        import chaussee; S.chaussees = chaussee.Chaussees(S.voies); E = {s: np.load(R.R + f'r_{s[0]}_{s[1]}.npz')['eau'] for s in L}; N = recale(H, S); H = {s: H[s] if fige(*s) else np.where(np.isfinite(E[s]), H[s], N[s]) for s in L}; del E, N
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
    n = 0
    for s in L:
        if fige(*s): continue
        f = R.R + f'r_{s[0]}_{s[1]}.npz'; d = {k: v for k, v in np.load(f).items()}
        if np.abs(d['h'] - H[s]).max() > 1e-6: d['h'] = H[s].astype(np.float32); sauve(f, **d); n += 1
        R.ecrit_pk(S, *s, d)
    print('plus grand écart avant', round(pire, 2), 'm ;', n, 'secteurs repris', round(time.time() - t, 1), 's')
if __name__ == '__main__': principal()
