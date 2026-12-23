"""Rend les vues demandées par voir.mjs (lancer de rayons Embree, sans texture)."""
import json, numpy as np, cv2, math
from embreex import rtcore_scene as rtcs
from embreex.mesh_construction import TriangleMesh
J = json.load(open('/tmp/voir.json')); b = open('/tmp/voir.bin', 'rb').read(); o = 0; X = []
for n, t in zip(J['t'], ('<f4', '<f4', 'u1', '<f4', '<u4')): X.append(np.frombuffer(b, t, n // np.dtype(t).itemsize, o)); o += n
P, C, L, A, I = X[0].reshape(-1, 3), X[1].reshape(-1, 3), X[2].reshape(-1, 3), X[3], X[4].reshape(-1, 3); E = (L / 255.) ** 2 * 4; K = C * E; K[A < 0] = np.array([1, .93, .82]) * 1.6; K[A < -1] = np.array([1, .66, .34]) * .5; sc = rtcs.EmbreeScene(); TriangleMesh(sc, P[I].astype(np.float32)); W, H = 960, 540
for f, c in J['vues']:
    de, vers = np.array(c['de'], float), np.array(c['vers'], float); d = vers - de; d /= np.linalg.norm(d); r = np.cross(d, [0, 0, 1]); r /= np.linalg.norm(r); u = np.cross(r, d); t = math.tan(math.radians(c.get('fov', 62)) / 2); acc = np.zeros((H, W, 3), np.float32)
    for k in range(4):
        x = ((np.arange(W) + (k % 2 + .5) / 2) / W * 2 - 1) * t * W / H; y = (1 - (np.arange(H) + (k // 2 + .5) / 2) / H * 2) * t; X_, Y_ = np.meshgrid(x, y); D = d + X_[..., None] * r + Y_[..., None] * u; D = (D / np.linalg.norm(D, axis=-1, keepdims=True)).reshape(-1, 3).astype(np.float32); q = sc.run(np.repeat(de[None].astype(np.float32), len(D), 0), D, query='INTERSECT', output=1); p, U, V = q['primID'], q['u'], q['v']; g = p >= 0; im = np.zeros((len(D), 3), np.float32); im[~g] = (1, 0, 1); T = I[p[g]]; w = np.stack([1 - U[g] - V[g], U[g], V[g]], 1); im[g] = np.einsum('nij,ni->nj', K[T], w); acc += im.reshape(H, W, 3) / 4
    v = acc @ np.array([.21, .72, .07]); e = .20 / max(1e-3, float(np.exp(np.log(v + 1e-3).mean()))); e = min(max(e, .6), 4); a = acc * e; a = a * (1 + a / 9) / (1 + a); s = np.where(a < .0031, a * 12.92, 1.055 * np.maximum(a, 1e-6) ** (1 / 2.4) - .055); cv2.imwrite(f, (np.clip(s, 0, 1)[..., ::-1] * 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 90]); print(f, 'trous', round(float((np.abs(acc - np.array([1, 0, 1])).sum(-1) < .02).mean() * 100), 2), '%, expo', round(e, 2))
