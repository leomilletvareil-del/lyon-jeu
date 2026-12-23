"""Refait un atlas compact et propre à partir des photos utilisées par une Soupe."""
import numpy as np, cv2, os, sys
from soupe import *


def ramene(s):
    """uv répétées : ramenées dans l'image (étirées si elles couvrent plus d'un motif)"""
    for t in np.unique(s.T):
        if t < 0: continue
        h, w = pixels(t).shape[:2]; k = s.T == t; u = s.U[k]; d = np.array([w, h], float)
        lo = u.min(1); hi = u.max(1); bord = (lo > -.04 * d).all(1) & (hi < 1.04 * d).all(1)      # léger débordement au bord de la photo : ramené sur le bord (sinon : morceau pris à l'autre bout, triangle noir)
        u[bord] = u[bord].clip(0, d); s.U[k] = u; lo = u.min(1); hi = u.max(1)
        hors = (lo < -2).any(1) | (hi > d + 2).any(1)
        if not hors.any(): continue
        v = u[hors]; lo = lo[hors]; hi = hi[hors]
        base = np.floor(lo / d + 1e-4) * d
        v = v - base[:, None]; hi = hi - base
        f = np.minimum(1, (d - 1) / np.maximum(hi, 1e-6))
        v = v * f[:, None]
        u[hors] = v; s.U[k] = u


class Emballeur:
    """rangement « skyline » simple"""
    def __init__(s, W, H): s.W, s.H = W, H; s.sky = [(0, 0, W)]
    def pose(s, w, h):
        best = None
        for i in range(len(s.sky)):
            x = s.sky[i][0]
            if x + w > s.W: break
            y, j, rest = 0, i, w
            while rest > 0:
                y = max(y, s.sky[j][1]); rest -= s.sky[j][2]; j += 1
            if y + h > s.H: continue
            if best is None or (y + h, x) < best[:2]: best = (y + h, x, y)
        if best is None: return None
        top, x, y = best; n = []; ajoute = False
        for sx, sy, sw in s.sky:
            a, b = sx, sx + sw
            if b <= x or a >= x + w: n.append((sx, sy, sw)); continue
            if a < x: n.append((a, sy, x - a))
            if not ajoute: n.append((x, top, w)); ajoute = True
            if b > x + w: n.append((x + w, sy, b - x - w))
        m = []
        for q in sorted(n):
            if m and m[-1][1] == q[1]: m[-1] = (m[-1][0], q[1], m[-1][2] + q[2])
            else: m.append(q)
        s.sky = m
        return x, y


def aire2(u): a = u[:, 1] - u[:, 0]; b = u[:, 2] - u[:, 0]; return np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / 2


def morceaux(s, dens):
    """liste de (t, x0,y0,x1,y1, triangles, échelle) ; dens(t, tris) -> px/m maximal"""
    out = []
    for t in np.unique(s.T):
        k = np.nonzero(s.T == t)[0]; im = pixels(t); h, w = im.shape[:2]
        q = 4 if max(h, w) > 1024 else 1
        m = np.zeros((h // q + 2, w // q + 2), np.uint8)
        pts = np.round(s.U[k] / q * 16).astype(np.int32)
        for p in pts: cv2.fillConvexPoly(m, p, 255, cv2.LINE_8, 4)
        for p in pts: cv2.polylines(m, [p], True, 255, 1, cv2.LINE_8, 4)
        n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
        c = np.round(s.U[k].mean(1) / q).astype(int); c[:, 0] = c[:, 0].clip(0, m.shape[1] - 1); c[:, 1] = c[:, 1].clip(0, m.shape[0] - 1)
        l = lab[c[:, 1], c[:, 0]]
        for j in np.unique(l):
            tr = k[l == j]
            u = s.U[tr].reshape(-1, 2); lo = np.floor(u.min(0)).clip(0); hi = np.ceil(u.max(0))
            hi = np.minimum(np.maximum(hi, lo + 2), (w, h)); lo = np.minimum(lo, hi - 2).clip(0)
            a3 = s.aires()[tr].sum(); a2 = aire2(s.U[tr]).sum()
            d = np.sqrt(max(a2, 1e-6) / max(a3, 1e-6))
            out.append([t, lo, hi, tr, min(1., dens(t, tr) / max(d, 1e-6))])
    return out


def construit(s, taille=2048, dens=lambda t, tr: 24, marge=4, traite=None, mini=.12):
    """-> image BGR (taille²) ; s.V = uv finales (0..1, v vers le bas). traite(img, t, tris, coin) -> img nettoie un morceau"""
    ramene(s)
    L = morceaux(s, dens)
    f = 1.0; W = H = taille
    for c in (256, 512, 1024, 2048):                      # plus petit atlas où tout tient sans réduction
        if c >= taille: break
        E = Emballeur(c, c); q = sorted([(int(round((hi - lo)[1] * e)) + 2 * marge, int(round((hi - lo)[0] * e)) + 2 * marge) for t, lo, hi, tr, e in L], reverse=True)
        if sum(a * b for a, b in q) < c * c * .98 and all(E.pose(max(w, 2 + 2 * marge), max(h, 2 + 2 * marge)) is not None for h, w in q): W = H = c; break
    while True:
        R = []
        for i, (t, lo, hi, tr, e) in enumerate(L):
            w, h = np.maximum(np.round((hi - lo) * e * f), 2).astype(int)
            R.append((h + 2 * marge, w + 2 * marge, i))
        E = Emballeur(W, H); pos = {}; ok = sum(a * b for a, b, _ in R) < W * H
        if ok:
            for h, w, i in sorted(R, reverse=True):
                p = E.pose(w, h)
                if p is None: ok = False; break
                pos[i] = p
        if ok: break
        f *= .96
        if f < mini: raise RuntimeError('atlas trop petit')
    out = np.full((H, W, 3), 127, np.uint8); V = np.zeros_like(s.U)
    for h, w, i in R:
        t, lo, hi, tr, e = L[i]; x, y = pos[i]; iw, ih = w - 2 * marge, h - 2 * marge
        src = pixels(t)[int(lo[1]):int(hi[1]), int(lo[0]):int(hi[0])]
        sc = np.array([iw, ih]) / (hi - lo)
        if traite: src = traite(src, t, tr, lo)
        im = cv2.resize(src, (iw, ih), interpolation=cv2.INTER_AREA if e * f < 1 else cv2.INTER_LINEAR)
        m = np.zeros((h, w), np.uint8)
        uv = (s.U[tr] - lo) * sc + marge
        for p in np.round((uv - .5) * 16).astype(np.int32): cv2.fillConvexPoly(m, p, 255, cv2.LINE_8, 4)
        inn = np.zeros((h, w), np.uint8); inn[marge:h - marge, marge:w - marge] = 1; m &= inn * 255
        if min(iw, ih) > 6: mm = cv2.erode(m, np.ones((3, 3), np.uint8)); m = mm if mm.any() else m
        if not m.any(): m[marge:h - marge, marge:w - marge] = 255
        pad = cv2.copyMakeBorder(im, marge, marge, marge, marge, cv2.BORDER_REPLICATE)
        _, lab = cv2.distanceTransformWithLabels((m == 0).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        ys, xs = np.nonzero(m); table = np.zeros((lab.max() + 1, 3), np.uint8); table[lab[ys, xs]] = pad[ys, xs]
        out[y:y + h, x:x + w] = np.where(m[..., None] > 0, pad, table[lab])
        V[tr] = (uv + (x, y)) / (W, H)
    s.V = V
    print(f'  atlas {W} : {len(L)} morceaux, réduction {f:.2f}', file=sys.stderr)
    return out


def webp(img, q=82):
    ok, b = cv2.imencode('.webp', img, [cv2.IMWRITE_WEBP_QUALITY, q]); return b.tobytes()
