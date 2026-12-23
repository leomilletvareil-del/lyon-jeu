"""Soupe de triangles : le format de travail de l'équipe monuments.

P (n,3,3) positions en mètres (y = altitude NGF - 168) ; U (n,3,2) uv en PIXELS de l'image d'origine (x vers la droite, y vers le bas) ;
T (n) numéro d'image dans IMGS ; M (n) numéro de matière dans MATIERES ; L (n) dernier niveau de détail où le triangle existe (0 près, 1 moyen, 2 loin) ;
A (n) angle de lissage en degrés ; C (n,3,3) teinte linéaire multipliée.
"""
import numpy as np, cv2, os
from numba import njit

MATIERES = ['pierre', 'tuile', 'ardoise', 'metal_toit', 'verre', 'or', 'bronze', 'fer', 'bois', 'eau', 'vegetal', 'lumiere', 'taille', 'vitrail', 'enduit', 'moellon', 'rideau']  # taille : pierre de taille, joints dessinés par le jeu ; vitrail : sombre le jour, éclairé de l'intérieur la nuit
IDM = {m: i for i, m in enumerate(MATIERES)}
IMGS = []        # chemins ou noms « mem:… »
_MEM = {}
_IDI = {}


def image_id(path):
    if path not in _IDI:
        _IDI[path] = len(IMGS); IMGS.append(path)
    return _IDI[path]


def enregistre(nom, img):
    """image fabriquée en mémoire (BGR uint8)"""
    _MEM['mem:' + nom] = img
    return image_id('mem:' + nom)


_cache = {}
def pixels(i):
    p = IMGS[i]
    if p in _MEM:
        return _MEM[p]
    if p not in _cache:
        im = cv2.imread(p, {1: cv2.IMREAD_COLOR, 2: cv2.IMREAD_REDUCED_COLOR_2, 4: cv2.IMREAD_REDUCED_COLOR_4}[REDUIT])
        if im is None:
            im = np.full((8, 8, 3), 128, np.uint8)
        while _cache and sum(x.nbytes for x in _cache.values()) + im.nbytes > PLAFOND:      # images refermées dans l'ordre où elles ont servi, sauf celles qu'un monument a retouchées
            q = next((k for k in _cache if k not in RETOUCHE), None)
            if q is None: break
            del _cache[q]
        _cache[p] = im
    else: _cache[p] = _cache.pop(p)                                                          # la plus récemment utilisée passe en dernier
    return _cache[p]


PLAFOND = 320 << 20      # octets d'images décodées gardées en mémoire
REDUIT = 1               # 2 ou 4 : photos ouvertes en réduction (aperçus légers) ; les coordonnées en pixels suivent toutes seules
RETOUCHE = set()         # images modifiées en mémoire (enseignes effacées…) : à garder


def retouche(i, im):
    """remplace une photo par sa version retouchée"""
    p = IMGS[i]; RETOUCHE.add(p); _cache[p] = im


class Soupe:
    def __init__(s, P=None, U=None, T=None, M=0, L=2, A=35., C=None, K=0, O=0):
        n = 0 if P is None else len(P)
        s.P = np.zeros((0, 3, 3)) if P is None else np.asarray(P, float)
        s.U = np.zeros((n, 3, 2)) if U is None else np.asarray(U, float)
        s.T = np.full(n, -1) if T is None else np.broadcast_to(np.asarray(T), n).astype(int).copy()
        s.M = np.broadcast_to(np.asarray(IDM[M] if isinstance(M, str) else M), n).astype(int).copy()
        s.L = np.broadcast_to(np.asarray(L), n).astype(int).copy()
        s.A = np.broadcast_to(np.asarray(A, float), n).copy()
        s.K = np.broadcast_to(np.asarray(K), n).astype(int).copy(); s.O = np.broadcast_to(np.asarray(O), n).astype(int).copy()
        s.G = np.zeros(n, int)                                               # 0 gros œuvre, 1 pièce fine (sans ombre portée au loin)
        s.N = np.zeros(n, int)                                               # nuit, 0..255 : vitrage = tirage (allumé au-dessus de la moitié, 0 = tirage automatique) ; autres matières = éclairage propre (0 = projecteurs seuls)
        s.C = np.ones((n, 3, 3)) if C is None else np.broadcast_to(np.asarray(C, float), (n, 3, 3)).copy()

    CH = ('P', 'U', 'T', 'M', 'L', 'A', 'C', 'K', 'O', 'G', 'N')

    def __len__(s): return len(s.P)

    def prend(s, k):
        r = Soupe()
        for c in s.CH: setattr(r, c, getattr(s, c)[k].copy())
        return r

    def copie(s): return s.prend(slice(None))

    def __add__(s, o): return joint([s, o])

    def bouge(s, R=None, t=(0, 0, 0), e=1.0):
        r = s.copie()
        P = r.P * np.asarray(e)
        if R is not None: P = P @ np.asarray(R).T
        r.P = P + np.asarray(t, float)
        if np.prod(np.broadcast_to(np.asarray(e, float), 3)) < 0: r.P = r.P[:, ::-1]; r.U = r.U[:, ::-1]; r.C = r.C[:, ::-1]
        return r

    def matiere(s, m=None, L=None, A=None, K=None, O=None):
        if m is not None: s.M[:] = IDM[m] if isinstance(m, str) else m
        if L is not None: s.L[:] = L
        if K is not None: s.K[:] = K
        if A is not None: s.A[:] = A
        if O is not None: s.O[:] = O
        return s

    def teinte(s, c): s.C = s.C * np.asarray(c, float); return s

    def aires(s): return np.linalg.norm(np.cross(s.P[:, 1] - s.P[:, 0], s.P[:, 2] - s.P[:, 0]), axis=1) / 2

    def normales(s):
        n = np.cross(s.P[:, 1] - s.P[:, 0], s.P[:, 2] - s.P[:, 0])
        return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

    def centres(s): return s.P.mean(1)

    def boite(s): return s.P.reshape(-1, 3).min(0), s.P.reshape(-1, 3).max(0)


def joint(L):
    L = [x for x in L if x is not None and len(x)]
    r = Soupe()
    if not L: return r
    for c in Soupe.CH: setattr(r, c, np.concatenate([getattr(x, c) for x in L]))
    return r


def roty(a):
    c, s = np.cos(a), np.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def soude(P, tol=1e-3):
    q = np.round(P / tol).astype(np.int64)
    k = (q[:, 0] * 73856093) ^ (q[:, 1] * 19349663) ^ (q[:, 2] * 83492791)
    _, i, inv = np.unique(k, return_index=True, return_inverse=True)
    return i, inv.reshape(-1)


@njit(cache=True)
def _lisse(inv, nf, aire, cosA, nv):
    # pour chaque coin : somme des normales des faces voisines dont l'angle est sous la limite
    nt = len(nf); cnt = np.zeros(nv + 1, np.int64)
    for v in inv: cnt[v + 1] += 1
    for i in range(nv): cnt[i + 1] += cnt[i]
    lst = np.empty(len(inv), np.int64); pos = cnt.copy()
    for c in range(len(inv)): lst[pos[inv[c]]] = c // 3; pos[inv[c]] += 1
    out = np.empty((nt * 3, 3))
    for c in range(nt * 3):
        t = c // 3; v = inv[c]; x = 0.; y = 0.; z = 0.
        for k in range(cnt[v], cnt[v + 1]):
            u = lst[k]
            d = nf[u, 0] * nf[t, 0] + nf[u, 1] * nf[t, 1] + nf[u, 2] * nf[t, 2]
            if d >= cosA[t] or u == t:
                x += nf[u, 0] * aire[u]; y += nf[u, 1] * aire[u]; z += nf[u, 2] * aire[u]
        l = (x * x + y * y + z * z) ** .5
        if l < 1e-12: x, y, z = nf[t, 0], nf[t, 1], nf[t, 2]; l = max((x * x + y * y + z * z) ** .5, 1e-12)
        out[c, 0] = x / l; out[c, 1] = y / l; out[c, 2] = z / l
    return out


def normales_lissees(s):
    i, inv = soude(s.P.reshape(-1, 3))
    return _lisse(inv, s.normales(), s.aires() + 1e-9, np.cos(np.radians(s.A)), len(i)).reshape(-1, 3, 3)
