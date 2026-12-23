"""Mesure de l'exactitude : toits et volumes des monuments (maquettes) comparés au laser 2023, case de 0,5 m par case de 0,5 m.
usage : python3 exactitude.py [clés…]   (sans argument : tous les monuments publiés) ; un monument à la fois, quelques secondes chacun -> exactitude.json"""
import sys, os, json, pickle, numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); JEU = os.path.abspath(os.path.join(ICI, '../..')); sys.path.insert(0, ICI); sys.path.insert(0, os.path.join(JEU, 'tools/laser'))
from maquette import triangule, charge
from liste import *
import redresse
from dalles import fenetre, RIEN


def hauteurs(T, x0, z0, n, pas=.5):
    """point le plus haut des triangles au centre de chaque case"""
    H = np.full((n, n), -1e3)
    for t in T:
        a, b, c = t; d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])
        if abs(d) < 1e-4: continue
        i0, i1 = int(np.ceil((t[:, 0].min() - x0) / pas)), int(np.floor((t[:, 0].max() - x0) / pas)); j0, j1 = int(np.ceil((t[:, 2].min() - z0) / pas)), int(np.floor((t[:, 2].max() - z0) / pas)); i0, j0, i1, j1 = max(i0, 0), max(j0, 0), min(i1, n - 1), min(j1, n - 1)
        if i1 < i0 or j1 < j0: continue
        X, Z = np.meshgrid(x0 + np.arange(i0, i1 + 1) * pas - a[0], z0 + np.arange(j0, j1 + 1) * pas - a[2]); v = (X * (c[2] - a[2]) - (c[0] - a[0]) * Z) / d; w = ((b[0] - a[0]) * Z - X * (b[2] - a[2])) / d; k = (v >= -1e-6) & (w >= -1e-6) & (v + w <= 1 + 1e-6)
        y = a[1] + v * (b[1] - a[1]) + w * (c[1] - a[1]); q = H[j0:j1 + 1, i0:i1 + 1]; q[k] = np.maximum(q[k], y[k])
    return H


def mesure(cle):
    v = {**BATIMENTS, **OBJETS}[cle]; T = [r[0] for s in charge(REM + v[1] + '.pkl') if s['t'] != 'G' for r in [triangule([np.asarray(q, float) - (0, 168, 0) for q in s['rings']])] if r is not None]; T = np.concatenate(T); f = redresse.TOUT.get(cle); T = f(T.reshape(-1, 3)).reshape(-1, 3, 3) if f else T; lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0)
    x0, z0 = int(np.floor(lo[0] / 4) * 4) - 4, int(np.floor(lo[2] / 4) * 4) - 4; cote = int(np.ceil((max(hi[0] - x0, hi[2] - z0) + 4) / 4) * 4); L = fenetre(x0, z0, cote, ('bati',))
    if L is None: return None
    B = L['bati'].astype(float); B[B < -32000] = np.nan; B = B * ECH; n = cote * 2 + 1; H = hauteurs(T, x0, z0, n); m = H > lo[1] + 2.5; best = None
    for dx in range(-6, 7):                                                        # décalage horizontal qui recale le mieux, au quart de mètre
        for dz in range(-6, 7):
            i = np.arange(n) * 2; ii, jj = (i + dx).clip(0, B.shape[1] - 1), (i + dz).clip(0, B.shape[0] - 1); D = np.abs(B[np.ix_(jj, ii)] - H)[m]; D = D[~np.isnan(D)]
            if len(D) < 30: continue
            e = np.minimum(D, 2).mean()
            if best is None or e < best[0]: best = (e, dx * .25, dz * .25)
    i = np.arange(n) * 2; D = np.abs(B[np.ix_(i, i)] - H)[m]; D = D[~np.isnan(D)]
    if len(D) < 30: return None
    S = (H - B[np.ix_(i, i)])[m]; S = S[~np.isnan(S)]; biais = float(np.median(S))
    return dict(cases=int(len(D)), biais=round(biais, 2), sans_biais=round(float((np.abs(S - biais) < .5).mean()), 3), mediane=round(float(np.median(D)), 2), a50cm=round(float((D < .5).mean()), 3), a1m=round(float((D < 1).mean()), 3), decalage=[best[1], best[2]])


ECH = .04
if __name__ == '__main__':
    f = os.path.join(ICI, 'exactitude.json'); R = json.load(open(f)) if os.path.exists(f) else {}; pub = [m['cle'] for m in json.load(open(os.path.join(JEU, 'public/ville/monuments/monuments.json'))) if m['genre'] in ('batiment', 'objet')]
    for c in sys.argv[1:] or pub:
        try: r = mesure(c)
        except Exception as e: r = None; print(c, e)
        if r: R[c] = r
        print(c, r, flush=True)
    json.dump(R, open(f + '.t', 'w'), indent=0); os.replace(f + '.t', f); M = [r['mediane'] for r in R.values()]; print(len(R), 'monuments, écart médian', np.median(M), 'm ; à moins de 50 cm :', round(float(np.average([r['a50cm'] for r in R.values()], weights=[r['cases'] for r in R.values()])), 3))
