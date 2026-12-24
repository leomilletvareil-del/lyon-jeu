"""Bruits des nuages du jeu, répétables : volume 128^3 (forme, détail) et filaments des cirrus 1024^2. Lus par src/rendu/nuages.js.
   tools/verrou.sh python3 tools/rendu/nuages.py      -> public/assets/ciel/nuages.pk (environ 30 s)"""
import sys, os, io, json, numpy as np, numba as nb, cv2
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.join(D, '..', '..'); sys.path.insert(0, os.path.join(D, '..', 'ville')); N = 128
@nb.njit(fastmath=True, inline='always')
def hs(x, y, z, s):
    h = np.uint32(x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177); h = np.uint32((h ^ (h >> np.uint32(13))) * np.uint32(1274126177)); return np.uint32(h ^ (h >> np.uint32(16)))
@nb.njit(fastmath=True, inline='always')
def h01(x, y, z, s): return (hs(x, y, z, s) & np.uint32(0xffffff)) / 16777216.
@nb.njit(fastmath=True, inline='always')
def gr(x, y, z, s, a, b, c):
    h = hs(x, y, z, s) & np.uint32(15); u = a if h < 8 else b; v = b if h < 4 else (a if h == 12 or h == 14 else c); return (-u if h & 1 else u) + (-v if h & 2 else v)
@nb.njit(fastmath=True)
def perlin(x, y, z, p, s, py=0, pz=0):
    py = py or p; pz = pz or p; i = int(np.floor(x)); j = int(np.floor(y)); k = int(np.floor(z)); x -= i; y -= j; z -= k; u = x * x * x * (x * (x * 6 - 15) + 10); w = y * y * y * (y * (y * 6 - 15) + 10); t = z * z * z * (z * (z * 6 - 15) + 10); r = 0.
    for c in range(2):
        for b in range(2):
            for a in range(2): r += gr((i + a) % p, (j + b) % py, (k + c) % pz, s, x - a, y - b, z - c) * (u if a else 1 - u) * (w if b else 1 - w) * (t if c else 1 - t)
    return r
@nb.njit(fastmath=True)
def worley(x, y, z, p, s):
    i = int(np.floor(x)); j = int(np.floor(y)); k = int(np.floor(z)); d = 9.
    for c in range(-1, 2):
        for b in range(-1, 2):
            for a in range(-1, 2):
                X = (i + a) % p; Y = (j + b) % p; Z = (k + c) % p; dx = i + a + h01(X, Y, Z, s) - x; dy = j + b + h01(X, Y, Z, s + 1) - y; dz = k + c + h01(X, Y, Z, s + 2) - z; q = dx * dx + dy * dy + dz * dz
                if q < d: d = q
    return 1 - min(np.sqrt(d), 1.)
@nb.njit(parallel=True, fastmath=True)
def volumes():
    A = np.zeros((N, N, N), np.float32); B = np.zeros((N, N, N), np.float32)
    for k in nb.prange(N):
        for j in range(N):
            for i in range(N):
                x = i / N; y = j / N; z = k / N; p = 0.; a = 1.; n = 0.; f = 4
                for o in range(5): p += a * perlin(x * f, y * f, z * f, f, 11 + o); n += a; a *= .55; f *= 2
                p = min(max(p / n * 1.1 + .5, 0.), 1.); w = worley(x * 6, y * 6, z * 6, 6, 31) * .625 + worley(x * 12, y * 12, z * 12, 12, 41) * .25 + worley(x * 24, y * 24, z * 24, 24, 51) * .125
                A[k, j, i] = w * .75 + p * (1 - w * .75); B[k, j, i] = worley(x * 8, y * 8, z * 8, 8, 61) * .55 + worley(x * 16, y * 16, z * 16, 16, 71) * .28 + worley(x * 32, y * 32, z * 32, 32, 81) * .17
    return A, B
@nb.njit(parallel=True, fastmath=True)
def cirrus(M):
    """filaments étirés par le vent : cheveux d'ange (R), et moutons d'altitude (V)"""
    C = np.zeros((M, M, 2), np.float32)
    for j in nb.prange(M):
        for i in range(M):
            x = i / M; y = j / M; wx = .10 * perlin(x * 3, y * 3, .3, 3, 5) + .045 * perlin(x * 8, y * 8, .6, 8, 6) + .018 * perlin(x * 21, y * 21, .1, 21, 9); wy = .050 * perlin(x * 3, y * 3, .8, 3, 7) + .014 * perlin(x * 7, y * 7, .2, 7, 8)  # peu de travers : des cheveux, pas des volutes
            u = x + wx; v = y + wy; f = 0.; a = 1.; n = 0.; fu = 3; fv = 14
            for o in range(6): f += a * perlin(u * fu, v * fv, .37 + o, fu, 300 + o, fv); n += a; a *= .62; fu *= 2; fv *= 2
            g = 0.; a = 1.; m = 0.; fu = 4; fv = 40
            for o in range(4): g += a * perlin(u * fu, v * fv, .11 + o, fu, 320 + o, fv); m += a; a *= .6; fu *= 2; fv *= 2
            q = 0.; a = 1.; r = 0.; h = 2
            for o in range(4): q += a * perlin(x * h, y * h, .7 + o, h, 340 + o); r += a; a *= .5; h *= 2
            q = q / r; t = f / n + .30 * g / m; s = min(max((t + .02) / .46, 0.), 1.); e = min(max((q + .12) / .42, 0.), 1.); C[j, i, 0] = s * s * (3 - 2 * s) * e * e * (3 - 2 * e)
            w = worley((x + wx * .25) * 46, (y + wy * .25) * 46, .5, 46, 91) * .7 + worley((x + wx * .1) * 92, (y + wy * .1) * 92, .5, 92, 95) * .3; e2 = min(max((-q + .06) / .36, 0.), 1.); s = min(max((w - (.78 - .36 * e2)) / .30, 0.), 1.); C[j, i, 1] = s * s * (3 - 2 * s) * min(1., e2 * 2.5)
    return C
if __name__ == '__main__':
    import paquet
    if '--cirrus' in sys.argv:  # seulement les nappes d'altitude (15 s) : le reste du paquet est repris tel quel
        s = os.path.join(RAC, 'public', 'assets', 'ciel', 'nuages.pk'); b = open(s, 'rb').read(); n = int.from_bytes(b[4:8], 'little'); T = json.loads(b[8:8 + n]); it = {k: (d, T[k][2]) for k, d in paquet.lit(s).items()}; C = cirrus(1024); u = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8); w = lambda im, q: (lambda b: (Image.fromarray(im).save(b, 'WEBP', quality=q, method=5), b.getvalue())[1])(io.BytesIO())
        it['cirrus'] = (w(u(C[..., 0]), 90), 'webp'); it['moutons'] = (w(u(C[..., 1]), 80), 'webp'); os.makedirs('/home/claude/raw/eq_lumiere/tmp/ap', exist_ok=True); cv2.imwrite('/home/claude/raw/eq_lumiere/tmp/ap/cirrus.jpg', u(C[..., 0])); paquet.ecrit(s + '.neuf', it); os.replace(s + '.neuf', s); print({k: len(v[0]) if hasattr(v[0], '__len__') else 0 for k, v in it.items()}); sys.exit(0)
    A, B = volumes(); print('volumes', A.min(), A.mean(), A.max(), B.min(), B.mean(), B.max()); a0, a1 = A.min(), A.max(); b0, b1 = B.min(), B.max(); C = cirrus(1024); print('cirrus', C.mean((0, 1)))
    pl = lambda V: V.reshape(8, 16, N, N).transpose(0, 2, 1, 3).reshape(8 * N, 16 * N)  # 128 tranches rangées en 16 x 8
    u = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8); w = lambda im, q: (lambda b: (Image.fromarray(im).save(b, 'WEBP', quality=q, method=5), b.getvalue())[1])(io.BytesIO())
    it = {'meta': (dict(n=N, a=[float(a0), float(a1)], b=[float(b0), float(b1)]), 'json'), 'forme': (w(u(pl((A - a0) / (a1 - a0))), 88), 'webp'), 'detail': (w(u(pl((B - b0) / (b1 - b0))), 80), 'webp'), 'cirrus': (w(u(C[..., 0]), 90), 'webp'), 'moutons': (w(u(C[..., 1]), 80), 'webp')}
    s = os.path.join(RAC, 'public', 'assets', 'ciel', 'nuages.pk'); paquet.ecrit(s, it); print({k: len(v[0]) // 1024 for k, v in it.items() if k != 'meta'}); cv2.imwrite('/home/claude/raw/eq_lumiere/tmp/ap/cirrus.jpg', np.hstack([u(C[..., 0]), u(C[..., 1])]))
