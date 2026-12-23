"""Occultation (toits d'en face, arbres) et lumière (soleil du matin d'été 2018) d'un mur redressé."""
from base import *

def boite(a, k): return cv2.boxFilter(a.astype(np.float32), -1, (int(k) | 1, int(k) | 1), borderType=cv2.BORDER_REPLICATE)
def mil(a, inv=False):                       # sRGB (0-255) <-> linéaire
    return np.power(np.maximum(a, 0) / 255., 2.2).astype(np.float32) if not inv else (255 * np.power(np.clip(a, 0, 1), 1 / 2.2)).astype(np.float32)

def vegetation(g, m, ppm=PPM):
    """arbres devant le mur (pas les jardinières des balcons)"""
    b, v, r = [g[..., i].astype(np.float32) for i in range(3)]
    e = ((v >= r * 1.0) & (v > b * 1.22) & (v > 14)).astype(np.float32)
    d = boite(e, 1.0 * ppm); s = ((d > .38) & (m > 0)).astype(np.uint8)
    if s.sum() < 3 * ppm * ppm: return np.zeros(m.shape, bool)
    s = cv2.morphologyEx(s, cv2.MORPH_CLOSE, np.ones((ppm, ppm), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(s); h, w = m.shape; out = np.zeros((h, w), bool)
    for k in range(1, n):
        x, y, ww, hh, a = st[k]; bas = (h - y - hh) / ppm                       # distance au pied du mur
        if a < 3 * ppm * ppm or (bas > 4.5 and a < 14 * ppm * ppm): continue
        out |= lab == k
    if out.any():                              # sous un feuillage, on ne voit pas non plus le mur (tronc, ombre, massif)
        haut = np.where(out.any(0), out.argmax(0), h); dens = out.sum(0)
        for x in np.nonzero(dens > 1.2 * ppm)[0]:
            z = np.nonzero(out[:, x])[0]; bas = z.max()
            if h - bas < 5 * ppm: out[bas:, x] = True
        out = cv2.dilate(out.astype(np.uint8), np.ones((int(.35 * ppm) | 1,) * 2, np.uint8)) > 0
    return out

def soleil(f, x):
    """direction du soleil pendant le vol : lignes nord-sud, d'est en ouest, entre 9 h 30 et 11 h"""
    az = 113.5 - .0065 * x; return az
def vers(az, el): a, e = math.radians(az), math.radians(el); return np.array([math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e)])

@nb.njit(cache=True)
def _ouvert(H, x0, z0, pas, px, pz, y, nx, nz, D, som):
    nzz, nxx = H.shape; tot = 0.; pds = 0.
    for k in range(len(D)):
        a = D[k]; ca, sa = np.cos(a), np.sin(a); dx, dz = nx * ca - nz * sa, nx * sa + nz * ca; mx = 0.
        d = 1.5
        while d < 90.:
            i, j = int((px + dx * d - x0) / pas), int((pz + dz * d - z0) / pas)
            if i < 0 or j < 0 or i >= nxx or j >= nzz: break
            t = (H[j, i] - y) / d
            if t > mx: mx = t
            d += .5 + d * .04
        tot += ca * (1. - mx / np.sqrt(1. + mx * mx)); pds += ca
    return tot / pds
def ouverture(f, part=.7):
    """part du ciel vue par le mur (0 = fond de cour, 1 = grand large), aux deux tiers de sa hauteur"""
    H, _, x0, z0, pas = masques(); u = f['L'] / 2; y = f['v0'] + part * (f['v1'] - f['v0']); return float(_ouvert(np.asarray(H), x0, z0, pas, f['o'][0] + f['d'][0] * u + f['n'][0] * .8, f['o'][1] + f['d'][1] * u + f['n'][1] * .8, y, f['n'][0], f['n'][1], np.radians(np.arange(-70., 71., 14.)), 0))

def lumiere(f, g, m, cache, ppm=PPM, leger=False):
    """-> (masque d'ombre 0..1, genre) ; genre 'ombre' (mur entier à l'ombre), 'soleil', 'mixte'"""
    h, w = m.shape; n = f['n']; az0 = soleil(f, f['o'][0]); S = vers(az0, 50)
    ok = (m > 0) & ~cache
    inc = S[0] * n[0] + S[2] * n[1]
    if ok.sum() < 200 or inc < .03: return np.ones((h, w), np.float32), 'ombre', inc
    k = 4; gg = cv2.resize(g, (max(2, w // k), max(2, h // k)), interpolation=cv2.INTER_AREA).astype(np.float32); y = np.log(gg.max(2) + 4); o = cv2.resize(ok.astype(np.uint8), (y.shape[1], y.shape[0]), interpolation=cv2.INTER_NEAREST) > 0
    ly = y[o]
    if len(ly) < 20: return np.zeros((h, w), np.float32), 'soleil', inc
    # matière du mur : on ignore les vitres (sombres au milieu de clair) par un maximum local
    r = max(3, int(1.3 * ppm / k) | 1); W = cv2.GaussianBlur(cv2.dilate(cv2.medianBlur(gg.max(2).astype(np.uint8), 3), np.ones((r, r), np.uint8)), (0, 0), r / 3).astype(np.float32); lw = np.log(W + 4)
    best = (0, None, None); sd = ly.std() + 1e-3; tout_o = None
    for da in (-2,) if leger else (-7, -3, 1, 6):
        for de in (0.,) if leger else (-1.5, 1.5):
            c = cache_par(f, vers(az0 + da, 49.5 + .5 * (az0 + da - 113) + de), recul=.3, pas=.5 if w * h > 40000 else .25); z = agrandit(c, y.shape[1], y.shape[0]) > .3; q = z[o]; p = q.mean()
            if .02 < p < .98:
                s = (lw[o][~q].mean() - lw[o][q].mean()) / sd * math.sqrt(p * (1 - p))
                if s > best[0]: best = (s, z, (da, de))
            tout_o = p if tout_o is None else tout_o
    ecl, omb = np.percentile(ly, 96), None
    if best[1] is None or best[0] < .12:                                   # pas de limite franche prévue : tout au soleil ou tout à l'ombre
        g_ = 'ombre' if tout_o > .9 and np.percentile(lw[o], 80) < math.log(150) else 'soleil'
        return np.full((h, w), 1. if g_ == 'ombre' else 0., np.float32), g_, inc
    z = best[1]; a, b = mdn(lw[o & ~z]), mdn(lw[o & z])
    if a - b < .45: return np.zeros((h, w), np.float32), 'soleil', inc
    # position fine : le noyau d'ombre prévu s'étend dans les pixels sombres voisins, la frange claire est rendue au soleil
    P = cv2.resize(z.astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST); yf = np.log(cv2.GaussianBlur(g, (0, 0), .8).max(2).astype(np.float32) + 4)
    di = cv2.distanceTransform(P, cv2.DIST_L2, 3) / ppm; de = cv2.distanceTransform(1 - P, cv2.DIST_L2, 3) / ppm
    T = b + .42 * (a - b); D = (yf < T) & (m > 0)
    noyau = (di > .9) | (D & (di > .3)); cand = (D & (de < 1.5) | noyau).astype(np.uint8)
    n_, lab = cv2.connectedComponents(cand, connectivity=4); vus = np.unique(lab[noyau]); s1 = np.isin(lab, vus[vus > 0])
    s1 &= ~(~D & (di < .9))                                                # clair au bord : soleil
    s1 = cv2.morphologyEx(s1.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); s1 = cv2.morphologyEx(s1, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    return cv2.GaussianBlur(s1.astype(np.float32), (0, 0), 1.0), 'mixte', inc

def corrige(g, m, cache, omb, genre, mur=None, ppm=PPM):
    """ramène l'ombre à la lumière (gain par canal en linéaire). mur = masque de la matière du mur si connu"""
    if genre != 'mixte': return g.copy(), None
    ok = (m > 0) & ~cache & (mur if mur is not None else True); L = mil(g.astype(np.float32)); y = L.max(2)
    def ton(k):
        if k.sum() < 60: return None
        s = np.percentile(y[k], 45 if mur is None else 30); q = k & (y >= s); return mdn0(L[q])
    # près de la limite d'abord (même matière des deux côtés)
    pres = np.abs(boite(omb, 3.5 * ppm) - .5) < .44
    a, b = ton(ok & pres & (omb < .1)), ton(ok & pres & (omb > .9))
    if a is None or b is None: a, b = ton(ok & (omb < .1)), ton(ok & (omb > .9))
    if a is None or b is None: return g.copy(), None
    r = np.clip(a / np.maximum(b, 1e-4), 1, 9); G = 1 + (r - 1) * omb[..., None]; L = L * G; f_ = float(np.clip((r.max() - 3.5) / 5, 0, .8))
    if f_ > 0: y = L.max(2, keepdims=True); k = f_ * omb[..., None]; L = L * (1 - k) + y * (a / a.max()) * k     # ombre très bouchée : la couleur n'y est que du bruit
    return np.clip(mil(L, True), 0, 255).astype(np.uint8), r

def vue(f):
    """direction de l'avion, cosinus et résolution (px/m) de la photo principale du mur, sans ouvrir plus que la taille de l'image"""
    best = None
    for s in f['src']:
        t = taille_image(s['tex'])
        if t is None: continue
        U, sv, Vt = np.linalg.svd(s['M'][:, :2] * [[t[0]], [t[1]]])
        if sv[0] < 1e-3: continue
        A = abs(cv2.contourArea(s['poly'].astype(np.float32)))
        if best is None or A > best[0]: best = (A, sv, Vt)
    if best is None: return None
    _, sv, Vt = best; c = min(1, sv[1] / sv[0]); vp = Vt[1] if Vt[1][1] >= 0 else -Vt[1]; vp = vp * math.sqrt(1 - c * c); n, d = f['n'], f['d']; return np.array([d[0] * vp[0] + n[0] * c, vp[1], d[1] * vp[0] + n[1] * c]), float(c), float(sv[1])
def apprete(f, ppm=PPM, leger=False):
    """tout le nécessaire sur un mur : image, masque photo, cache, ombre… ; None si la photo ne montre presque rien (vu avant de redresser quoi que ce soit). leger : mur aveugle ou secondaire, ombre prévue plus simplement"""
    q = vue(f)
    if q is None or q[1] < .2 or q[2] < 5.2: return None
    if f['L'] * (f['v1'] - f['v0']) > 12 and (cache_par(f, q[0], pas=.6 if f['L'] > 3 else .3) > .25).mean() > .91: return None
    g, m, q, vues = redresse(f, ppm)
    if not vues: return None
    vues.sort(key=lambda t: -t[1]); V = vues[0][0]; h, w = m.shape
    noir = (g.max(2) <= 5).astype(np.uint8)                   # vide de l'image d'origine (noir pur)
    if noir.mean() > .01: noir = cv2.morphologyEx(noir, cv2.MORPH_OPEN, np.ones((int(.5 * ppm) | 1,) * 2, np.uint8)); m[cv2.dilate(noir, np.ones((5, 5), np.uint8)) > 0] = 0
    c = agrandit(cache_par(f, V, pas=.4 if leger else .25), w, h)
    geo = cv2.dilate((c > .25).astype(np.uint8), np.ones((int(.5 * ppm) | 1, int(.3 * ppm) | 1), np.uint8)) > 0
    veg = vegetation(g, m, ppm); cache = geo | veg | (m == 0)
    omb, genre, inc = lumiere(f, g, m, cache, ppm, leger)
    return dict(g=g, m=m, V=V, cos=vues[0][2], res=vues[0][3], geo=geo, veg=veg, cache=cache, omb=omb, genre=genre, inc=inc)
def norme(g, ok):
    """contraste standard pour la lecture par le réseau"""
    z = g[ok]
    if len(z) < 50: return g
    l, h = np.percentile(z, [1.5, 98.5], axis=0); l = l.mean(); h = h * .6 + h.mean() * .4
    x = np.clip((g.astype(np.float32) - l) / np.maximum(h - l, 12), 0, 1); md = mdn(x[ok]) + 1e-3
    return (255 * x ** np.clip(np.log(.62) / np.log(md), .5, 1.8)).astype(np.uint8)
