"""Planches d'images des effets : fumée, poussière et feu calculés en volume (lumière de six côtés), vignettes et traces dessinées par formules. Aucune image extérieure.
   tools/verrou.sh python3 tools/rendu/effets.py [fumee] [poussiere] [feu] [divers] [decalques] [--apercu dossier]     (sans nom : tout, environ 8 minutes ; --range : assemble seulement les planches déjà calculées ; sur la ferme : tools/rendu/ferme.mjs)
Sortie : public/assets/mat/effets.pk (lu par src/rendu/effets/planches.js). Intermédiaires : /home/claude/raw/eq_lumiere/effets/*.npy
 a = lumière venant de droite, du haut, de derrière, opacité ; b = de gauche, du bas, de face, émission (0..1)"""
import sys, os, io, numpy as np, cv2, numba as nb
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.join(D, '..', '..'); sys.path.insert(0, os.path.join(D, '..', 'ville')); TMP = os.environ.get('LYON_EFFETS', '/home/claude/raw/eq_lumiere/effets'); os.makedirs(TMP, exist_ok=True)
rng = np.random.default_rng(7); PERM = np.concatenate([rng.permutation(256)] * 2).astype(np.int32); GR = rng.normal(size=(256, 3)).astype(np.float32); GR /= np.linalg.norm(GR, axis=1, keepdims=True)

@nb.njit(fastmath=True, cache=True, inline='always')
def grad3(x, y, z, P, G):
    i = int(np.floor(x)); j = int(np.floor(y)); k = int(np.floor(z)); x -= i; y -= j; z -= k; i &= 255; j &= 255; k &= 255
    u = x * x * x * (x * (x * 6 - 15) + 10); v = y * y * y * (y * (y * 6 - 15) + 10); w = z * z * z * (z * (z * 6 - 15) + 10); r = 0.
    for a in range(2):
        for b in range(2):
            for c in range(2):
                g = G[P[P[P[(i + a) & 255] + ((j + b) & 255)] + ((k + c) & 255)]]
                r += (g[0] * (x - a) + g[1] * (y - b) + g[2] * (z - c)) * (u if a else 1 - u) * (v if b else 1 - v) * (w if c else 1 - w)
    return r * 1.6
@nb.njit(fastmath=True, cache=True)
def fbm(x, y, z, o, P, G):
    s = 0.; a = .5; n = 0.
    for _ in range(o): s += a * grad3(x, y, z, P, G); n += a; a *= .52; x = x * 2.03 + 11.3; y = y * 2.03 + 5.7; z = z * 2.03 + 3.1
    return s / n
@nb.njit(fastmath=True, cache=True)
def bouillon(x, y, z, o, P, G):
    """bruit en choux-fleur : 0..1, 1 au sommet des bosses"""
    s = 0.; a = .5; n = 0.
    for _ in range(o): s += a * (1 - abs(grad3(x, y, z, P, G)) * 1.9); n += a; a *= .5; x = x * 2.07 + 7.3; y = y * 2.07 + 1.7; z = z * 2.07 + 9.1
    return s / n
@nb.njit(parallel=True, fastmath=True, cache=True)
def volume(N, M, t, seed, genre, P, G):
    """densité (et chaleur) d'une bouffée à l'instant t (0..1). genre : 0 fumée, 1 poussière projetée, 2 boule de feu"""
    R = np.zeros((M, N, N), np.float32); T = np.zeros((M, N, N), np.float32)
    r0 = (.40 + .52 * t ** .55) if genre == 0 else (.34 + .60 * t ** .42) if genre == 1 else (.74 + .20 * t ** .5)
    for k in nb.prange(M):
        z = (k + .5) / M * 2 - 1
        for j in range(N):
            y = 1 - (j + .5) / N * 2
            for i in range(N):
                x = (i + .5) / N * 2 - 1; r = np.sqrt(x * x + y * y + z * z)
                if r > r0 * 1.22: continue
                q = r / r0; an = (1.2 - q) * (.9 * t + .2); ca = np.cos(an); sa = np.sin(an); X = x * ca - y * sa; Y = x * sa + y * ca; Z = z   # le coeur tourne plus que le bord
                X /= r0; Y /= r0; Z /= r0
                if genre == 1:
                    rr = max(r / r0, .02); f = .55 + .45 * rr; X = X / rr * f; Y = Y / rr * f; Z = Z / rr * f; sc = 2.6   # filets rayonnants
                    n = .5 + .8 * fbm(X * sc + seed, Y * sc + rr * 1.1 - t * .5, Z * sc, 5, P, G); d = (1 - q * q) * 1.05 - (1 - n) * (.75 + .75 * t); d = max(0., min(1., d * 2.4)); R[k, j, i] = d * (1 - t) ** .5 * (.35 + .65 * min(1., n * 1.3))
                else:
                    wx = fbm(X * 1.3 + seed, Y * 1.3, Z * 1.3 + t * .5, 2, P, G) * .42; wy = fbm(X * 1.3 + 7.7, Y * 1.3 + seed, Z * 1.3 - t * .5, 2, P, G) * .42; sc = 1.75
                    b = bouillon((X + wx) * sc + seed, (Y + wy) * sc - t * .8, Z * sc + t * .35, 5, P, G); f = .5 + .7 * fbm((X + wy) * 3.1, (Y - wx) * 3.1 - t, Z * 3.1 + seed, 4, P, G); n = b * (.80 - .35 * t) + f * (.20 + .35 * t)
                    e = .85 + .75 * t; d = (1.06 - q ** 2.4) * 1.1 - (1 - n) * e; d = max(0., min(1., d * (3.4 - 1.9 * t))); R[k, j, i] = d * (1 - .55 * t)
                    if genre == 2:  # chaleur : tout brûle au départ ; puis les sommets des bouffées, mêlés d'air, noircissent d'abord et le feu ne reste que dans les creux
                        c = 1.34 - (.78 + 1.05 * t) * q ** 1.7 - 1.05 * t + .50 * (f - .5); T[k, j, i] = max(0., min(1., c))
    return R, T
@nb.njit(parallel=True, fastmath=True, cache=True)
def rend(R, T, sig):
    """six éclairages, opacité, chaleur vue ; caméra en +z"""
    M, N, _ = R.shape; dx = 2. / N; dz = 2. / M; O = np.zeros((N, N, 8), np.float32); X1 = np.zeros_like(R); X0 = np.zeros_like(R); Y1 = np.zeros_like(R); Y0 = np.zeros_like(R); Z0 = np.zeros_like(R)
    for k in nb.prange(M):
        for j in range(N):
            s = 0.
            for i in range(N): X0[k, j, i] = s; s += R[k, j, i] * dx
            for i in range(N): X1[k, j, i] = s - X0[k, j, i]
        for i in range(N):
            s = 0.
            for j in range(N): Y1[k, j, i] = s; s += R[k, j, i] * dx
            for j in range(N): Y0[k, j, i] = s - Y1[k, j, i]
    for j in nb.prange(N):
        for i in range(N):
            s = 0.
            for k in range(M): Z0[k, j, i] = s; s += R[k, j, i] * dz
            tot = s; tr = 1.; a = np.zeros(8)
            for k in range(M - 1, -1, -1):
                d = R[k, j, i]
                if d <= 0: continue
                e = 1 - np.exp(-d * sig * dz); w = tr * e; tr *= 1 - e; zf = tot - Z0[k, j, i]
                ta = (X1[k, j, i], Y1[k, j, i], Z0[k, j, i], X0[k, j, i], Y0[k, j, i], np.float32(zf))
                for q in range(6):
                    o = ta[q] * sig; L = .62 * np.exp(-o) + .27 * np.exp(-.32 * o) + .13 * np.exp(-.09 * o)
                    if q == 2: L = 1.35 * np.exp(-.8 * o) + .22 * np.exp(-.12 * o)
                    a[q] += w * L
                a[7] += w * T[k, j, i]; a[6] += w
            for q in range(6): O[j, i, q] = a[q] / max(a[6], 1e-4)
            O[j, i, 6] = a[6]; O[j, i, 7] = a[7] / max(a[6], 1e-4)
    return O

def flipbook(nom, genre, sig, cote=128, n=8):
    im = np.zeros((n * cote, n * cote, 8), np.float32); N = cote + cote // 4; M = 72
    for f in range(n * n):
        t = f / (n * n - 1); R, T = volume(N, M, t, 3.7 + genre * 9.1, genre, PERM, GR); o = rend(R, T, sig); o = cv2.merge([cv2.resize(o[..., q], (cote, cote), interpolation=cv2.INTER_AREA) for q in range(8)])
        g = np.linspace(-1, 1, cote); b = np.clip((1 - np.maximum(np.abs(g)[None], np.abs(g)[:, None])) * 9, 0, 1); o[..., 6] *= b; j, i = divmod(f, n); im[j * cote:(j + 1) * cote, i * cote:(i + 1) * cote] = o
        if f % 16 == 15: print(nom, f + 1, flush=True)
    al = im[..., 6]  # couleur prolongée sous les zones vides : pas de liseré sombre
    for q in list(range(6)) + [7]:
        w = al + 1e-4; f = cv2.GaussianBlur(im[..., q] * w, (0, 0), 5) / cv2.GaussianBlur(w, (0, 0), 5); k = np.clip(al * 12, 0, 1); im[..., q] = im[..., q] * k + f * (1 - k)
    np.save(os.path.join(TMP, nom + '.npy'), im.astype(np.float16)); return im

# ---------- outils 2D
def bruit2(n, f, s, o=4): # -1..1 environ
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n * f; return b2(x, y, s, o, PERM, GR)
@nb.njit(parallel=True, fastmath=True, cache=True)
def b2(x, y, s, o, P, G):
    r = np.zeros(x.shape, np.float32)
    for j in nb.prange(x.shape[0]):
        for i in range(x.shape[1]): r[j, i] = fbm(x[j, i], y[j, i], s, o, P, G)
    return r * 1.7
S = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def polaire(n): y, x = np.mgrid[0:n, 0:n].astype(np.float32); x = (x + .5) / n * 2 - 1; y = 1 - (y + .5) / n * 2; return x, y, np.hypot(x, y), np.arctan2(y, x)
def normale(h, amp): dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * amp; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5 * amp; l = np.sqrt(1 + dx * dx + dy * dy); return -dx / l, -dy / l, 1 / l
def six(h, a, amp, dos=.55, e=None):
    x, y, z = normale(h, amp); f = lambda v: np.clip(.52 + .5 * v, 0, 1.1); return np.dstack([f(x), f(y), np.full_like(h, dos), f(-x), f(-y), np.clip(.45 + .55 * z, 0, 1), a, np.zeros_like(h) if e is None else e]).astype(np.float32)

def divers():
    n = 512; x, y, r, an = polaire(n); L = {}
    # flammes de bouche : fuseau (le canon est en bas), étoile vue de face
    for k, s in enumerate((1.3, 8.9)):
        v = (y + 1) / 2; b = bruit2(n, 5, s, 4); c = bruit2(n, 13, s + 3, 3); la = (.10 + .50 * np.sin(np.pi * np.clip(v, 0, 1) ** .62) ** 1.2) * (1 + .5 * b); d = 1 - np.abs(x + .10 * b * v) / np.maximum(la, .02); e = np.clip(d, 0, 1) ** 1.15 * S(0, .05, v) * S(1., .55, v + .22 * b + .10 * c); L['flamme_' + 'ab'[k]] = six(e, S(.02, .3, e), 2, 1, np.clip(e * 1.25, 0, 1))
    b = bruit2(n, 6, 5.5, 4); br = np.abs(np.cos(an * 2.5 + .6)) ** 5 * .75 + np.abs(np.cos(an * 3.5 + 1.9)) ** 9 * .55; e = np.clip(np.exp(-r * 6.5) * 1.5 + np.exp(-r * (4.4 - 2.4 * br)) * br * 1.25 * (1 + .6 * b), 0, 1) * S(1, .55, r); L['etoile'] = six(e, S(.02, .35, e), 1, 1, e)
    e = np.exp(-(r * 3.4) ** 2) + .16 * np.exp(-r * 4) * S(1, .5, r); L['point'] = six(e, np.clip(e, 0, 1), 1, 1, np.clip(e, 0, 1)); e = np.exp(-(x * 3.2) ** 2) * S(-1, -.2, y) * S(1, .75, y); L['trait'] = six(e, e, 1, 1, np.clip(.25 + .75 * S(-1, .8, y), 0, 1) * np.clip(e * 1.4, 0, 1))
    # gouttes : corps étiré, reflet net
    for k, (ex, fin) in enumerate(((.42, 0), (.30, .35))):
        t = (y + .15) / .85; la = np.sqrt(np.clip(1 - np.clip(t, -1, 1) ** 2, 0, 1)) * ex * (1 - fin * np.clip(-y, 0, 1)); q = np.clip(1 - (np.abs(x) / np.maximum(la, 1e-3)) ** 2, 0, 1) * (np.abs(t) < 1); h = np.sqrt(q) * .4; c = six(h, S(.0, .12, q) * (.55 + .45 * (1 - q)), 170, .95); L['goutte' + ('2' if k else '')] = c
    for k, s in enumerate((2.2, 6.6)): # gerbes : filets et gouttelettes
        f = np.zeros((n, n), np.float32); g = np.random.default_rng(int(s * 10))
        for _ in range(26): a = g.normal(np.pi / 2, .72); l = g.uniform(.45, .98); w = g.uniform(1.5, 7); p = [(n / 2 + np.cos(a) * l * t * n / 2 + g.normal(0, 2), n * .93 - np.sin(a) * (l * t) * n * .86 * (1 - .10 * t)) for t in np.linspace(0, 1, 9)]; [cv2.line(f, tuple(int(q) for q in p[m]), tuple(int(q) for q in p[m + 1]), float(g.uniform(.45, 1)), max(1, int(w * (1 - m / 9) + 1)), cv2.LINE_AA) for m in range(8)]
        for _ in range(190): a = g.normal(np.pi / 2, .85); l = g.uniform(.2, 1.02) ** .6; cv2.circle(f, (int(n / 2 + np.cos(a) * l * n * .5), int(n * .93 - np.sin(a) * l * n * .88)), int(g.uniform(1, 6)), float(g.uniform(.5, 1)), -1, cv2.LINE_AA)
        b = bruit2(n, 7, s, 4); f = cv2.GaussianBlur(f, (0, 0), 1.6); v = .30 * S(1.05, .2, np.hypot(x, (y + .8) * .62)) * np.clip(.55 + b, 0, 1); a = np.clip(f + v, 0, 1); L['gerbe' + ('2' if k else '')] = six(cv2.GaussianBlur(a, (0, 0), 2), a * S(1, .93, np.maximum(abs(x), abs(y))), 26, 1.05)
    b = bruit2(n, 6, 3.1, 5); c = bruit2(n, 19, 1.1, 3); a = np.clip(S(.10, .55, np.abs(b) * -1.6 + .62 + .35 * c) * S(1, .45, r + .3 * b), 0, 1); L['ecume'] = six(a, a, 8, .7)
    for k, s in enumerate((4.4, 9.2)): a, h = tache(n, int(s * 10), 14, .30, .9); L['tache_' + 'ab'[k]] = six(h, a, 46, .5)
    fl = np.zeros((n, n), np.float32)
    for k in range(6):
        a = k * np.pi / 3
        for l, w in ((.85, 16),): cv2.line(fl, (n // 2, n // 2), (int(n / 2 + np.cos(a) * l * n / 2), int(n / 2 + np.sin(a) * l * n / 2)), 1., w, cv2.LINE_AA)
        for q in (.35, .6): [cv2.line(fl, (int(n / 2 + np.cos(a) * q * n / 2), int(n / 2 + np.sin(a) * q * n / 2)), (int(n / 2 + np.cos(a) * q * n / 2 + np.cos(a + e) * .2 * n / 2), int(n / 2 + np.sin(a) * q * n / 2 + np.sin(a + e) * .2 * n / 2)), 1., 11, cv2.LINE_AA) for e in (.9, -.9)]
    fl = np.clip(cv2.GaussianBlur(fl, (0, 0), 5) + np.exp(-(r * 2.2) ** 2) * .8, 0, 1); L['flocon'] = six(fl, fl, 6, .9); e = np.exp(-((r - .72) / .10) ** 2) * S(1, .9, r); L['anneau'] = six(e, e * .8, 5, .8, e); e = np.clip(np.exp(-r * 3.2) - .03, 0, 1) * S(1, .7, r); L['halo'] = six(e, e, 1, 1, e)
    noms = list(L); im = np.zeros((1024, 1024, 8), np.float32)
    for k, nom in enumerate(noms): j, i = divmod(k, 4); im[j * 256:j * 256 + 256, i * 256:i * 256 + 256] = cv2.merge([cv2.resize(L[nom][..., q], (256, 256), interpolation=cv2.INTER_AREA) for q in range(8)])
    np.save(os.path.join(TMP, 'divers.npy'), im.astype(np.float16)); import json; json.dump({nom: k for k, nom in enumerate(noms)}, open(os.path.join(TMP, 'divers.json'), 'w')); print('divers', noms); return im

def tache(n, seed, bras, corps, loin):
    """éclaboussure : masse centrale irrégulière, bras et gouttelettes étirées ; rend opacité et épaisseur"""
    g = np.random.default_rng(seed); x, y, r, an = polaire(n); b = bruit2(n, 5, seed * .37, 4); m = (r + b * .16 * (1 + r)) < corps; f = m.astype(np.float32)
    for _ in range(bras): a = g.uniform(0, 6.283); l = corps + g.exponential(.22); l = min(l, loin); w = g.uniform(.01, .045); p0 = corps * .5; cv2.line(f, (int(n / 2 + np.cos(a) * p0 * n / 2), int(n / 2 - np.sin(a) * p0 * n / 2)), (int(n / 2 + np.cos(a) * l * n / 2), int(n / 2 - np.sin(a) * l * n / 2)), 1., max(1, int(w * n * .35)), cv2.LINE_AA); cv2.ellipse(f, (int(n / 2 + np.cos(a) * l * n / 2), int(n / 2 - np.sin(a) * l * n / 2)), (max(2, int(w * n * .55)), max(2, int(w * n * .32))), -np.degrees(a), 0, 360, 1., -1, cv2.LINE_AA)
    for _ in range(bras * 9): a = g.uniform(0, 6.283); l = min(corps * .8 + g.exponential(.30), loin * 1.04); w = g.uniform(.003, .017) * (1.25 - l); cv2.ellipse(f, (int(n / 2 + np.cos(a) * l * n / 2), int(n / 2 - np.sin(a) * l * n / 2)), (max(1, int(w * n * g.uniform(1, 2.4))), max(1, int(w * n))), -np.degrees(a), 0, 360, 1., -1, cv2.LINE_AA)
    f = np.clip(cv2.GaussianBlur(f, (0, 0), n / 380), 0, 1); a = S(.35, .65, f + b * .12 * (f > .02)); d = cv2.distanceTransform((a > .5).astype(np.uint8), cv2.DIST_L2, 5) / n; h = np.clip(d / .030, 0, 1) ** .6 * .5 + .25 * np.exp(-((d - .010) / .006) ** 2); return a.astype(np.float32), (h * a).astype(np.float32)

def decalques():
    """64 vignettes de 256 px : a = couleur sRGB + opacité (ou hauteur, pour les flaques), b = normale x, y, rugosité, occlusion"""
    n = 512; x, y, r, an = polaire(n); A = np.zeros((2048, 2048, 4), np.float32); B = np.zeros((2048, 2048, 4), np.float32); B[..., :2] = .5; B[..., 2] = .9; B[..., 3] = 1
    def pose(k, c, a, h, amp=30, rug=.9, occ=None):
        bord = S(1, .93, np.maximum(abs(x), abs(y))); a = np.clip(a, 0, 1) * bord; nx, ny, _ = normale(cv2.GaussianBlur(h.astype(np.float32), (0, 0), 1.2), amp); c = np.broadcast_to(np.asarray(c, np.float32), (n, n, 3)) if np.ndim(c) < 3 else c; rug = np.broadcast_to(np.asarray(rug, np.float32), (n, n)); occ = np.ones((n, n), np.float32) if occ is None else occ
        f = lambda q: cv2.resize(np.ascontiguousarray(q, np.float32), (256, 256), interpolation=cv2.INTER_AREA); j, i = divmod(k, 8); s = (slice(j * 256, j * 256 + 256), slice(i * 256, i * 256 + 256)); w = a[..., None] + 1e-3; cp = cv2.GaussianBlur(c * w, (0, 0), 6) / cv2.GaussianBlur(np.repeat(w, 3, 2), (0, 0), 6); kk = np.clip(a * 6, 0, 1)[..., None]; c = c * kk + cp * (1 - kk)
        A[s] = np.dstack([f(np.clip(c, 0, 1)), f(a)]); B[s] = np.dstack([f(nx * .5 + .5), f(ny * .5 + .5), f(rug), f(occ)])
    hexa = lambda h: np.array([int(h[q:q + 2], 16) / 255 for q in (0, 2, 4)], np.float32)
    def fentes(seed, nb_, l0, l1, w0=2.2, part=.0): # fissures ramifiées depuis le centre
        g = np.random.default_rng(seed); f = np.zeros((n, n), np.float32)
        def suit(px, py, a, l, w, niv):
            for _ in range(int(l * n / 2 / 7)):
                a += g.normal(0, .22); qx = px + np.cos(a) * 7; qy = py + np.sin(a) * 7; cv2.line(f, (int(px), int(py)), (int(qx), int(qy)), 1., max(1, int(round(w))), cv2.LINE_AA); px, py = qx, qy; w *= .972
                if niv < 2 and g.random() < .055: suit(px, py, a + g.choice([-1, 1]) * g.uniform(.4, 1.1), l * g.uniform(.25, .5), w * .7, niv + 1)
        for q in range(nb_): a = q * 6.283 / nb_ + g.normal(0, .35); suit(n / 2 + np.cos(a) * part * n / 2, n / 2 + np.sin(a) * part * n / 2, a, g.uniform(l0, l1), w0, 0)
        return cv2.GaussianBlur(f, (0, 0), .8)
    def trou(k, seed, clair, fond, cr=.46, tr=.13, aig=.55, poudre=.5, halo=.85, ncr=5, gros=0.):
        """impact dans un matériau dur : trou, cratère à facettes, poudre claire autour, quelques fissures"""
        b = bruit2(n, 4, seed * 1.31, 5); c = bruit2(n, 11, seed * .77, 4); v = np.random.default_rng(seed); ang = 0
        for q in range(9): ang = np.maximum(ang, np.cos(an - v.uniform(0, 6.283)) * v.uniform(.55, 1.)) if q else np.cos(an - v.uniform(0, 6.283))
        rc = cr * (1 + aig * .45 * b + .16 * c + .18 * (ang - .8)); q = r / np.maximum(rc, .05); rt = tr * (1 + .35 * b); h = np.where(q < 1, -(1 - q ** 1.6), 0) + .16 * c * (q < 1) - .9 * S(1.15, .7, r / rt); f = fentes(seed, ncr, .25, .5, 2.4, cr * .8) if ncr else np.zeros((n, n), np.float32)
        gr = bruit2(n, 34, seed + 2.2, 3); col = fond * (1 + .22 * c + .16 * gr)[..., None]; col = col * (1 - .93 * S(1.25, .75, r / rt))[..., None]; po = poudre * S(halo * (1 + .3 * b), cr * .8, r) * np.clip(.62 + .8 * gr + .5 * c, 0, 1); a_cr = S(1.06, .97, q); col = clair * (1 + .1 * gr)[..., None] * (1 - a_cr[..., None]) + col * a_cr[..., None]; ff = f * (1 - a_cr); col = col * (1 - .85 * ff[..., None]); a = np.maximum(np.maximum(a_cr, po * .62), ff * .85)
        pose(k, col, a, h - .6 * ff, 46, .93, np.clip(1 - .55 * S(1., .2, q) * a_cr, 0, 1))
    for i in range(3): trou(i, 11 + i * 7, hexa('CFC0A0'), hexa('B9A580'), .40 + .06 * i, .12, .5, .5)
    for i in range(3): trou(3 + i, 41 + i * 5, hexa('E4DDCD'), hexa('A39A88'), .50 + .07 * i, .10, .9, .55, .95, 3)
    for i in range(2): trou(6 + i, 71 + i * 5, hexa('B4644A'), hexa('A8502F'), .40, .13, .55, .55)
    for i in range(3): trou(8 + i, 91 + i * 5, hexa('C6C2B8'), hexa('A9A59B'), .42 + .05 * i, .12, .6, .5, .9, 6)
    for i in range(2): # bois : trou net, fibres arrachées dans le sens du fil
        s = 120 + i * 9; b = bruit2(n, 4, s, 4); fil = b2(x * 15 + 40, y * 1.2 + 3, s * .3, 4, PERM, GR); q = np.hypot(x / .24, y / (.62 + .5 * fil)) * (1 + .25 * b); t = r / (.15 * (1 + .25 * b)); a = S(1.05, .8, q); col = hexa('B98D5C') * (1 + .35 * fil)[..., None] * (1 - .95 * S(1.15, .8, t))[..., None]; pose(11 + i, col, np.maximum(a, S(1.3, 1, t)), -.6 * S(1, .3, q) - S(1.2, .8, t) + .3 * fil * a, 30, .8, 1 - .5 * S(1.6, .8, t))
    for i in range(2): # tôle : trou noir, lèvre brillante, peinture écaillée
        s = 150 + i * 9; b = bruit2(n, 5, s, 4); t = r / (.26 * (1 + .12 * b)); e = r / (.56 * (1 + .5 * b)); a = S(1.04, .96, e); lev = np.exp(-((t - 1.15) / .22) ** 2); col = np.ones((n, n, 3), np.float32) * (.52 + .25 * lev + .10 * b)[..., None] * hexa('E6E8EC') * (1 - .985 * S(1.05, .9, t))[..., None]; pose(13 + i, col, np.maximum(a, .28 * S(1, .5, r)), lev * .8 - S(1.05, .8, t) - .25 * S(1., .2, r), 34, .32 + .4 * S(1.05, .9, t), 1 - .4 * S(1.4, .9, t))
    for i in range(2): # verre : étoile
        s = 170 + i * 9; g = np.random.default_rng(s); f = fentes(s, 13, .55, .98, 2.0, .05); an2 = fentes(s + 3, 9, .3, .7, 1.4, .05); f = np.maximum(f, an2 * .7)
        for q in range(5): rr = .10 + q * .13 + g.uniform(-.02, .02); f = np.maximum(f, np.exp(-((r - rr * (1 + .16 * bruit2(n, 3, s + q, 2))) * n / 2 / 1.3) ** 2) * (np.sin(an * g.integers(3, 6) + g.uniform(0, 6)) > .1) * .75)
        t = r / .07; a = np.maximum(np.clip(f, 0, 1) * .85, .55 * S(.30, .05, r) * np.clip(.6 + bruit2(n, 24, s, 3), 0, 1)); col = np.ones((n, n, 3), np.float32) * .93 * (1 - .96 * S(1.1, .8, t))[..., None]; pose(15 + i, col, np.maximum(a, S(1.1, .9, t)), f, 12, .25)
    for i in range(2): trou(17 + i, 190 + i * 5, hexa('5E4A36'), hexa('4A3826'), .46, .17, .8, .5, .92, 0)
    for i in range(2): trou(19 + i, 210 + i * 5, hexa('8B8A88'), hexa('5A5958'), .36, .13, .5, .42, .8, 4)
    sangc = hexa('5E0A08'); 
    for i in range(4): a, h = tache(n, 300 + i * 11, 13 + i * 3, (.30, .24, .34, .18)[i], .93); pose(24 + i, np.ones((n, n, 3), np.float32) * sangc * (1.25 - .75 * h)[..., None], a * .97, h, 26, .30)
    for i in range(2):
        g = np.random.default_rng(350 + i); f = np.zeros((n, n), np.float32)
        for _ in range(46): p = g.normal(0, .36, 2) * n / 2 + n / 2; w = min(g.exponential(6) + 2, 34); cv2.ellipse(f, (int(p[0]), int(p[1])), (int(w * g.uniform(1, 1.5)), int(w)), g.uniform(0, 180), 0, 360, 1., -1, cv2.LINE_AA)
        a = S(.4, .6, cv2.GaussianBlur(f, (0, 0), 1.4) + .10 * bruit2(n, 20, 3 + i, 2)); d = cv2.distanceTransform((a > .5).astype(np.uint8), cv2.DIST_L2, 5) / n; pose(28 + i, np.ones((n, n, 3), np.float32) * sangc * (1.2 - .6 * np.clip(d / .03, 0, 1))[..., None], a * .97, np.clip(d / .03, 0, 1) * .5, 26, .28)
    def flaque(k, s, col, rug, amp=.34): b = bruit2(n, 2.4, s, 3) * .75 + bruit2(n, 7, s + 4, 3) * .25; h = np.clip(1.02 - r * .98 - amp * b * S(0, .35, r), 0, 1); pose(k, col, h, np.zeros((n, n), np.float32), 0, rug); B[(k // 8) * 256:(k // 8) * 256 + 256, (k % 8) * 256:(k % 8) * 256 + 256, 2] = rug
    flaque(30, 5.1, hexa('4E0705'), .28); flaque(31, 9.4, hexa('4E0705'), .28); flaque(38, 2.4, hexa('0A0A0B'), .25); flaque(39, 7.7, hexa('191A1B'), .2, .55)
    for i in range(2): # traînée : filets dans le sens de la marche (v)
        s = 380 + i * 5; g = b2(x * 9 + 20, y * .7 + s, s * .1, 4, PERM, GR); b = bruit2(n, 6, s, 4); a = S(-.10, .45, g + .42 - abs(x) * 1.05 + .25 * b) * S(1, .75, abs(y)); pose(32 + i, np.ones((n, n, 3), np.float32) * sangc * (1.1 - .3 * g)[..., None], a * .85, g * a * .2, 18, .4)
    for i in range(2): # brûlure : coeur noir, rayons, bord roux
        s = 400 + i * 7; b = bruit2(n, 4, s, 5); ray = b2(np.cos(an) * 5 + 9, np.sin(an) * 5 + r * .5, s * .3, 4, PERM, GR); q = r * (1 + .30 * b - .34 * ray); a = S(1., .12, q) ** 1.25 * np.clip(.92 + .25 * bruit2(n, 22, s, 3), 0, 1); col = hexa('0B0A09') * (1 - S(.35, .9, q))[..., None] + hexa('2B2118') * S(.35, .9, q)[..., None]; pose(34 + i, col, a * .95, .1 * b, 10, .96)
    for i in range(2): s = 420 + i * 7; b = bruit2(n, 3, s, 5); q = np.hypot(x * (1.5 - .55 * (y + 1) / 2), (y - .1) * .92) * (1 + .4 * b); pose(36 + i, hexa('0D0C0B'), S(1, .05, q) ** 1.5 * np.clip(.85 + .4 * b, 0, 1) * .9, .05 * b, 8, .97)
    v = (y + 1) / 2; b = b2(x * 14 + 3, np.cos(v * 6.283) * 2, np.sin(v * 6.283) * 2 + 5, 3, PERM, GR) if False else bruit2(n, 24, 8.8, 3); bande = S(1., .84, abs(x)); rain = np.ones_like(x)
    for g_ in (-.42, 0, .42): rain *= 1 - .8 * np.exp(-((x - g_) / .055) ** 2)
    pose(40, hexa('121213'), np.ones((n, n), np.float32) * bande * rain * np.clip(.62 + .55 * b, 0, 1) * .9, np.zeros((n, n), np.float32), 0, .8); A[5 * 256:5 * 256 + 256, 0:256, 3] = cv2.resize((bande * rain * np.clip(.62 + .55 * b, 0, 1) * .9).astype(np.float32), (256, 256), interpolation=cv2.INTER_AREA)
    for i in range(2):
        g = np.random.default_rng(440 + i); f = np.zeros((n, n), np.float32)
        for _ in range(13): y0 = g.uniform(.15, .85) * n; x0 = g.uniform(.02, .35) * n; l = g.uniform(.25, .62) * n; cv2.line(f, (int(x0), int(y0)), (int(x0 + l), int(y0 + g.normal(0, 14))), float(g.uniform(.4, 1)), int(g.integers(1, 6)), cv2.LINE_AA)
        f = cv2.GaussianBlur(f, (0, 0), .8); pose(41 + i, hexa('B9BBBE'), np.clip(f, 0, 1), -f, 14, .4)
    for i in range(2): # semelle
        X = x * (1 if i == 0 else -1); cx = .07 * np.sin((y + .3) * 2.2); av = np.hypot((X - cx) / .36, (y - .34) / .56) < 1; ta = np.hypot((X - cx * .3) / .27, (y + .62) / .30) < 1; m_ = (av | ta).astype(np.float32); cr = (np.sin(y * 46 + np.abs(X) * 14) > -.25).astype(np.float32); b = bruit2(n, 12, 470 + i, 4); a = cv2.GaussianBlur(m_ * cr, (0, 0), 1.6) * np.clip(.55 + .9 * b, 0, 1); pose(43 + i, hexa('2A241D'), a * .75, a * .1, 8, .85)
    for i in range(2): a, h = tache(n, 480 + i * 13, 20, .34, .95); pose(45 + i, np.ones((n, n, 3), np.float32) * .96, a, h, 24, .32)
    for i in range(2): f = fentes(500 + i * 3, 4 + i, .6, 1.0, 4.2); pose(47 + i, hexa('100F0E'), np.clip(f * 1.15, 0, 1) * .92, -f, 20, .95)
    for i in range(2): # souffle de grenade sur un sol dur
        s = 520 + i * 9; b = bruit2(n, 4, s, 5); g = np.random.default_rng(s); f = np.zeros((n, n), np.float32)
        for _ in range(130): a = g.uniform(0, 6.283); l = .16 + g.exponential(.24); w = g.uniform(2, 9) * (1.2 - min(l, 1)); L = w * g.uniform(1.2, 4); cv2.ellipse(f, (int(n / 2 + np.cos(a) * l * n / 2), int(n / 2 - np.sin(a) * l * n / 2)), (int(L) + 1, int(w * .6) + 1), -np.degrees(a), 0, 360, 1., -1, cv2.LINE_AA)
        q = r * (1 + .3 * b); su = S(1, .1, q) ** 1.6; c = S(.24, .18, q); col = hexa('151311') * (1 - f)[..., None] + hexa('A09B92') * f[..., None]; col = col * (1 - c)[..., None] + hexa('5B5650') * c[..., None] * (1 + .4 * b)[..., None]; pose(49 + i, col, np.maximum(np.maximum(su * .8, f * .9), c), -c * (1 - q / .24) - .5 * f, 36, .95)
    b = bruit2(n, 10, 6.1, 5); pose(51, hexa('4B3A28') * 1., S(-.15, .35, b + .5 - abs(x) * .6) * S(1., .8, abs(x)) * .9, b * .3, 22, .8)
    np.save(os.path.join(TMP, 'decalques_a.npy'), A.astype(np.float16)); np.save(os.path.join(TMP, 'decalques_b.npy'), B.astype(np.float16)); print('decalques', flush=True)

def webp(im, q, qa=90): b = io.BytesIO(); Image.fromarray(np.clip(np.round(im * 255), 0, 255).astype(np.uint8), 'RGBA').save(b, 'WEBP', quality=q, alpha_quality=qa, method=5, exact=True); return b.getvalue()
if __name__ == '__main__':
    noms = [a for a in sys.argv[1:] if a in ('fumee', 'poussiere', 'feu', 'divers', 'decalques')] or ([] if '--range' in sys.argv else ['fumee', 'poussiere', 'feu', 'divers', 'decalques']); apercu = sys.argv[sys.argv.index('--apercu') + 1] if '--apercu' in sys.argv else None
    if 'fumee' in noms: flipbook('fumee', 0, 9.)
    if 'poussiere' in noms: flipbook('poussiere', 1, 6.)
    if 'feu' in noms: flipbook('feu', 2, 13.)
    if 'divers' in noms: divers()
    if 'decalques' in noms: decalques()
    import paquet, json
    it = {}; meta = {'cote': 1024, 'planches': {}, 'decalques': 1}; C = lambda f: np.load(os.path.join(TMP, f + '.npy')).astype(np.float32); R = lambda a, t: cv2.resize(a, (t, t), interpolation=cv2.INTER_AREA)
    for nom in ('fumee', 'poussiere', 'feu', 'divers'):
        if not os.path.exists(os.path.join(TMP, nom + '.npy')): continue
        im = C(nom); a = im[..., [0, 1, 2, 6]].copy(); b = im[..., [3, 4, 5, 7]].copy(); a[..., :3] *= .8; b[..., :3] *= .8  # 0,8 : place pour les bords à contre-jour (x 1,25 dans le shader)
        it[nom + '.a'] = (webp(a, 82, 92), 'webp'); it[nom + '.b'] = (webp(R(b, 512), 82, 95), 'webp'); meta['planches'][nom] = dict(cols=4, lignes=4, images=16, vignettes=json.load(open(os.path.join(TMP, 'divers.json')))) if nom == 'divers' else dict(cols=8, lignes=8, images=64)
        if apercu: cv2.imwrite(f'{apercu}/{nom}.jpg', np.clip(np.hstack([R(np.dstack([a[..., 2] * 0 + (im[..., q] * im[..., 6])] * 3), 700) for q in (0, 1)] + [R(np.dstack([im[..., 6]] * 3) if nom != 'feu' else np.dstack([im[..., 7] * im[..., 6]] * 3), 700)]) * 255, 0, 255), [1, 85])
    if os.path.exists(os.path.join(TMP, 'decalques_a.npy')):
        a, b = C('decalques_a'), C('decalques_b'); it['decalques.a'] = (webp(a, 84, 90), 'webp'); it['decalques.b'] = (webp(b, 84, 85), 'webp')
        if apercu: f = np.full((2048, 2048, 3), .55, np.float32); cv2.imwrite(f'{apercu}/decalques.jpg', np.clip(R((f * (1 - a[..., 3:]) + a[..., :3] * a[..., 3:])[:7 * 256 + 0], 1400)[..., ::-1] * 255, 0, 255), [1, 88])
    it = {'meta': (meta, 'json')} | it; s = os.path.join(RAC, 'public', 'assets', 'mat', 'effets.pk'); paquet.ecrit(s + '.tmp', it); os.replace(s + '.tmp', s); print({k: len(v[0]) // 1024 for k, v in it.items() if k != 'meta'}, round(os.path.getsize(s) / 1e6, 2), 'Mo')
