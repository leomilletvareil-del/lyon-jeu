"""Géométrie des panoramas : pose, projection, redressement d'un morceau de façade ; images SD (2048 x 1024) et tuiles HD, avec cache borné.
Monde du jeu : x est, y haut, z sud. Pose = (x, y, z, cap, tangage, roulis) en mètres et radians ; cap = azimut du centre de l'image, vers la droite depuis le nord."""
import os, math, shutil, functools, time
import numpy as np, cv2, numba as nb
from panoramax import prend, STO, PA
SD, HD = PA + 'sd/', PA + 'hd/'; LIBRE = float(os.environ.get('LYON_LIBRE', 6.2e9)); CACHE = 3.5e9; LS, HS = 2048, 1024
def chemin(s): s = s.decode() if isinstance(s, bytes) else s; return f'{s[:2]}/{s[2:4]}/{s[4:6]}/{s[6:8]}/{s[8:12]}-{s[12:16]}-{s[16:20]}-{s[20:]}'
def place():
    """garde le cache sous sa borne et le disque au large : les images les plus anciennes s'en vont"""
    F = [(e.stat().st_atime, e.stat().st_size, e.path) for d in (SD, HD) if os.path.isdir(d) for e in os.scandir(d) if e.is_file()]; tot = sum(f[1] for f in F); libre = shutil.disk_usage('/home').free
    for _, t, p in sorted(F):
        if tot < CACHE * .85 and libre > LIBRE: break
        os.remove(p); tot -= t; libre += t
    if libre < LIBRE: raise SystemExit('disque : moins de 6,2 Go libres, je m’arrête')
_n = [0]
def garde(d, nom, url):
    p = d + nom
    if os.path.exists(p): os.utime(p); return p
    b = prend(url)
    if b is None: return None
    os.makedirs(d, exist_ok=True); open(p + '.tmp', 'wb').write(b); os.replace(p + '.tmp', p); _n[0] += 1
    if _n[0] % 60 == 1: place()
    return p
def sd(i): i = i.decode() if isinstance(i, bytes) else i; return garde(SD, i + '.jpg', STO + chemin(i) + '/sd.jpg')
def image_sd(i): p = sd(i); return None if p is None else cv2.imread(p)
def grille(dens): return (5760, 2880, 720) if dens < 20 else (8192, 4096, 512)      # GoPro Max, Ladybug
def tuile(i, c, l): i = i.decode() if isinstance(i, bytes) else i; return garde(HD, f'{i}_{c}_{l}.jpg', f'{STO}{chemin(i)}/tiles/{c}_{l}.jpg')
# ---------- projection
def matrice(cap, tang=0., roul=0.):
    """lignes = droite, haut, avant de l'appareil dans le monde"""
    s, c = math.sin(cap), math.cos(cap); R0 = np.array([[c, 0, s], [0, 1, 0], [s, 0, -c]]); ct, st, cr, sr = math.cos(tang), math.sin(tang), math.cos(roul), math.sin(roul)
    T = np.array([[1, 0, 0], [0, ct, -st], [0, st, ct]]); Q = np.array([[cr, sr, 0], [-sr, cr, 0], [0, 0, 1]]); return Q @ T @ R0
def projette(P, pose, W=LS, H=HS):
    """points du monde (n, 3) -> colonnes et lignes dans l'image équirectangulaire"""
    d = (np.asarray(P, np.float64) - pose[:3]) @ matrice(*pose[3:6]).T; a = np.arctan2(d[:, 0], d[:, 2]); e = np.arctan2(d[:, 1], np.hypot(d[:, 0], d[:, 2])); return (a / (2 * math.pi) + .5) * W - .5, (.5 - e / math.pi) * H - .5
@nb.njit(cache=True, fastmath=True)
def _cartes(o, d, n, w, u0, y1, pas, larg, haut, C, R, W, H, mx, my):
    for j in range(haut):
        y = y1 - (j + .5) * pas
        for i in range(larg):
            u = u0 + (i + .5) * pas; px = o[0] + d[0] * u + n[0] * w - C[0]; py = y - C[1]; pz = o[1] + d[1] * u + n[1] * w - C[2]
            a = R[0, 0] * px + R[0, 1] * py + R[0, 2] * pz; b = R[1, 0] * px + R[1, 1] * py + R[1, 2] * pz; c = R[2, 0] * px + R[2, 1] * py + R[2, 2] * pz
            mx[j, i] = (np.arctan2(a, c) / 6.283185307179586 + .5) * W - .5; my[j, i] = (.5 - np.arctan2(b, np.sqrt(a * a + c * c)) / 3.141592653589793) * H - .5
def cartes(f, pose, u0, u1, y0, y1, ppm, w=0., W=LS, H=HS):
    larg, haut = max(1, int(round((u1 - u0) * ppm))), max(1, int(round((y1 - y0) * ppm))); mx, my = np.empty((haut, larg), np.float32), np.empty((haut, larg), np.float32)
    _cartes(np.array(f['o'], np.float64), np.array(f['d'], np.float64), np.array(f['n'], np.float64), float(w), float(u0), float(y1), 1. / ppm, larg, haut, np.array(pose[:3], np.float64), matrice(*pose[3:6]), float(W), float(H), mx, my); return mx, my
def redresse_sd(im, f, pose, u0, u1, y0, y1, ppm, w=0.):
    """morceau de façade [u0, u1] x [y0, y1] vu de face, tiré de l'image SD (le bord gauche et le bord droit de l'image se touchent)"""
    mx, my = cartes(f, pose, u0, u1, y0, y1, ppm, w); return cv2.remap(im, mx, my, cv2.INTER_CUBIC if ppm > 30 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
def redresse_hd(i, dens, f, pose, u0, u1, y0, y1, ppm, w=0., tolere=0):
    """même chose en pleine définition : seules les tuiles utiles sont demandées. -> image, nombre de tuiles ; None si une tuile manque"""
    W, H, T = grille(dens); mx, my = cartes(f, pose, u0, u1, y0, y1, ppm, w, W, H); nc = W // T; c0 = float(np.floor(mx.min() / T)); mx0 = mx
    if mx.max() - mx.min() > W / 2: mx0 = np.where(mx < W / 2, mx + W, mx)                     # morceau à cheval sur la couture de l'image
    a, b = int(math.floor((mx0.min() - 2) / T)), int(math.floor((mx0.max() + 2) / T)); l0, l1 = max(0, int(math.floor((my.min() - 2) / T))), min(H // T - 1, int(math.floor((my.max() + 2) / T))); toile = np.zeros(((l1 - l0 + 1) * T, (b - a + 1) * T, 3), np.uint8); n = 0; utile = set()
    for c, l in zip(((mx0[::8, ::8]) // T).astype(int).ravel(), ((my[::8, ::8]) // T).astype(int).ravel()): utile |= {(c, l)}
    for c, l in zip((np.r_[mx0[0], mx0[-1], mx0[:, 0], mx0[:, -1]] // T).astype(int), (np.r_[my[0], my[-1], my[:, 0], my[:, -1]] // T).astype(int)): utile |= {(c, l)}
    for c, l in utile:
        if not l0 <= l <= l1 or not a <= c <= b: continue
        p = tuile(i, c % nc, l); z = cv2.imread(p) if p else None
        if z is None or z.shape[:2] != (T, T): return None, n                                       # autre découpage : l'image réduite suffira
        toile[(l - l0) * T:(l - l0) * T + z.shape[0], (c - a) * T:(c - a) * T + z.shape[1]] = z; n += 1
    return cv2.remap(toile, (mx0 - a * T).astype(np.float32), (my - l0 * T).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE), n
