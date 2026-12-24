"""Socle de l'équipe façades-photo : lecture des immeubles, redressement à plat des murs, direction de prise de vue, occultation, planches de contrôle.
Repère image d'un mur : px = u * ppm, py = (v1 - y) * ppm (u=0 à gauche, v1 en haut)."""
import os, sys, pickle, math, functools, hashlib, json
import numpy as np, cv2, numba as nb
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RAW = '/home/claude/raw/'; EQ = RAW + 'eq_photo/'
sys.path[:0] = [R + '/tools/ville', R + '/tools/facades']
TX0, TZ0 = -1280, -2176
PPM = 16                                     # image de travail : 6,25 cm par pixel (résolution verticale d'origine)
cv2.setNumThreads(1)

VILLE = RAW + 'ville/'                         # immeubles assemblés par tools/ville/immeubles.py : s_I_J.pkl, et par bloc de 4 x 4 secteurs la hauteur des toits
def bloc_de(I, J): return I // 4, J // 4
def prepare(I, J):
    """fabrique le bloc du secteur s'il manque (autre processus : la mémoire est rendue)"""
    A, B = bloc_de(I, J)
    if os.path.exists(f'{VILLE}blocs/fait_{A}_{B}.json') and os.path.exists(f'{VILLE}blocs/H_{A}_{B}.npy'): return
    import subprocess; subprocess.run([sys.executable, R + '/tools/ville/immeubles.py', f'{A},{B}'], check=True)
def existants():
    """secteurs qui contiennent des immeubles (d'après les maquettes rangées par sources.py), du centre vers les bords"""
    S = {tuple(map(int, f[2:-4].split('_')[:2])) for f in os.listdir(VILLE + 'src/bati') if f.startswith('b_')}; return sorted(S, key=lambda s: math.hypot(s[0] - 2.1, s[1] - 3.4))
def liste(): return sorted(tuple(map(int, f[2:-4].split('_'))) for f in os.listdir(VILLE) if f.startswith('s_') and f.endswith('.pkl'))
def secteur(I, J, masque=True):
    """{(i, j) tuile: [immeubles]} ; les ombres et occultations se calculent alors dans le bloc de ce secteur"""
    p = f'{VILLE}s_{I}_{J}.pkl'
    if masque: regle_bloc(*bloc_de(I, J))
    return pickle.load(open(p, 'rb')) if os.path.exists(p) else {}
def al(s): return int(hashlib.md5(s.encode()).hexdigest()[:8], 16) / 0xffffffff
def r2(v): return round(float(v), 2)
def mdn(a):
    """médiane d'un tableau (dix fois plus rapide que np.median sur les petits)"""
    a = np.asarray(a).ravel(); n = a.size
    if n == 0: return float('nan')
    k = n >> 1; p = np.partition(a, k); return float(p[k]) if n & 1 else (float(p[k]) + float(p[:k].max())) / 2
def mdn0(a):
    """médiane selon le premier axe"""
    k = len(a) >> 1; return np.partition(a, k, axis=0)[k] if len(a) else np.full(np.shape(a)[1:], np.nan)

@functools.lru_cache(maxsize=2)
def image(p): return cv2.imread(p)
@functools.lru_cache(maxsize=64)
def taille_image(p):
    """(largeur, hauteur) lues dans l'en-tête du JPEG"""
    try:
        b = open(p, 'rb').read(65536); i = 2
        while i + 9 < len(b):
            if b[i] != 255: i += 1; continue
            k = b[i + 1]
            if 0xC0 <= k <= 0xCF and k not in (0xC4, 0xC8, 0xCC): return (b[i + 7] << 8) + b[i + 8], (b[i + 5] << 8) + b[i + 6]
            i += 2 if k in (255, 1) or 0xD0 <= k <= 0xD8 else 2 + (b[i + 2] << 8) + b[i + 3]
    except OSError: return None
    im = image(p); return None if im is None else (im.shape[1], im.shape[0])

# ---------- redressement
def redresse(f, ppm=PPM):
    """mosaïque des sources d'un mur -> (image, masque des pixels photographiés, qualité cos θ, direction vers l'avion (x,y,z))"""
    w, h = max(1, round(f['L'] * ppm)), max(1, round((f['v1'] - f['v0']) * ppm))
    out = np.zeros((h, w, 3), np.uint8); fait = np.zeros((h, w), np.uint8); q = np.zeros((h, w), np.float32); vues = []
    S = []
    for s in f['src']:
        im = image(s['tex'])
        if im is None: continue
        H, W = im.shape[:2]; J = s['M'][:, :2] * [[W], [H]]
        U, sv, Vt = np.linalg.svd(J)
        if sv[0] < 1e-3: continue
        S.append((sv[1], sv, Vt, s, im))
    S.sort(key=lambda t: -t[0])                          # la source la plus nette d'abord
    for _, sv, Vt, s, im in S:
        m = np.zeros((h, w), np.uint8); p = np.c_[s['poly'][:, 0] * ppm, (f['v1'] - s['poly'][:, 1]) * ppm]
        cv2.fillPoly(m, [np.round(p * 16).astype(np.int32)], 255, cv2.LINE_8, 4); m[fait > 0] = 0
        if not m.any(): continue
        H, W = im.shape[:2]; M = s['M']; ss = 2 if sv[0] > 1.35 * ppm else 1           # photo plus fine que l'image voulue : suréchantillonnée ×2 puis réduite, pas de grain ni de crénelage
        a = 1 / (ppm * ss)
        A = np.array([[M[0, 0] * a * W, -M[0, 1] * a * W, (M[0, 1] * f['v1'] + M[0, 2]) * W - .5], [-M[1, 0] * a * H, M[1, 1] * a * H, (1 - M[1, 1] * f['v1'] - M[1, 2]) * H - .5]])
        A[:, 2] += A[:, 0] * .5 + A[:, 1] * .5
        ys, xs = np.nonzero(m); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        c = np.array([[x, y, 1] for x in (x0 * ss, x1 * ss) for y in (y0 * ss, y1 * ss)]) @ A.T
        a0 = np.maximum(np.floor(c.min(0)).astype(int) - 3, 0); b0 = np.minimum(np.ceil(c.max(0)).astype(int) + 4, [W, H])
        if (b0 - a0 < 2).any(): continue
        z = im[a0[1]:b0[1], a0[0]:b0[0]]; A2 = A.copy(); A2[:, 2] += A[:, :2] @ [x0 * ss, y0 * ss] - a0
        t = cv2.warpAffine(z, A2, ((x1 - x0) * ss, (y1 - y0) * ss), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        t = cv2.resize(t, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA) if ss > 1 else t
        mm = m[y0:y1, x0:x1] > 0; out[y0:y1, x0:x1][mm] = t[mm]; fait |= m; q[m > 0] = sv[1]
        c_ = min(1, sv[1] / sv[0]); vp = Vt[1]             # direction (dans le mur) écrasée par la prise de vue
        if vp[1] < 0: vp = -vp
        vp = vp * math.sqrt(1 - c_ * c_); n, d = f['n'], f['d']
        V = np.array([d[0] * vp[0] + n[0] * c_, vp[1], d[1] * vp[0] + n[1] * c_])
        vues.append((V, int(mm.sum()), float(c_), float(sv[1])))
    return out, fait, q, vues

# ---------- occultation : rayon de chaque point du mur vers l'avion (ou le soleil) dans la carte des toits
_mas, _bloc = {}, None
def regle_bloc(A, B): global _bloc; _bloc = (A, B)
def masques():
    """(hauteur des toits, None, x0, z0, pas) du bloc en cours"""
    if _bloc not in _mas:
        x0, z0, pas = json.load(open(f'{VILLE}blocs/H_{_bloc[0]}_{_bloc[1]}.json')); _mas.clear(); _mas[_bloc] = (np.load(f'{VILLE}blocs/H_{_bloc[0]}_{_bloc[1]}.npy', mmap_mode='r'), None, x0, z0, pas)
    return _mas[_bloc]
@nb.njit(cache=True)
def _rayons(H, x0, z0, pas, ox, oz, dx, dz, nx, nz, us, ys, V, recul, ymax, out):
    nzz, nxx = H.shape; hm = np.hypot(V[0], V[2]); sx, sz, sy = V[0] / hm * .35, V[2] / hm * .35, V[1] / hm * .35
    for i in range(len(us)):
        bx = ox + dx * us[i] + nx * recul; bz = oz + dz * us[i] + nz * recul
        for j in range(len(ys)):
            x, z, y = bx, bz, ys[j] + recul * V[1] / hm * 0; c = 0.
            for k in range(700):
                a = int((x - x0) / pas); b = int((z - z0) / pas)
                if a < 0 or b < 0 or a >= nxx or b >= nzz or y > ymax: break
                t = H[b, a] - y
                if t > c: c = t
                x += sx; z += sz; y += sy
            out[j, i] = c
def cache_par(f, V, recul=.55, pas=.25):
    """hauteur (m) de toit traversée par le rayon parti de chaque point du mur : 0 = visible. Image basse résolution (pas en m), haut en haut."""
    H, _, x0, z0, p = masques(); H = np.asarray(H)
    us = np.arange(pas / 2, max(f['L'], pas), pas); ys = np.arange(f['v1'] - pas / 2, min(f['v0'], f['v1'] - pas), -pas)
    out = np.zeros((len(ys), len(us)), np.float32); k = lambda v, c: int((v - c) / p); ox, oz = f['o'][0] + f['d'][0] * f['L'] / 2, f['o'][1] + f['d'][1] * f['L'] / 2; q = f['L'] / 2 + 55
    z = H[max(0, k(oz - q, z0)):max(1, k(oz + q, z0)):3, max(0, k(ox - q, x0)):max(1, k(ox + q, x0)):3]; ymax = float(z.max()) + 1. if z.size else 175.
    _rayons(H, x0, z0, p, f['o'][0], f['o'][1], f['d'][0], f['d'][1], f['n'][0], f['n'][1], us, ys, np.asarray(V, np.float64), recul, ymax, out)
    return out
def agrandit(a, w, h, inter=cv2.INTER_LINEAR): return cv2.resize(a, (w, h), interpolation=inter)

def contour(f, w, h, ppm=PPM):
    """masque du mur (contour moins trous)"""
    m = np.zeros((h, w), np.uint8); g = lambda p: [np.round(np.c_[np.asarray(p)[:, 0] * ppm, (f['v1'] - np.asarray(p)[:, 1]) * ppm] * 16).astype(np.int32)]
    cv2.fillPoly(m, g(f['poly']), 255, cv2.LINE_8, 4)
    for t in f['trous']: cv2.fillPoly(m, g(t), 0, cv2.LINE_8, 4)
    return m

# ---------- planches de contrôle
def planche(cases, chemin, W=1800, H=420, marge=8, fond=40):
    """cases = [(titre, [images])]. Chaque case est mise à la hauteur H, rangée par lignes."""
    lig, cur, x = [], [], 0
    for titre, ims in cases:
        ims = [cv2.cvtColor(i, cv2.COLOR_GRAY2BGR) if i.ndim == 2 else i for i in ims]
        k = min(H / max(i.shape[0] for i in ims), (W - 12) / (sum(i.shape[1] for i in ims) + 4 * len(ims)))
        ims = [cv2.resize(i, (max(1, int(i.shape[1] * k)), max(1, int(i.shape[0] * k))), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC) for i in ims]
        w = sum(i.shape[1] + 4 for i in ims); c = np.full((H + 18, max(w, 60), 3), fond, np.uint8); a = 0
        for i in ims: c[18:18 + i.shape[0], a:a + i.shape[1]] = i; a += i.shape[1] + 4
        cv2.putText(c, titre.encode('ascii', 'replace').decode()[:max(8, c.shape[1] // 6)], (1, 12), cv2.FONT_HERSHEY_SIMPLEX, .38, (90, 230, 255), 1, cv2.LINE_AA)
        if x + c.shape[1] > W and cur: lig.append(cur); cur, x = [], 0
        cur.append(c); x += c.shape[1] + marge
    if cur: lig.append(cur)
    out = np.full((len(lig) * (H + 18 + marge), W + 8, 3), fond, np.uint8)
    for r, L in enumerate(lig):
        x = 0
        for c in L: out[r * (H + 18 + marge):r * (H + 18 + marge) + c.shape[0], x:x + c.shape[1]] = c; x += c.shape[1] + marge
    os.makedirs(os.path.dirname(chemin), exist_ok=True); cv2.imwrite(chemin, out, [cv2.IMWRITE_JPEG_QUALITY, 88])
# façades témoins : (rue, rang parmi les plus grandes)
TEMOINS = ['Place Bellecour', 'Rue de la République', 'Rue du Président Édouard Herriot', 'Rue Mercière', 'Rue Saint-Jean', 'Quai de Bondy', 'Montée de la Grande-Côte', 'Boulevard de la Croix-Rousse', 'Rue Victor Hugo', 'Quai Romain Rolland', 'Rue de Brest', 'Quai Saint-Antoine', 'Rue Burdeau', 'Rue Édouard Herriot', 'Rue Auguste Comte', 'Place des Terreaux', 'Rue du Bœuf', 'Rue des Tables Claudiennes', 'Quai Jules Courmont', 'Montée des Carmélites']
def temoins(n=1, graine=0, S=None, filtre=None, rues=None):
    """[(immeuble, façade)] tirés dans les rues témoins (ou n façades au hasard si rues == 'hasard')"""
    import random
    g = random.Random(graine); par = {}
    for s in S or liste():
        for T in secteur(*s).values():
            for b in T:
                for f in b['facades']:
                    if f['cl'] == 'rue' and f['L'] > 7 and f['v1'] - f['v0'] > 9 and (filtre is None or filtre(b, f)): par.setdefault('hasard' if rues == 'hasard' else f.get('rue'), []).append((b, f))
    return [t for r in ([rues] if rues == 'hasard' else rues or TEMOINS) for t in g.sample(par.get(r, []), min(n, len(par.get(r, []))))]
