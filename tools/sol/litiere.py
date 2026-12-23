"""Feuilles mortes vues de dessus : 16 feuilles (4 x 4 cases de 128) -> public/assets/rues/litiere.webp ; posées par le nuanceur du sol selon la carte de densité."""
import sys, os, numpy as np, cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from arbres2 import feuilles, etale, S
rng = np.random.default_rng(3); at = np.zeros((512, 512, 4), np.float32); L = []
for n, k, t in (('LeafSet021', 4, (.55, .62, .60)), ('LeafSet027', 2, (.50, .50, .46)), ('LeafSet012', 3, (.60, .62, .62)), ('LeafSet008', 2, (.66, .66, .62)), ('LeafSet010', 2, (.60, .62, .50)), ('LeafSet011', 2, (.85, .85, .85)), ('LeafSet006', 1, (.7, .7, .66))):
    F = feuilles(n, 1500); [L.append((F[i % len(F)], t)) for i in range(k)]
for i, (f, t) in enumerate(L[:16]):                                          # teinte de feuille tombée : brune, rousse ou jaune, plus vraiment verte
    h, w = f.shape[:2]; s = 116 / np.hypot(h, w); M = cv2.getRotationMatrix2D((w / 2, h / 2), rng.uniform(0, 360), s); M[:, 2] += [64 - w / 2, 64 - h / 2]; g = cv2.warpAffine(f, M, (128, 128), flags=cv2.INTER_AREA, borderValue=(0, 0, 0, 0)); c = g[:, :, :3]; q = c.mean(2, keepdims=True); r = c / np.maximum(q, 1e-3); br = np.array([[(.42, .95, 1.42), (.55, 1.0, 1.32), (.34, 1.05, 1.36), (.62, .98, 1.22)][i % 4]], np.float32); r = r * .38 + br * .62; g[:, :, :3] = q * r * np.array(t, np.float32); at[i // 4 * 128:i // 4 * 128 + 128, i % 4 * 128:i % 4 * 128 + 128] = etale(g)
im = (np.clip(np.dstack([at[:, :, 2::-1], at[:, :, 3]]), 0, 1) * 255).astype(np.uint8); Image.fromarray(im, 'RGBA').save(S + 'litiere.webp', quality=82, alpha_quality=90, method=6, exact=True); print(os.path.getsize(S + 'litiere.webp') // 1024, 'Ko'); cv2.imwrite('/tmp/rues/litiere.jpg', (im[:, :, :3] * (im[:, :, 3:] / 255.) + 110 * (1 - im[:, :, 3:] / 255.))[:, :, ::-1])
