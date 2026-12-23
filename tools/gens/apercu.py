"""Petit rendu logiciel (numba) pour contrôler les maillages sans navigateur."""
import numpy as np, numba as nb
@nb.njit(cache=True)
def trame(X, Y, Z, C, tri, W, H, im, zb):
    for t in range(len(tri)):
        a, b, c = tri[t]; x0, y0, x1, y1, x2, y2 = X[a], Y[a], X[b], Y[b], X[c], Y[c]
        d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
        if abs(d) < 1e-9: continue
        for j in range(max(0, int(min(y0, y1, y2))), min(H - 1, int(max(y0, y1, y2)) + 1) + 1):
            for i in range(max(0, int(min(x0, x1, x2))), min(W - 1, int(max(x0, x1, x2)) + 1) + 1):
                w1 = ((i - x0) * (y2 - y0) - (x2 - x0) * (j - y0)) / d; w2 = ((x1 - x0) * (j - y0) - (i - x0) * (y1 - y0)) / d; w0 = 1 - w1 - w2
                if w0 < -1e-6 or w1 < -1e-6 or w2 < -1e-6: continue
                z = w0 * Z[a] + w1 * Z[b] + w2 * Z[c]
                if z > zb[j, i]:
                    zb[j, i] = z
                    for k in range(3): im[j, i, k] = w0 * C[a, k] + w1 * C[b, k] + w2 * C[c, k]
def rendu(P, N, tri, coul, cap=0.0, haut=2.0, y0=-0.05, S=420, L=0.62, cx=0.0):
    """coul : (n,3) 0..1 par sommet ; cap en radians autour de y ; haut = mètres visibles en hauteur."""
    c, s = np.cos(cap), np.sin(cap); x = P[:, 0] * c - P[:, 2] * s; z = P[:, 0] * s + P[:, 2] * c; nx = N[:, 0] * c - N[:, 2] * s; nz = N[:, 0] * s + N[:, 2] * c
    e = S / haut; W = int(S * L); l = np.clip(0.35 + 0.65 * np.clip(nx * 0.45 + N[:, 1] * 0.5 + nz * 0.74, 0, 1), 0, 1) ** 0.8
    im = np.full((S, W, 3), 0.62); zb = np.full((S, W), -1e9); trame(W / 2 + (x - cx) * e, S - (P[:, 1] - y0) * e, z, coul * l[:, None], tri.astype(np.int64), W, S, im, zb)
    return (np.clip(im, 0, 1) * 255).astype(np.uint8)
