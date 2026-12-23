"""Toits réels d'après le laser 2023 : pour chaque immeuble de la maquette 2018, hauteur vraie, souches de cheminées, lucarnes, édicules, et s'il est encore debout.
usage : par suite.py ; essai : toits.py I,J …      -> /home/claude/raw/laser/toits/I_J.json
{ id: { vu (part du toit touchée par le laser), dy (écart médian laser - maquette, m, à ajouter aux toits), et (dispersion), ch: [[x, z, dx, dz, longueur, largeur, y bas, y haut] …] souches (format de docs/equipes/facades-3d.md),
  lu: [idem] lucarnes, ed: [idem] édicules (cages d'ascenseur, machineries, belvédères), demoli: 1 (sol nu à la place), refait: 1 (volume tout autre : voir neufs.py) } }"""
import cv2, numba as nb, time
from scipy import ndimage as ndi
from commun import *
import dalles as DA, batis
D = LAS + 'toits/'; MG = 24; VERSION = 1
@nb.njit(cache=True)
def peint(T, k, Z, K, x0, z0, pas):
    """triangles (x, y, z) de l'immeuble k -> hauteur la plus haute et numéro, cases centrées sur les multiples du pas"""
    nz, nx = Z.shape
    for t in range(len(T)):
        ax, ay, az = (T[t, 0, 0] - x0) / pas, T[t, 0, 1], (T[t, 0, 2] - z0) / pas; bx, by, bz = (T[t, 1, 0] - x0) / pas, T[t, 1, 1], (T[t, 1, 2] - z0) / pas; cx, cy, cz = (T[t, 2, 0] - x0) / pas, T[t, 2, 1], (T[t, 2, 2] - z0) / pas
        d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
        if abs(d) < 1e-6: continue
        for j in range(max(0, int(np.ceil(min(az, bz, cz)))), min(nz - 1, int(np.floor(max(az, bz, cz)))) + 1):
            for i in range(max(0, int(np.ceil(min(ax, bx, cx)))), min(nx - 1, int(np.floor(max(ax, bx, cx)))) + 1):
                u = ((bz - cz) * (i - cx) + (cx - bx) * (j - cz)) / d; v = ((cz - az) * (i - cx) + (ax - cx) * (j - cz)) / d; w = 1 - u - v
                if u >= -1e-6 and v >= -1e-6 and w >= -1e-6:
                    y = u * ay + v * by + w * cy
                    if y > Z[j, i]: Z[j, i] = y; K[j, i] = k
@nb.njit(cache=True)
def taches(m, Z, saut):
    """composantes connexes de m, coupées là où la hauteur saute (une souche haute collée à un toit voisin reste une souche)"""
    nz, nx = m.shape; L = np.zeros((nz, nx), np.int32); pile = np.empty(nz * nx, np.int64); n = 0
    for j0 in range(nz):
        for i0 in range(nx):
            if not m[j0, i0] or L[j0, i0]: continue
            n += 1; L[j0, i0] = n; p = 1; pile[0] = j0 * nx + i0
            while p:
                p -= 1; j, i = pile[p] // nx, pile[p] % nx
                for dj, di in ((0, 1), (1, 0), (0, -1), (-1, 0)):
                    b, a = j + dj, i + di
                    if 0 <= b < nz and 0 <= a < nx and m[b, a] and not L[b, a] and abs(Z[b, a] - Z[j, i]) < saut: L[b, a] = n; pile[p] = b * nx + a; p += 1
    return L, n
def boite(m, i0, j0, x0, z0):
    """rectangle orienté d'une tache : x, z, dx, dz, longueur, largeur"""
    j, i = np.nonzero(m); p = np.stack([i, j], 1).astype(np.float32); (cx, cy), (w, h), a = cv2.minAreaRect(p); w = max(w, 1.2); h = max(h, 1.2); a = math.radians(a)      # la case garde le point le plus haut : la tache déborde d'une demi-case
    if h > w: w, h, a = h, w, a + math.pi / 2
    return x0 + (i0 + cx) * .25, z0 + (j0 + cy) * .25, math.cos(a), math.sin(a), w * .25, h * .25
def calcule(I, J):
    B = batis.lit(I, J)
    if not B: return {}, None
    ox, oz = origine(I, J); x0, z0 = ox - MG, oz - MG; F = DA.fenetre(x0, z0, COTE + 2 * MG, ('bati', 'sol', 'soln'))
    if F is None: return None, None
    Z = np.where(F['bati'] == DA.RIEN, np.nan, F['bati'] * .04).astype(np.float32); n = Z.shape[0]; Hm = np.full((n, n), -99., np.float32); K = np.zeros((n, n), np.int32)
    for k, b in enumerate(B): peint(b['T'].astype(np.float64), k + 1, Hm, K, x0, z0, .25)
    sol = np.repeat(np.repeat(np.where(F['sol'] == DA.RIEN, np.nan, F['sol'] / 100.), 2, 0), 2, 1)[:n, :n].astype(np.float32); E = np.where((K > 0) & np.isfinite(Z), Z - Hm, np.nan); out = {}; ids = np.arange(1, len(B) + 1)
    tous = np.bincount(K.ravel(), minlength=len(B) + 1); vus = np.bincount(K[np.isfinite(E)], minlength=len(B) + 1); o = ndi.find_objects(K, len(B)); nu = np.bincount(K[np.isfinite(sol) & (Hm - sol > 2.2)], minlength=len(B) + 1); T = np.zeros((n, n), np.float32)
    plein = np.where(np.isfinite(E), E, 0).astype(np.float32); med = np.zeros(len(B) + 1, np.float32)
    for k in ids:
        s = o[k - 1]
        if s is None or tous[k] < 40: continue
        e = E[s][(K[s] == k) & np.isfinite(E[s])]; r = {'vu': round(float(vus[k] / tous[k]), 2)}
        if len(e) > 30: q = np.percentile(e, [15, 50, 85]); med[k] = q[1]; r['dy'] = round(float(q[1]), 2); r['et'] = round(float(q[2] - q[0]) / 2, 2)
        if vus[k] < .2 * tous[k] and nu[k] * 4 > .3 * tous[k]: r['demoli'] = 1
        elif abs(r.get('dy', 0)) > 2.5 or (r.get('et', 0) > 3 and abs(r.get('dy', 0)) > 1): r['refait'] = 1
        out[B[k - 1]['id']] = r
    plein = np.where(np.isfinite(E), plein, med[K]) ; plein = np.where(K > 0, plein, 0); th = plein - cv2.morphologyEx(plein, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))); gx, gz = cv2.Sobel(Hm, cv2.CV_32F, 1, 0, ksize=3, scale=.5), cv2.Sobel(Hm, cv2.CV_32F, 0, 1, ksize=3, scale=.5); pente = np.hypot(gx, gz); int_ = cv2.erode((K > 0).astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    def objets(m, genre):
        lab, q = taches(m, np.nan_to_num(Z, nan=-99), .55 if genre == 'fin' else 1.2)
        for a, s in enumerate(ndi.find_objects(lab), 1):
            if s is None: continue
            g = lab[s] == a; c = int(g.sum())
            if c < 6: continue
            k = np.bincount(K[s][g]).argmax(); r = out.get(B[k - 1]['id']) if k else None
            if r is None or 'demoli' in r or 'refait' in r: continue
            x, z, dx, dz, L, l = boite(g, s[1].start, s[0].start, x0, z0); zz = Z[s][g]; zz = zz[np.isfinite(zz)]
            if not len(zz) or c * .0625 < .5 * L * l: continue
            y1 = float(np.percentile(zz, 92)); S = (slice(max(s[0].start - 4, 0), s[0].stop + 4), slice(max(s[1].start - 4, 0), s[1].stop + 4)); G = (lab[S] == a).astype(np.uint8); an = (cv2.dilate(G, np.ones((7, 7), np.uint8)) > 0) & (cv2.dilate(G, np.ones((3, 3), np.uint8)) == 0); w = Z[S][an]
            seul = float((np.isnan(w) | (w < y1 - .45)).mean()) if len(w) else 1.                     # part du pourtour plus basse : une souche dépasse de tous les côtés, un bord de toit d'un seul
            if seul < .52: continue
            tm = float(np.median(Hm[s][g])) + float(med[k]); h = y1 - tm; p = float(np.median(pente[s][g])); v = [round(q_, 2) for q_ in (x, z, dx, dz, L, l, tm - .3, y1)]
            if genre == 'fin':
                if seul > .74 and .55 < h < 7.5 and L <= 8 and l >= .36 and L * l > .22 and (l <= 1.5 or (l < 2.1 and L * l < 5.5)): r.setdefault('ch', []).append(v)
                elif .5 < h < 2.6 and 1 <= l <= 3.6 and L <= 4.5 and .25 < p < 2.2: r.setdefault('lu', []).append(v)
                elif seul > .74 and h > .8 and L * l > 5 and l > 1.2: r.setdefault('ed', []).append(v)
            elif seul > .7 and h > 1.3 and c * .0625 > 9 and l > 1.5: r.setdefault('ed', []).append(v)
    objets((th > .42) & int_ & np.isfinite(E), 'fin'); gros = cv2.morphologyEx(((plein - med[K] > 1.3) & int_ & np.isfinite(E)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((11, 11), np.uint8)) > 0; objets(gros, 'gros')
    return out, (Z, Hm, K, th, x0, z0, B)
def deja(I, J): return os.path.exists(D + f'{I}_{J}.json')
def fait(I, J):
    if not os.path.exists(LAS + 'bati/0_0.pkl'): return 'maquettes pas encore rangées (batis.py)'
    r, _ = calcule(I, J)
    if r is None: return 'dalles absentes'
    ecrit_json(D + f'{I}_{J}.json', r); return f"{len(r)} immeubles, souches {sum(len(q.get('ch', [])) for q in r.values())}, lucarnes {sum(len(q.get('lu', [])) for q in r.values())}, édicules {sum(len(q.get('ed', [])) for q in r.values())}, démolis {sum('demoli' in q for q in r.values())}, refaits {sum('refait' in q for q in r.values())}, écart médian {np.median([q['dy'] for q in r.values() if 'dy' in q] or [0]):.2f} m"
if __name__ == '__main__':
    for s in sys.argv[1:]: t = time.time(); print(s, fait(*map(int, s.split(','))), round(time.time() - t, 1), 's', flush=True)
