"""Rameaux (atlas 2048 x 1024 de 8 grappes de vraies feuilles) et écorces (atlas 1536 x 1024) -> public/assets/rues/feuilles.webp, ecorces.webp, ecorces_n.webp"""
import cv2, glob, os, numpy as np
from PIL import Image
A = '/home/claude/raw/eq_rues/acg/'; RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); S = RAC + '/public/assets/rues/'
def lit(n, c): f = glob.glob(f'{A}{n}_*_{c}.jpg'); return cv2.imread(f[0]).astype(np.float32) / 255
def feuilles(n, coupe=.0):
    """découpe chaque feuille du jeu : liste d'images BGRA, tige en bas"""
    c, o = lit(n, 'Color'), lit(n, 'Opacity')[:, :, 0]; k, lab, st, ce = cv2.connectedComponentsWithStats((o > .5).astype(np.uint8)); L = []
    for i in range(1, k):
        x, y, w, h, a = st[i]
        if a < 2500: continue
        q = 6; x0, y0, x1, y1 = max(x - q, 0), max(y - q, 0), x + w + q, y + h + q; al = (o * (lab == i))[y0:y1, x0:x1]; L.append(np.dstack([c[y0:y1, x0:x1], al]))
    return L
def grappe(L, n, teinte, rng, taille=(.20, .30), N=512, palme=False, sat=.8, sombre=.75):
    """rameau : n feuilles posées autour de brindilles, celles du fond plus sombres"""
    im = np.zeros((N, N, 4), np.float32); P = []
    for b in range(5 if not palme else 4):                                     # brindilles
        a = np.pi / 2 + (b - 2) * .5 + rng.normal(0, .1); p = np.array([N / 2, N * .93]); l = N * rng.uniform(.5, .74) * (1 - .12 * abs(b - 2))
        q = [p + np.array([np.cos(a), -np.sin(a)]) * l * t + np.array([0, 14 * np.sin(t * 5 + b)]) for t in np.linspace(0, 1, 7)]
        for u, v in zip(q[:-1], q[1:]): cv2.line(im, tuple(int(z) for z in u), tuple(int(z) for z in v), (.10, .16, .20, 1.), 3, cv2.LINE_AA)
        P += [(x, a) for x in q[1:]]
    for k in range(n):
        f = L[rng.integers(len(L))]; x, a = P[rng.integers(len(P))]; x = x + rng.normal(0, N * .05, 2); s = rng.uniform(*taille) * N / max(f.shape[:2]); an = np.degrees(a) - 90 + rng.normal(0, 42); z = k / n; e = rng.uniform(.55, 1)
        for j in range(5 if palme else 1):
            r = an + (j - 2) * 34 if palme else an; h, w = f.shape[:2]; M = cv2.getRotationMatrix2D((w / 2, h * .95), r, s); M[0] *= 1; M[:, 2] += x - [w / 2, h * .95]; R = np.array([[1, 0], [0, 1]]); g = cv2.warpAffine(f, M, (N, N), flags=cv2.INTER_AREA, borderValue=(0, 0, 0, 0))
            if g[:, [0, 1, -1, -2], 3].max() > .2 or g[[0, 1], :, 3].max() > .2: continue
            c = g[:, :, :3]; gr = c.mean(2, keepdims=True); c = (gr * (1 - sat) + c * sat) * np.array(teinte, np.float32) * (sombre + (1.12 - sombre) * z) * rng.uniform(.86, 1.1); al = g[:, :, 3:]; al = np.clip((al - .3) * 1.8, 0, 1)
            om = cv2.GaussianBlur(al, (0, 0), 5)[:, :, None] * .28; im[:, :, :3] *= 1 - om * (im[:, :, 3:] > 0); im[:, :, :3] = im[:, :, :3] * (1 - al) + c * al; im[:, :, 3:] = np.maximum(im[:, :, 3:], al)
    return im
if __name__ == '__main__':
    rng = np.random.default_rng(4); at = np.zeros((1024, 2048, 4), np.float32)
    J = [('LeafSet010', 88, (.66, .74, .72), (.14, .20), 0), ('LeafSet023', 96, (.62, .60, .55), (.11, .16), 0), ('LeafSet018', 24, (.55, .58, .50), (.15, .20), 1), ('LeafSet024', 120, (.80, .72, .72), (.10, .145), 0)]
    for k, (n, m, t, ta, pa) in enumerate(J):
        L = feuilles(n); print(n, len(L), [f.shape for f in L][:3])
        for v in (0, 1): at[v * 512:v * 512 + 512, k * 512:k * 512 + 512] = grappe(L, m, t, rng, ta, sat=.66, palme=bool(pa))
    a = at[:, :, 3]; c = at[:, :, :3]; w = (a > .5).astype(np.float32); f = c * w[:, :, None]; acc, wa = f.copy(), w.copy()
    for s in (3, 9, 27, 60): g = cv2.GaussianBlur(f, (0, 0), s); h = cv2.GaussianBlur(w, (0, 0), s); m = (wa < .5) & (h > 1e-3); acc[m] = (g / np.maximum(h, 1e-4)[:, :, None])[m]; wa[m] = 1
    im = (np.clip(np.dstack([acc[:, :, ::-1], a]), 0, 1) * 255).astype(np.uint8); Image.fromarray(im, 'RGBA').save(S + 'feuilles.webp', quality=84, alpha_quality=90, method=6, exact=True)
    v = im[:, :, :3] * (a[:, :, None]) + 150 * (1 - a[:, :, None]); cv2.imwrite('/tmp/feu.jpg', v[:, :, ::-1])
    C, N = [], []
    for n, t, s in (('Bark009', (.70, .72, .72), .85), ('Bark012', (.72, .72, .74), .55), ('Bark007', (.62, .64, .64), .5)):
        c = cv2.resize(lit(n, 'Color'), (512, 1024), interpolation=cv2.INTER_AREA); g = c.mean(2, keepdims=True); C.append((g * (1 - s) + c * s) * np.array(t, np.float32)); N.append(cv2.resize(lit(n, 'NormalGL'), (512, 1024), interpolation=cv2.INTER_AREA))
    for L, f, q in ((C, 'ecorces', 80), (N, 'ecorces_n', 78)): Image.fromarray((np.clip(np.hstack(L), 0, 1) * 255).astype(np.uint8)[:, :, ::-1]).save(S + f + '.webp', quality=q, method=6)
    cv2.imwrite('/tmp/eco.jpg', np.clip(np.hstack(C), 0, 1) * 255); print({f: os.path.getsize(S + f) // 1024 for f in os.listdir(S)})
