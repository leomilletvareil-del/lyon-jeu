"""Aperçu texturé d'un avatar assemblé, avant emballage : python3 tools/gens/_vue_tex.py sortie.jpg id,id [haut] [y0]   (lit etape/<id>.npz et fini/<id>_*.png)"""
import sys; sys.path.insert(0, '/home/claude/lyon-jeu/tools/gens')
from commun import *; import numba as nb; from PIL import Image
@nb.njit(cache=True)
def trame(X, Y, Z, U, V, L, pg, tri, T, W, H, im, zb):
    n = T.shape[1]
    for t in range(len(tri)):
        a, b, c = tri[t]; p = pg[a]; x0, y0, x1, y1, x2, y2 = X[a], Y[a], X[b], Y[b], X[c], Y[c]; d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9: continue
        for j in range(max(0, int(min(y0, y1, y2))), min(H - 1, int(max(y0, y1, y2)) + 1) + 1):
            for i in range(max(0, int(min(x0, x1, x2))), min(W - 1, int(max(x0, x1, x2)) + 1) + 1):
                w1 = ((i - x0) * (y2 - y0) - (x2 - x0) * (j - y0)) / d; w2 = ((x1 - x0) * (j - y0) - (i - x0) * (y1 - y0)) / d; w0 = 1 - w1 - w2
                if w0 < -1e-6 or w1 < -1e-6 or w2 < -1e-6: continue
                z = w0 * Z[a] + w1 * Z[b] + w2 * Z[c]
                if z > zb[j, i]:
                    u = min(n - 1, max(0, int((w0 * U[a] + w1 * U[b] + w2 * U[c]) * n))); v = min(n - 1, max(0, int((w0 * V[a] + w1 * V[b] + w2 * V[c]) * n)))
                    if p == 2 and T[p, v, u, 3] < 100: continue
                    zb[j, i] = z; l = w0 * L[a] + w1 * L[b] + w2 * L[c]
                    for k in range(3): im[j, i, k] = T[p, v, u, k] / 255. * l
def vue(i, cap, S=700, haut=1.95, y0=-.03, L=.62, cx=0.):
    b = np.load(BRUT + f'etape/{i}.npz'); t = b['tri']; ok = b['opt'][t[:, 0]] == 0; t = t[ok]; T = np.zeros((7, 1024, 1024, 4), np.uint8); T[3:] = 90
    for p, n in enumerate(('corps', 'tete', 'cheveux')): a = np.array(Image.open(BRUT + f'fini/{i}_{n}.png').convert('RGBA').resize((1024, 1024))); T[p] = a
    P, N = b['P'], b['N']; c, s = np.cos(cap), np.sin(cap); x = P[:, 0] * c - P[:, 2] * s; z = P[:, 0] * s + P[:, 2] * c; nx = N[:, 0] * c - N[:, 2] * s; nz = N[:, 0] * s + N[:, 2] * c; e = S / haut; W = int(S * L); l = (.42 + .75 * np.clip(nx * .45 + N[:, 1] * .5 + nz * .74, 0, 1)) * 1.5
    im = np.full((S, W, 3), .62); zb = np.full((S, W), -1e9); trame(W / 2 + (x - cx) * e, S - (P[:, 1] - y0) * e, z, b['uv'][:, 0] % 1, b['uv'][:, 1] % 1, l, b['page'], t.astype(np.int64), T, W, S, im, zb); return (np.clip(im, 0, 1) ** .85 * 255).astype(np.uint8)
if __name__ == '__main__':
    k = dict(haut=float(sys.argv[3]) if len(sys.argv) > 3 else 1.95, y0=float(sys.argv[4]) if len(sys.argv) > 4 else -.03); Image.fromarray(np.vstack([np.hstack([vue(i, c, **k) for c in (0., .7, 1.57, 3.14, -.8)]) for i in sys.argv[2].split(',')])).save(sys.argv[1], quality=90)
