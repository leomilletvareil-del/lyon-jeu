"""Aperçu rapide sans navigateur : tampon de profondeur en numba, soleil avec ombre portée, ciel. python3 apercu.py <cle> "x,y,z,cx,cy,cz,fov;…" -> /tmp/v/ap_<cle>_<i>.jpg"""
import sys, os, numpy as np, cv2
from numba import njit
from monument import *


@njit(cache=True, fastmath=True)
def _z(V, Z, I):
    H, W = Z.shape
    for t in range(len(V)):
        a, b, c = V[t]
        if a[2] <= .05 or b[2] <= .05 or c[2] <= .05: continue
        d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        x0 = max(int(np.floor(min(a[0], b[0], c[0]))), 0); x1 = min(int(np.ceil(max(a[0], b[0], c[0]))), W - 1); y0 = max(int(np.floor(min(a[1], b[1], c[1]))), 0); y1 = min(int(np.ceil(max(a[1], b[1], c[1]))), H - 1)
        ia, ib, ic = 1 / a[2], 1 / b[2], 1 / c[2]
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px, py = x + .5 - a[0], y + .5 - a[1]
                v = (px * (c[1] - a[1]) - (c[0] - a[0]) * py) / d; w = ((b[0] - a[0]) * py - px * (b[1] - a[1])) / d
                if v < 0 or w < 0 or v + w > 1: continue
                q = (1 - v - w) * ia + v * ib + w * ic
                if q > Z[y, x]: Z[y, x] = q; I[y, x] = t


@njit(cache=True, fastmath=True)
def _ortho(V, Z):
    H, W = Z.shape
    for t in range(len(V)):
        a, b, c = V[t]; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        x0 = max(int(np.floor(min(a[0], b[0], c[0]))), 0); x1 = min(int(np.ceil(max(a[0], b[0], c[0]))), W - 1); y0 = max(int(np.floor(min(a[1], b[1], c[1]))), 0); y1 = min(int(np.ceil(max(a[1], b[1], c[1]))), H - 1)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px, py = x + .5 - a[0], y + .5 - a[1]
                v = (px * (c[1] - a[1]) - (c[0] - a[0]) * py) / d; w = ((b[0] - a[0]) * py - px * (b[1] - a[1])) / d
                if v < 0 or w < 0 or v + w > 1: continue
                q = (1 - v - w) * a[2] + v * b[2] + w * c[2]
                if q > Z[y, x]: Z[y, x] = q


def rend(s, vues, W=1000, H=640, soleil=(-.45, .62, .55), ss=2, sol=None, fond=(225, 200, 170), ao=True):
    """s : Soupe (uv en pixels) ; vues [(pos, cible, fov)] -> images"""
    L = np.asarray(soleil, float); L /= np.linalg.norm(L)
    if sol is not None:
        lo, hi = s.boite(); a, b = lo - 60, hi + 60; g = np.array([[[a[0], sol, a[2]], [a[0], sol, b[2]], [b[0], sol, b[2]]], [[a[0], sol, a[2]], [b[0], sol, b[2]], [b[0], sol, a[2]]]]); q = Soupe(g); s = joint([s, q])
    n = normales_lissees(s); C = s.C.copy(); k = s.O > 0
    if ao and k.any(): C[k] *= (1 - .82 * occlusion(s.P[k], n[k], s.P, 24))[..., None]
    # ombre
    u = np.cross(L, [0, 1, 0]); u /= np.linalg.norm(u); v = np.cross(u, L); B = np.stack([u, v, L]); Q = s.P @ B.T; q0 = Q.reshape(-1, 3).min(0); N_ = int(os.environ.get('OMBRE', 2400)); e = N_ / (Q.reshape(-1, 3).max(0) - q0)[:2].max(); Q = Q - q0; Q[..., :2] *= e
    S = np.full((N_ + 2, N_ + 2), -1e9); _ortho(Q, S)
    out = []
    for pos, cib, fov in vues:
        w, h = W * ss, H * ss; f = h / 2 / np.tan(np.radians(fov) / 2); pos = np.asarray(pos, float); d = np.asarray(cib, float) - pos; d /= np.linalg.norm(d); r = np.cross(d, [0, 1, 0]); r /= np.linalg.norm(r); up = np.cross(r, d)
        X = s.P - pos; V = np.stack([X @ r, X @ up, X @ d], -1)
        # découpe grossière au plan proche : triangles traversants subdivisés non gérés (ignorés)
        z = V[..., 2]; P2 = np.stack([w / 2 + f * V[..., 0] / np.maximum(z, 1e-3), h / 2 - f * V[..., 1] / np.maximum(z, 1e-3), z], -1)
        Z = np.zeros((h, w)); I = np.full((h, w), -1, np.int64); _z(P2, Z, I)
        im = np.empty((h, w, 3)); im[:] = np.array(fond) / 255.; im[:] = im * (1.05 - .35 * np.linspace(1, 0, h)[:, None, None]); im = im ** 2.2
        ys_, xs_ = np.nonzero(I >= 0)
        for i0 in range(0, len(ys_), 120000):                                      # par paquets de pixels : mémoire bornée
            ys, xs = ys_[i0:i0 + 120000], xs_[i0:i0 + 120000]
            t = I[ys, xs]; a, b, c = P2[t, 0], P2[t, 1], P2[t, 2]; px = xs + .5 - a[:, 0]; py = ys + .5 - a[:, 1]; dd = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1])
            v_ = (px * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * py) / dd; w_ = ((b[:, 0] - a[:, 0]) * py - px * (b[:, 1] - a[:, 1])) / dd
            bc = np.stack([(1 - v_ - w_) / a[:, 2], v_ / b[:, 2], w_ / c[:, 2]], 1); bc /= bc.sum(1, keepdims=True)
            uv = np.einsum('ij,ijk->ik', bc, s.U[t]); nn = np.einsum('ij,ijk->ik', bc, n[t]); nn /= np.linalg.norm(nn, axis=1, keepdims=True); wp = np.einsum('ij,ijk->ik', bc, s.P[t]); cc = np.einsum('ij,ijk->ik', bc, C[t])
            nn *= np.sign(-(nn * (wp - pos)).sum(1, keepdims=True) + 1e-9) if False else 1
            al = np.full((len(t), 3), .55)
            for i in np.unique(s.T[t]):
                if i < 0: continue
                k = s.T[t] == i; T_ = pixels(i); hh, ww = T_.shape[:2]; al[k] = T_[np.floor(uv[k, 1]).astype(int) % hh, np.floor(uv[k, 0]).astype(int) % ww] / 255.
            al = al ** 2.2; M = s.M[t]; o = M == IDM['or']; al[o] = np.array([.12, .5, .95]) * (.5 + .7 * al[o].mean(1, keepdims=True) ** .5); al[M == IDM['lumiere']] = .9
            nl = (nn @ L); qq = wp + nn * .06; q = qq @ B.T - q0; q[:, :2] *= e; sh = S[q[:, 1].astype(int).clip(0, N_ + 1), q[:, 0].astype(int).clip(0, N_ + 1)] > q[:, 2] + .12
            lum = np.where((nl > 0) & ~sh, nl, 0)[:, None] * np.array([.86, .96, 1.05]) * 2.1 + (.42 + .3 * nn[:, 1:2]) * np.array([1.15, 1.02, .92])
            col = al * lum * cc; vi = M == IDM['verre']
            if vi.any(): R_ = wp - pos; R_ /= np.linalg.norm(R_, axis=1, keepdims=True); rf = R_ - 2 * (R_ * nn).sum(1, keepdims=True) * nn; fr = .08 + .92 * (1 - np.abs((R_ * nn).sum(1, keepdims=True))) ** 5; col[vi] = (col * .5 + fr * np.array([.95, .8, .65]) * np.clip(.5 + rf[:, 1:2], 0, 1))[vi]
            im[ys, xs] = col
        im = cv2.resize(im, (W, H), interpolation=cv2.INTER_AREA)
        im = im * .9; im = (im * (2.51 * im + .03)) / (im * (2.43 * im + .59) + .14); out.append((im.clip(0, 1) ** (1 / 2.2) * 255).astype(np.uint8))
    return out


def ouvre(cle, niv=0):
    """construit le monument avec ses détails, sans atlas"""
    import details, importlib
    from fabrique import TOUT, NUM, niveau, trouve
    _, genre, nom, fichier, ids = TOUT[NUM[cle]]; m = Monument(cle, nom, fichier, genre, ids, NUM[cle])
    fn = trouve(cle, genre)
    if fn: fn(m)
    if genre == 'batiment': m.socle()
    s = m.tout(); s = s.prend((s.K <= niv) & (s.L >= niv)); atlas.ramene(s); return m, s


if __name__ == '__main__':
    # variables : NIV (niveau de détail), AO=1 (occlusion), SS (finesse), CACHE=1 (reprend le dernier assemblage), SOL, COL, W, H
    import pickle, soupe, time; t0 = time.time(); cle = sys.argv[1]; fc = f'/tmp/v/soupe_{cle}.pkl'
    if os.environ.get('CACHE') and os.path.exists(fc): s, soupe.IMGS[:], mem = pickle.load(open(fc, 'rb')); soupe._MEM.update(mem)
    else: m, s = ouvre(cle, int(os.environ.get('NIV', 0))); pickle.dump((s, soupe.IMGS, soupe._MEM), open(fc, 'wb'))
    print(cle, len(s), 'triangles', round(time.time() - t0, 1), 's'); lo, hi = s.boite(); sol = float(os.environ['SOL']) if 'SOL' in os.environ else None
    v = []
    for q in sys.argv[2].split(';'):
        q = [float(x) for x in q.split(',')]
        if len(q) <= 6: # azimut, distance, hauteur, hauteur visée, fov
            az, d, h = q[:3]; c = (lo + hi) / 2; y0 = lo[1] if sol is None else sol; pos = [c[0] + np.sin(np.radians(az)) * d, y0 + h, c[2] - np.cos(np.radians(az)) * d]; v.append((pos, [c[0], y0 + (q[3] if len(q) > 3 else (hi[1] - y0) * .45), c[2]], q[4] if len(q) > 4 else 55))
        else: v.append((q[:3], q[3:6], q[6] if len(q) > 6 else 55))
    ims = rend(s, v, int(os.environ.get('W', 1000)), int(os.environ.get('H', 640)), sol=sol, ao='AO' in os.environ, ss=int(os.environ.get('SS', 1))); n = int(os.environ.get('COL', 2)); print(round(time.time() - t0, 1), 's')
    while len(ims) % n: ims.append(np.zeros_like(ims[0]))
    cv2.imwrite(f'/tmp/v/ap_{cle}.jpg', np.vstack([np.hstack(ims[i:i + n]) for i in range(0, len(ims), n)]), [1, 90])
