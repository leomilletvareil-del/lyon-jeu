"""Calculs sur les grilles de relief : lissages qui respectent les murs, bouchage, bosses, calage sur les points levés."""
import numpy as np, numba as nb, cv2
from scipy import ndimage as ndi
_q = np.exp(-.5 * np.linspace(0, 3, 257) ** 2).astype(np.float64)
@nb.njit(cache=True)
def _bilat(H, masque, r, k, sr, T, melange):
    nz, nx = H.shape; O = H.copy(); f = 256 / 3 / sr
    for j in range(nz):
        for i in range(nx):
            m = masque[j, i]
            if m == 0: continue
            h = H[j, i]; s = 0.; w = 0.
            for b in range(max(0, j - r), min(nz, j + r + 1)):
                for a in range(max(0, i - r), min(nx, i + r + 1)):
                    n = masque[b, a]
                    if n == 0: continue
                    q = abs(H[b, a] - h) * f
                    if q >= 256: continue
                    g = k[b - j + r, a - i + r] * T[int(q)]
                    if n != m: g *= melange
                    s += g * H[b, a]; w += g
            O[j, i] = s / w
    return O
def bilateral(H, masque, r, ss, sr, melange=.35):
    """lissage : seuls les voisins d'altitude proche comptent (sr, m), un peu moins s'ils sont d'une autre classe ; masque 0 = laissé tel quel"""
    g = np.arange(-r, r + 1); k = np.exp(-(g[:, None] ** 2 + g[None] ** 2) / (2 * ss * ss)); return _bilat(H.astype(np.float64), masque, r, k, sr, _q, melange).astype(np.float32)
def bouche(H, trou, n=40, larges=(16, 8, 4, 2)):
    """remplit les cases « trou » par diffusion depuis le bord"""
    if not trou.any() or trou.all(): return H.astype(np.float32)
    i = ndi.distance_transform_edt(trou, return_distances=False, return_indices=True); H = np.where(trou, 0, H).astype(np.float32); d = np.where(trou, H[tuple(i)], H)
    for s in larges: d = np.where(trou, cv2.GaussianBlur(d, (0, 0), s), H)
    for _ in range(n): d = np.where(trou, cv2.blur(d, (3, 3)), H)
    return d.astype(np.float32)
def bosses(H, taille, seuil, aire, interdit=None):
    """retire les petites bosses et les petits trous : socles, kiosques, végétation mal filtrée"""
    k = np.ones((taille, taille), np.uint8)
    for signe in (1, -1):
        A = H * signe; m = A - cv2.morphologyEx(A, cv2.MORPH_OPEN, k) > seuil
        if interdit is not None: m &= ~interdit
        lab, n = ndi.label(m)
        if not n: continue
        s = np.bincount(lab.ravel()); ok = s < aire; ok[0] = False
        for b in (lab[0], lab[-1], lab[:, 0], lab[:, -1]): ok[b] = False                                         # touche le bord de la fenêtre : on n'en connaît pas l'aire
        H = bouche(H, cv2.dilate(ok[lab].astype(np.uint8), np.ones((3, 3), np.uint8)) > 0, 20, (4, 2))
    return H
def bil(M, u, v):
    """lecture bilinéaire aux coordonnées de grille (u colonne, v ligne)"""
    i = np.clip(u.astype(int), 0, M.shape[1] - 2); j = np.clip(v.astype(int), 0, M.shape[0] - 2); a = u - i; b = v - j
    return (M[j, i] * (1 - a) + M[j, i + 1] * a) * (1 - b) + (M[j + 1, i] * (1 - a) + M[j + 1, i + 1] * a) * b
def champ(u, v, d, forme, echelles=(2.5, 7, 18), w0=.03):
    """écarts ponctuels d (en m) -> champ lisse ; nul loin de tout point. Les points de la même case sont moyennés."""
    A = np.zeros(forme, np.float32); W = np.zeros(forme, np.float32); i = np.round(u).astype(int); j = np.round(v).astype(int); k = (i >= 0) & (j >= 0) & (i < forme[1]) & (j < forme[0])
    np.add.at(A, (j[k], i[k]), d[k]); np.add.at(W, (j[k], i[k]), 1); A = np.where(W > 0, A / np.maximum(W, 1), 0); W = (W > 0).astype(np.float32); D = np.zeros(forme, np.float32)
    for s in sorted(echelles, reverse=True):
        a = cv2.GaussianBlur(A, (0, 0), s); w = cv2.GaussianBlur(W, (0, 0), s); c = w / (w + w0 / s); D += (a / np.maximum(w, 1e-6) - D) * c
    return D
def comble(A, W, fin=0):
    """moyennes lacunaires (somme A, poids W) -> grille pleine, par pyramide"""
    if min(A.shape) < 4 or (W > 0).all(): return np.where(W > 0, A / np.maximum(W, 1e-9), 0).astype(np.float32)
    p = [(0, A.shape[0] % 2), (0, A.shape[1] % 2)]; a = np.pad(A, p, mode='edge'); w = np.pad(W, p, mode='edge')
    q = lambda t: t[::2, ::2] + t[1::2, ::2] + t[::2, 1::2] + t[1::2, 1::2]
    g = comble(q(a), q(w)); g = cv2.resize(g, (a.shape[1], a.shape[0]), interpolation=cv2.INTER_LINEAR)[:A.shape[0], :A.shape[1]]
    return np.where(W > 0, A / np.maximum(W, 1e-9), g).astype(np.float32)
@nb.njit(cache=True)
def tri_haut(T, M, x0, z0):
    """triangles (x, y, z) -> grille 1 m, le plus haut gagne"""
    nz, nx = M.shape
    for t in range(len(T)):
        ax, ay, az = T[t, 0]; bx, by, bz = T[t, 1]; cx, cy, cz = T[t, 2]; d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
        if abs(d) < 1e-6: continue
        i0 = max(0, int(np.ceil(min(ax, bx, cx) - x0))); i1 = min(nx - 1, int(np.floor(max(ax, bx, cx) - x0))); j0 = max(0, int(np.ceil(min(az, bz, cz) - z0))); j1 = min(nz - 1, int(np.floor(max(az, bz, cz) - z0)))
        for j in range(j0, j1 + 1):
            for i in range(i0, i1 + 1):
                x = x0 + i; z = z0 + j; u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d; v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; w = 1 - u - v
                if u >= -1e-4 and v >= -1e-4 and w >= -1e-4:
                    y = u * ay + v * by + w * cy
                    if np.isnan(M[j, i]) or y > M[j, i]: M[j, i] = y
