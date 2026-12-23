"""Grain des matières d'armes : 8 vignettes carrées répétables (normale x, y ; rugosité ; hauteur ou teinte) -> public/assets/armes/details.webp (bande de 8, deux rangées : RG+B, A).
  python3 -I tools/armes/details.py     Bois, cuir, tissu : ambientCG (CC0). Le reste est calculé."""
import sys, os, numpy as np, cv2
RAC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); sys.path.insert(0, os.path.join(RAC, 'tools/rendu')); import acg
N = 512; g = np.random.default_rng(4)
def bruit(sx, sy, n=N):
    """bruit gaussien répétable, étiré"""
    f = np.fft.fft2(g.normal(size=(n, n))); y = np.fft.fftfreq(n)[:, None]; x = np.fft.fftfreq(n)[None]; q = np.real(np.fft.ifft2(f * np.exp(-2 * np.pi ** 2 * ((x * sx) ** 2 + (y * sy) ** 2)))); return (q - q.mean()) / q.std()
def normale(h, k): dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; l = np.sqrt(1 + dx * dx + dy * dy); return -dx / l, dy / l
def couche(h, k, r, a): nx, ny = normale(h, k); return np.stack([nx * .5 + .5, ny * .5 + .5, np.clip(r, 0, 1), np.clip(a, 0, 1)], -1)
n01 = lambda x, c=.18: np.clip(.5 + x * c, 0, 1)
L = []
# 0 acier bruni : microbillage fin, quelques rayures longues
h = bruit(1.1, 1.1) * .5 + bruit(2.6, 2.6) * .4; ray = np.zeros((N, N), np.float32)
for _ in range(46): x, y = g.integers(0, N, 2); a = g.normal(0, .35); l = g.integers(40, 260); p, q = (int(x), int(y)), (int(x + l * np.cos(a)), int(y + l * np.sin(a))); [cv2.line(ray, (p[0] + i * N, p[1] + j * N), (q[0] + i * N, q[1] + j * N), float(g.random() * .8 + .2), 1, cv2.LINE_AA) for i in (-1, 0, 1) for j in (-1, 0, 1)]
L.append(couche(h - ray * 2.2, .055, n01(bruit(9, 9) * .7 + bruit(2, 2) * .5) - ray * .25, n01(bruit(40, 40), .16) + ray * .25))
# 1 acier brossé : traits le long du canon
h = bruit(60, .7) + bruit(25, .55) * .7 + bruit(150, 1.6) * .6; L.append(couche(h, .050, n01(bruit(70, 1.2) + bruit(20, 20) * .4, .14), n01(bruit(90, 1.) * .8 + bruit(50, 50) * .5, .14)))
# 2 polymère grenu : petites pastilles serrées
c = bruit(3.0, 3.0); h = np.tanh(c * 1.4) + bruit(1.2, 1.2) * .25; L.append(couche(h, .42, n01(-h, .20), n01(h, .20)))
# 3 polymère lisse : peau d'orange légère
h = bruit(5.5, 5.5) + bruit(1.6, 1.6) * .28; L.append(couche(h, .055, n01(bruit(30, 30) + bruit(5, 5) * .5, .16), n01(bruit(24, 24), .12)))
# 4 caoutchouc
h = bruit(1.5, 1.5) + bruit(4.5, 4.5); L.append(couche(h, .16, n01(bruit(18, 18), .14), n01(bruit(12, 12), .14)))
def photo(i, k, inv=False):
    c = acg.carte(i, 'Color').astype(np.float32).mean(2); n = acg.carte(i, 'NormalGL').astype(np.float32); r = acg.carte(i, 'Roughness'); r = r.astype(np.float32); r = r.mean(2) if r.ndim == 3 else r; q = lambda x: cv2.resize(x, (N, N), interpolation=cv2.INTER_AREA); c, r = q(c), q(r); n = q(n)
    lo, hi = np.percentile(c, 1), np.percentile(c, 99); c = np.clip((c - lo) / (hi - lo), 0, 1); return np.stack([np.clip(.5 + (n[..., 2] / 255 - .5) * k, 0, 1), np.clip(.5 + (n[..., 1] / 255 - .5) * k, 0, 1), np.clip(.5 + (r - r.mean()) / 255 * 1.6, 0, 1), c], -1)
L += [photo('Wood026', 1.2), photo('Leather026', 1.3), photo('Fabric030', 1.2)]
A = np.concatenate(L, 1); B = np.concatenate([A[..., :3], np.repeat(A[..., 3:], 3, -1)], 0); im = (B * 255 + .5).astype(np.uint8); s = os.path.join(RAC, 'public/assets/armes/details.webp'); cv2.imwrite(s, im[..., ::-1], [cv2.IMWRITE_WEBP_QUALITY, 52]); cv2.imwrite('/tmp/details.jpg', cv2.resize(im[..., ::-1], (2048, 512))); print(im.shape, os.path.getsize(s) // 1024, 'Ko')
