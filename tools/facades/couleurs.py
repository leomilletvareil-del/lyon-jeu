"""Étalonnage local des couleurs : dans un quartier, les murs de même orientation reçoivent la même lumière ; leur médiane est ramenée au mur lyonnais moyen, les écarts sont gardés.
Relevés par secteur dans /home/claude/raw/eq_photo/calib/ (quelques Ko), un secteur s'appuie aussi sur ses voisins."""
from propre import *
from traite import lab
C_ = EQ + 'calib/'
def orient(n): return int((math.degrees(math.atan2(n[0], -n[1])) % 360) // 45)
def releve(I, J, Bs, R_):
    """écarts bruts de tous les murs bien mesurés d'un secteur"""
    L = []
    for b in Bs:
        for f, r in zip(b['facades'], R_[b['id']]['F']):
            if r.get('Tb') is not None and r.get('n', 0) > 5 and r.get('lum') in ('soleil', 'ombre'): L.append((r['lum'] == 'soleil', orient(f['n']), *ecarts(r['Tb'], r['lum']), min(r['n'], 60.) * (1. if f['cl'] == 'rue' else .5)))
    os.makedirs(C_, exist_ok=True); np.save(f'{C_}{I}_{J}.tmp.npy', np.array(L, np.float32).reshape(-1, 6)); os.replace(f'{C_}{I}_{J}.tmp.npy', f'{C_}{I}_{J}.npy')
def mediane(v, w): o = np.argsort(v); c = np.cumsum(w[o]); return float(v[o][np.searchsorted(c, c[-1] / 2)])
def etalon(I, J, k0=30.):
    """{(lumière, orientation): (dr, db, dL)} : décalages habituels, d'autant plus suivis que les murs sont nombreux"""
    A = [np.load(p) * np.float32([1, 1, 1, 1, 1, 1 if (i, j) == (I, J) else .4]) for i in range(I - 1, I + 2) for j in range(J - 1, J + 2) for p in [f'{C_}{i}_{j}.npy'] if os.path.exists(p)]; D = {}
    A = np.concatenate(A) if A else np.zeros((0, 6), np.float32)
    for l in (0, 1):
        B = A[A[:, 0] == l]; g = [mediane(B[:, c], B[:, 5]) * len(B) / (len(B) + k0) for c in (2, 3, 4)] if len(B) > 8 else [0., 0., 0.]
        for o in range(8):
            K = B[B[:, 1] == o]; n = len(K); D['soleil' if l else 'ombre', o] = tuple(g[c] + (mediane(K[:, 2 + c], K[:, 5]) - g[c]) * n / (n + k0) for c in range(3)) if n > 8 else tuple(g)
    return D
def recale(b, F, D):
    """couleurs de l'immeuble refaites avec l'étalonnage du quartier -> liste (None si rien n'est mesuré)"""
    return [teinte_vraie(r['Tb'], r['lum'], D['soleil' if r['lum'] == 'soleil' else 'ombre', orient(f['n'])], b['style']) if r.get('Tb') is not None and r.get('lum') else r['T'] for f, r in zip(b['facades'], F)]
def teinte_voisine(b):
    """immeuble jamais photographié d'une commune voisine : enduit moyen de son époque, avec sa nuance à lui"""
    m = MOYS.get(b['style'], MOY); g, h, k = [al(b['id'] + c) for c in 'Lrb']; return depuis(m[2] + (g - .5) * 14, m[0] + (h - .42) * .16, m[1] + (k - .55) * .16)
def rl(T): l = np.power(np.maximum(np.float32(T), 2) / 255, 2.2); return math.log(float(l[2] / l[1])), math.log(float(l[0] / l[1]))      # (log R/V, log B/V) d'une couleur BVR
def de_la_rue(b, F, C, D):
    """couleurs mesurées depuis la rue (rue.py) : elles l'emportent sur la photo d'avion ; un mur non mesuré suit la moyenne de son immeuble -> (liste de couleurs, {rang: couleur mesurée})"""
    M = {}
    for j in range(len(F)):
        m = [q for q in D.get(f"{b['id']}/{j}", []) if q[3] > 30]
        if m: m = np.array(m, float); M[j] = (float(np.median(m[:, 0] - .35 * (m[:, 4] - .01))), float(np.median(m[:, 1] - .35 * (m[:, 5] + .02))), len(m) / (len(m) + .35))
    if not M: return C, {}
    w = np.array([q[2] for q in M.values()]); mr, mb = [float(np.average([q[k] for q in M.values()], weights=w)) for k in (0, 1)]; ref = [t for t in C if t is not None]; Lm = float(np.median([lab(t)[0] for t in ref])) if ref else MOYS.get(b['style'], MOY)[2]; out, S = [], {}
    for j, (f, t) in enumerate(zip(b['facades'], C)):
        r0, b0 = rl(t) if t is not None else (mr, mb); L = lab(t)[0] if t is not None else Lm
        if j in M: r, v, k = M[j]; r, v = k * r + (1 - k) * r0, k * v + (1 - k) * b0
        else: k = .75 if f['cl'] == 'rue' else .55; r, v = k * mr + (1 - k) * r0, k * mb + (1 - k) * b0
        out.append(depuis(L, float(np.clip(r, -.08, .85)), float(np.clip(v, -.9, .10))))
        if j in M: S[j] = out[-1]
    return out, S
if __name__ == '__main__':
    import sys
    for s in sys.argv[1:]: print(s, {k: tuple(round(x, 3) for x in v) for k, v in etalon(*map(int, s.split(','))).items()})
