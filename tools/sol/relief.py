"""Relief réel du jeu : triangles du modèle de terrain 2018 (tin_<arr>.npz) -> relief.pk (2 m) et relief_1m.npz (1 m).
usage : relief.py            Refaire d'abord : tin_npz.py 1 2 3 4 5 6 7 9"""
import glob, pickle, sys, os
import numpy as np, numba as nb, cv2
from scipy import ndimage as ndi
from commun import *
import paquet
EAU = -6.0
NX, NZ = X1 - X0 + 1, Z1 - Z0 + 1

@nb.njit(cache=True)
def raster(T, M, mini, x0, z0, pas):
    nz, nx = M.shape
    for t in range(len(T)):
        ax, ay, az = T[t, 0]; bx, by, bz = T[t, 1]; cx, cy, cz = T[t, 2]
        if min(ay, by, cy) < 100: continue
        d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
        if abs(d) < 1e-6: continue
        i0 = max(0, int(np.ceil((min(ax, bx, cx) - x0) / pas))); i1 = min(nx - 1, int(np.floor((max(ax, bx, cx) - x0) / pas)))
        j0 = max(0, int(np.ceil((min(az, bz, cz) - z0) / pas))); j1 = min(nz - 1, int(np.floor((max(az, bz, cz) - z0) / pas)))
        for j in range(j0, j1 + 1):
            z = z0 + j * pas
            for i in range(i0, i1 + 1):
                x = x0 + i * pas
                u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d; v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; w = 1 - u - v
                if u >= -1e-4 and v >= -1e-4 and w >= -1e-4:
                    y = u * ay + v * by + w * cy
                    if np.isnan(M[j, i]) or (y < M[j, i] if mini else y > M[j, i]): M[j, i] = y

@nb.njit(cache=True, parallel=False)
def bilateral(H, masque, r, ss, sr):
    """lissage qui respecte les murs : seuls les voisins du même masque et d'altitude proche comptent"""
    nz, nx = H.shape; O = H.copy(); k = np.empty((2 * r + 1, 2 * r + 1))
    for a in range(-r, r + 1):
        for b in range(-r, r + 1): k[a + r, b + r] = np.exp(-(a * a + b * b) / (2 * ss * ss))
    for j in range(nz):
        for i in range(nx):
            m = masque[j, i]
            if m == 0: continue
            h = H[j, i]; s = 0.0; w = 0.0
            for b in range(max(0, j - r), min(nz, j + r + 1)):
                for a in range(max(0, i - r), min(nx, i + r + 1)):
                    if masque[b, a] == 0: continue
                    q = (H[b, a] - h) / sr
                    if q > 3 or q < -3: continue
                    g = k[b - j + r, a - i + r] * np.exp(-0.5 * q * q) * (1.0 if masque[b, a] == m else 0.35)
                    s += g * H[b, a]; w += g
            O[j, i] = s / w
    return O

def bosses(H, taille, seuil, aire):
    """retire les petites bosses et les petits trous (socles, kiosques, végétation mal filtrée)"""
    k = np.ones((taille, taille), np.uint8)
    for signe in (1, -1):
        A = H * signe; th = A - cv2.morphologyEx(A, cv2.MORPH_OPEN, k)
        lab, n = ndi.label(th > seuil)
        s = ndi.sum_labels(np.ones_like(lab), lab, np.arange(n + 1)); m = (s < aire)[lab] & (lab > 0)
        m = cv2.dilate(m.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
        H = bouche(H, m); print('bosses', signe, int(m.sum()))
    return H

def bouche(H, trou, n=60):
    """remplit les cases « trou » par diffusion depuis le bord"""
    idx = ndi.distance_transform_edt(trou, return_distances=False, return_indices=True)
    O = H[tuple(idx)].copy(); d = O
    for s in (16, 8, 4, 2):
        b = cv2.GaussianBlur(d, (0, 0), s); d = np.where(trou, b, H).astype(np.float32)
    for _ in range(n): d = np.where(trou, cv2.blur(d, (3, 3)), H).astype(np.float32)
    return d

def largeur(p):
    L = {'motorway': 11, 'trunk': 11, 'primary': 10, 'secondary': 9, 'tertiary': 8, 'unclassified': 7, 'residential': 6.5, 'living_street': 5.5, 'service': 4, 'pedestrian': 6, 'cycleway': 3, 'busway': 6}
    h = p.get('highway', '').replace('_link', '')
    return nombre(p.get('width')) or (nombre(p.get('lanes'), 0) * 3.1 + 1 if nombre(p.get('lanes')) else L.get(h, 0))

def principal():
    H = np.full((NZ, NX), np.nan, np.float32); faits = []
    for f in sorted(glob.glob(EQ + 'tin_?.npz')):
        raster(np.load(f)['t'].astype(np.float64), H, True, X0, Z0, 1.0); faits.append(f[-5])
    print('arrondissements', faits, 'couverture', round(float((~np.isnan(H)).mean()), 4))
    O = osm()
    eau = shapely.union_all([g for p, g, c in O if p.get('water') == 'river' and 'Poly' in g.geom_type]).intersection(ZONE.buffer(20))
    me = masque(eau) > 0
    # niveau des fleuves : médiane des cases basses, est/ouest de la Presqu'île
    trou = np.isnan(H)
    lab, n = ndi.label(me); niv = {}
    for k in range(1, n + 1):
        q = (lab == k) & ~trou
        if q.sum() > 5000: niv[k] = float(np.median(H[q])); print('fleuve', k, int(q.sum()), 'altitude', round(niv[k], 2), 'jeu', round(niv[k] - Y0, 2), 'dispersion', np.percentile(H[q], [5, 95]).round(2))
    for k, y in niv.items(): H[(lab == k) & trou] = y
    trou = np.isnan(H)
    if trou.any(): H = bouche(np.nan_to_num(H, nan=0), trou, 20); print('trous bouchés', int(trou.sum()))
    H = bosses(H, 11, 0.45, 90)
    # masque des voies : 2 = chaussées, 1 = autres espaces dégagés
    m = np.ones((NZ, NX), np.uint8)
    voies = [g.buffer(largeur(p) / 2 + 0.5) for p, g, c in O if g.geom_type == 'LineString' and largeur(p) > 0 and p.get('highway') not in ('footway', 'steps', 'path') and p.get('tunnel') in (None, 'no') and p.get('bridge') in (None, 'no') and g.intersects(ZONE)]
    m[masque(shapely.union_all(voies)) > 0] = 2
    plan = me & (H < np.where(np.isnan(H), 0, np.nanmedian(H[me])) + 0.6)
    m[plan] = 0
    H = H.astype(np.float64)
    H = bilateral(H, m, 5, 2.2, 0.35)
    r = (m == 2).astype(np.uint8) * 2
    H = bilateral(H, r, 9, 4.5, 0.45); H = bilateral(H, r, 9, 4.5, 0.35)
    H = bilateral(H, m, 3, 1.3, 0.3).astype(np.float32)
    # ---------- tabliers de ponts ----------
    P = np.full((NZ, NX), np.nan, np.float32); vus = set()
    for f in sorted(glob.glob(RAW + 'pkl/pont_?.pkl')):
        for ob in pickle.load(open(f, 'rb')):
            T = []
            for s in ob['surfs']:
                r_ = s['rings'][0]
                for i in range(1, len(r_) - 2): T.append(r_[[0, i, i + 1]])
            T = np.array(T); a = T.reshape(-1, 3)
            if np.ptp(a[:, 0]) + np.ptp(a[:, 2]) < 12: continue
            cle = tuple(a.min(0).round(1))
            if cle in vus: continue
            vus.add(cle); raster(T, P, False, X0, Z0, 1.0)
    P[P < H + 0.05] = np.nan                                       # tablier au niveau du sol : culée, le sol suffit
    np.savez_compressed('/tmp/relief_brut.npz', H=H, P=P)
    ok = ~np.isnan(P); lab, n = ndi.label(ok); s = ndi.sum_labels(ok, lab, np.arange(n + 1)); ok &= s[lab] > 60; P[~ok] = np.nan
    mp = ok.astype(np.uint8)
    P = np.where(ok, bilateral(np.where(ok, P, 0).astype(np.float64), mp, 9, 4.0, 0.6), np.nan).astype(np.float32)
    # culées : le tablier s'arrête où il touche la terre, et la rejoint en pente douce sur 10 m
    A = ok & (P - H > .3); lab, n = ndi.label(A); s = ndi.sum_labels(A, lab, np.arange(n + 1)); A &= s[lab] > 60
    terre = ~A & ~(me & (H < Y0 + EAU + 1.5)) & (ndi.binary_dilation(A, iterations=3)) & (np.abs(np.nan_to_num(P, nan=1e9) - H) < 1.2) | (~A & ok)
    d, idx = ndi.distance_transform_edt(~terre, return_indices=True); w = np.clip(1 - (d - 1) / 10, 0, 1); w = w * w * (3 - 2 * w)
    P = np.where(A, P + (H[tuple(idx)] - P) * np.where(np.abs(H[tuple(idx)] - P) < 1.5, w, 0), np.nan).astype(np.float32)
    print('ponts : cases', int(A.sum()), 'culées', int(terre.sum()))
    h = H - Y0; p = P - Y0
    # l'eau : un seul niveau pour les deux fleuves (le modèle varie de ± 0,6 m selon le jour du vol)
    lit = cv2.erode(me.astype(np.uint8), np.ones((3, 3), np.uint8)) > 0
    large = ndi.distance_transform_edt(np.pad(me, 1, constant_values=True))[1:-1, 1:-1] > 7                       # au large : toujours de l'eau
    h[large | (lit & (h < EAU + 1.1)) | (me & (h < EAU + 0.5)) | (h < EAU)] = EAU
    np.savez_compressed(RAW + 'relief_1m.npz', h=h, p=p, x0=X0, z0=Z0, pas=1)
    sortie(h, p, marche=None, faits=faits)

def sortie(h, p, marche=None, faits=()):
    h2 = np.round(h[::2, ::2] * 100).astype(np.int16); p2 = p[::2, ::2]
    p2 = np.where(np.isnan(p2), -32768, np.round(np.nan_to_num(p2) * 100)).astype(np.int16)
    it = {'meta': (dict(x0=X0, z0=Z0, pas=2, nx=h2.shape[1], nz=h2.shape[0], ech=0.01, eau=EAU, arr=list(faits)), 'json'), 'h': (h2, 'bin.gz'), 'p': (p2, 'bin.gz')}
    if marche is not None: it.update(marche)
    paquet.ecrit(RAC + '/public/ville/relief.pk.tmp', it); os.replace(RAC + '/public/ville/relief.pk.tmp', RAC + '/public/ville/relief.pk')
    print('relief.pk', os.path.getsize(RAC + '/public/ville/relief.pk') // 1024, 'Ko', h2.shape)

if __name__ == '__main__': principal()
