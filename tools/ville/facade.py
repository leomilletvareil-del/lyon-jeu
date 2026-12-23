"""Redresse les photos de façade : chaque mur plan devient une image à plat (u = longueur, v = hauteur)."""
import numpy as np, cv2, functools

@functools.lru_cache(maxsize=24)
def image(path):
    im = cv2.imread(path)
    return im

def plan(ring):
    """Repère d'un mur : origine o, axe horizontal a, vertical = y. None si pas vertical."""
    p = ring[:-1] if np.allclose(ring[0], ring[-1]) else ring
    n = np.zeros(3)
    q = np.roll(p, -1, 0)
    n[0] = np.sum((p[:, 1] - q[:, 1]) * (p[:, 2] + q[:, 2]))
    n[1] = np.sum((p[:, 2] - q[:, 2]) * (p[:, 0] + q[:, 0]))
    n[2] = np.sum((p[:, 0] - q[:, 0]) * (p[:, 1] + q[:, 1]))
    l = np.linalg.norm(n)
    if l < 1e-6 or abs(n[1]) / l > 0.12:
        return None
    n /= l
    a = np.array([n[2], 0, -n[0]]); a /= np.linalg.norm(a)      # vers la droite quand on regarde le mur de face
    t = p @ a
    return dict(n=n, a=a, u0=t.min(), u1=t.max(), y0=p[:, 1].min(), y1=p[:, 1].max(), o=p[np.argmin(t)], aire=l / 2)

def redresse(s, px=0.08, pl=None):
    """Image BGR + masque d'un mur (surface photographiée)."""
    pl = pl or plan(s['rings'][0])
    if pl is None or s['tex'] is None:
        return None
    im = image(s['tex'])
    if im is None:
        return None
    H, W = im.shape[:2]
    p = s['rings'][0]; uv = s['uv'][0]
    X = np.stack([(p @ pl['a'] - pl['u0']) / px, (pl['y1'] - p[:, 1]) / px], 1)
    U = np.stack([uv[:, 0] * W - .5, (1 - uv[:, 1]) * H - .5], 1)
    A = np.c_[X, np.ones(len(X))]
    M, *_ = np.linalg.lstsq(A, U, rcond=None)              # projection affine
    err = np.abs(A @ M - U).max()
    w = max(1, int(round((pl['u1'] - pl['u0']) / px))); h = max(1, int(round((pl['y1'] - pl['y0']) / px)))
    Mi = M.T.astype(np.float64)
    if err > 3 and len(X) >= 4:                            # projection perspective
        Hm, _ = cv2.findHomography(X.astype(np.float64), U.astype(np.float64), 0)
        if Hm is not None:
            out = cv2.warpPerspective(im, Hm, (w, h), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP)
        else:
            out = cv2.warpAffine(im, Mi, (w, h), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP)
    else:
        out = cv2.warpAffine(im, Mi, (w, h), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP)
    m = np.zeros((h, w), np.uint8)
    cv2.fillPoly(m, [np.round(X).astype(np.int32)], 255)
    return out, m, pl, float(err)
