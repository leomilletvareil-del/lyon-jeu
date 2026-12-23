"""Éléments d'architecture en Soupe, dimensions en mètres. Sans photo (T = -1) : à teinter avec Soupe.mappe / projette (voir monument.py)."""
import numpy as np
from soupe import *

UP = np.array([0., 1, 0])


def grille(P, ferme_u=False, inverse=False):
    """(a,b,3) points -> quads triangulés"""
    P = np.asarray(P, float)
    if ferme_u: P = np.concatenate([P, P[:1]], 0)
    a, b, c, d = P[:-1, :-1], P[1:, :-1], P[1:, 1:], P[:-1, 1:]
    T = np.concatenate([np.stack([a, b, c], 2).reshape(-1, 3, 3), np.stack([a, c, d], 2).reshape(-1, 3, 3)])
    s = Soupe(T[:, ::-1] if inverse else T, O=1)
    return s.prend(s.aires() > 1e-7)


def tour(profil, n=16, c=(0, 0, 0), A=40., secteur=None):
    """révolution d'un profil [(rayon, y)…] de bas en haut"""
    p = np.asarray(profil, float)
    t = np.linspace(0, 2 * np.pi, n, endpoint=False) if secteur is None else np.linspace(*secteur, n + 1)
    G = np.stack([np.cos(t)[:, None] * p[:, 0], np.broadcast_to(p[:, 1], (len(t), len(p))), np.sin(t)[:, None] * p[:, 0]], -1)
    s = grille(G, secteur is None, True).bouge(t=c); s.A[:] = A
    return s


def boite(x0, y0, z0, x1, y1, z1, dessous=True):
    v = np.array([[x, y, z] for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], float)
    q = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    if not dessous: q.pop(2)
    s = Soupe(np.array([[v[a], v[b], v[c]] for a, b, c, d in q] + [[v[a], v[c], v[d]] for a, b, c, d in q]), A=20., O=1)
    return s


def tube(pts, r, n=8, bouts=True, A=50.):
    """tube le long d'une polyligne ; r scalaire ou par point"""
    p = np.asarray(pts, float); r = np.broadcast_to(np.asarray(r, float), len(p))
    d = np.gradient(p, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9)
    G = []; u = np.cross(d[0], UP); u = np.array([1., 0, 0]) if np.linalg.norm(u) < 1e-3 else u; u /= np.linalg.norm(u)
    for i in range(len(p)):
        u = u - d[i] * (u @ d[i]); u /= np.linalg.norm(u); v = np.cross(d[i], u); t = np.linspace(0, 2 * np.pi, n, endpoint=False)
        G.append(p[i] + r[i] * (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v))
    G = np.array(G).transpose(1, 0, 2)
    S = [grille(G, True)]
    if bouts:
        for i, s in ((0, 1), (-1, -1)):
            c = G[:, i]; m = c.mean(0); T = np.stack([np.broadcast_to(m, c.shape), np.roll(c, -1, 0), c], 1); S.append(Soupe(T if s > 0 else T[:, ::-1], O=1))
    s = joint(S); s.A[:] = A
    # oriente vers l'extérieur
    m = s.prend(slice(0, 1)); k = np.argmin(np.linalg.norm(p - m.centres()[0], axis=1))
    if (m.normales()[0] @ (m.centres()[0] - p[k])) < 0: s.P = s.P[:, ::-1]; s.U = s.U[:, ::-1]
    return s


def moulure(chemin, profil, ferme=False, A=30., bouts=True):
    """profil [(saillie, hauteur)…] poussé le long d'un chemin horizontal [(x,y,z)…] ; saillie à droite du sens de marche (vers l'extérieur si le chemin tourne dans le sens direct vu du dessus… vérifié par `cote`)"""
    c = np.asarray(chemin, float); n = len(c); p = np.asarray(profil, float)
    if ferme: d1 = np.roll(c, -1, 0) - c; d0 = c - np.roll(c, 1, 0)
    else: d = np.diff(c, axis=0); d1 = np.vstack([d, d[-1:]]); d0 = np.vstack([d[:1], d])
    def nor(d): m = np.stack([-d[:, 2], 0 * d[:, 0], d[:, 0]], 1); return m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    n0, n1 = nor(d0), nor(d1); m = n0 + n1; m /= np.maximum((m * n1).sum(1, keepdims=True), .35)      # onglet
    G = c[:, None] + m[:, None] * p[None, :, :1] + UP * p[None, :, 1:]
    s = grille(G, ferme); s.A[:] = A
    S = [s]
    if bouts and not ferme and len(p) > 2:
        import mapbox_earcut as ec
        i = ec.triangulate_float64(p, np.array([len(p)], np.uint32)).astype(int).reshape(-1, 3)
        for e in (0, -1):
            T = G[e][i]; q = Soupe(T, A=20., O=1); dd = -(d1[0]) if e == 0 else d0[-1]
            inv = (q.normales() @ dd) < 0; q.P[inv] = q.P[inv][:, ::-1]; S.append(q)
    return joint(S)


# profils [(saillie, y)] pour une hauteur h et une saillie e ; de bas en haut
def corniche_classique(h, e):
    p = [(0, 0), (.12, .02), (.12, .12), (.2, .16), (.3, .28), (.34, .3), (.34, .36), (.78, .42), (.78, .62), (.84, .64), (.9, .72), (1, .84), (1, .96), (.96, 1), (0, 1.02)]
    return [(a * e, b * h) for a, b in p]
def bandeau(h, e): return [(0, 0), (.6 * e, .1 * h), (.7 * e, .3 * h), (e, .5 * h), (e, .9 * h), (.8 * e, h), (0, 1.05 * h)]


def colonne(h, r, n=20, ordre='corinthien', cannelures=False, detail=1):
    """colonne debout à l'origine, base et chapiteau compris"""
    d = 2 * r; S = []
    if detail == 0:
        return joint([tour([(r * 1.25, 0), (r * 1.25, .5 * r), (r, .7 * r), (r * .86, h - 2.2 * r), (r * 1.25, h - .3 * r), (r * 1.3, h)], 6), ])
    S.append(boite(-1.38 * r, 0, -1.38 * r, 1.38 * r, .32 * r, 1.38 * r))
    b = [(1.36, .32), (1.4, .42), (1.36, .56), (1.2, .6), (1.13, .7), (1.2, .8), (1.26, .88), (1.2, .97), (1.04, 1.0), (1.0, 1.12)]
    hc = {'corinthien': 2.3, 'ionique': 1.0, 'dorique': .95}[ordre] * r
    y0, y1 = 1.12 * r, h - hc
    fut = [(r * (1 - .15 * ((t - .33) / .67) ** 1.6 if t > .33 else 1), y0 + (y1 - y0) * t) for t in (0, .33, .5, .67, .84, .97)]
    if cannelures:
        m = n * 2; t = np.linspace(0, 2 * np.pi, m, endpoint=False); f = np.where(np.arange(m) % 2 == 0, 1., .93)
        P = np.array(fut); G = np.stack([np.cos(t)[:, None] * P[:, 0] * f[:, None], np.broadcast_to(P[:, 1], (m, len(P))), np.sin(t)[:, None] * P[:, 0] * f[:, None]], -1)
        S += [tour([(a * r, c * r) for a, c in b], n), grille(G, True, True).matiere(A=20.)]
        S.append(tour([(fut[-1][0], fut[-1][1]), (r * .95, y1), ], n))
    else:
        S.append(tour([(a * r, c * r) for a, c in b] + fut[1:] + [(.95 * r, y1)], n))
    rh = .85 * r
    if ordre == 'corinthien':
        S.append(tour([(1.02 * r, y1 - .06 * r), (1.05 * r, y1), (.88 * r, y1 + .1 * r), (rh, y1 + .2 * r), (.9 * r, y1 + 1.2 * r), (1.12 * r, y1 + 1.85 * r), (1.22 * r, y1 + 1.95 * r)], n))
        for k, (nf, yb, hf, dep) in enumerate([(8, .1, 1.0, 0), (8, .55, 1.15, .5), (4, 1.05, .9, .5)]):     # rangs de feuilles
            for i in range(nf):
                a = (i + dep) * 2 * np.pi / nf; w = r * (.36 if k < 2 else .3)
                q = [(1.0, 0), (1.03, .35), (1.1, .7), (1.3, .92), (1.48 if k < 2 else 1.62, .95), (1.46 if k < 2 else 1.66, .8)]
                L = np.array([[(rr * r * (1.0 - .12 * abs(s)), y1 + (yb + hy * hf) * r, s * w * (1 - .55 * max(0, hy - .5) * 1.2) * (1 if j < 5 else .7)) for s in (-1, 0, 1)] for j, (rr, hy) in enumerate(q)])
                L[:, 1, 0] += .05 * r
                g = grille(L.transpose(1, 0, 2)); g = joint([g, g.bouge(e=1)]); g.P[len(g) // 2:] = g.P[len(g) // 2:][:, ::-1]
                S.append(g.bouge(roty(-a)).matiere(A=50.))
        y2 = y1 + 1.95 * r
        o = np.array([(np.cos(t) * rr, np.sin(t) * rr) for t, rr in [(i * np.pi / 8 + np.pi / 4, [1.72, 1.42, 1.28, 1.42][i % 4]) for i in range(16)]]) * r
        S.append(_plaque(o, y2, y1 + 2.3 * r))
    elif ordre == 'ionique':
        S.append(tour([(.95 * r, y1), (1.05 * r, y1 + .1 * r), (.95 * r, y1 + .2 * r), (1.15 * r, y1 + .5 * r)], n))
        for sx in (-1, 1):
            v = tour([(0, -1.05 * r), (.42 * r, -1.05 * r), (.3 * r, 0), (.42 * r, 1.05 * r), (0, 1.05 * r)], 12).bouge(np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]).T)
            S.append(v.bouge(t=(sx * 1.0 * r, y1 + .38 * r, 0)))
        S.append(boite(-1.2 * r, y1 + .72 * r, -1.2 * r, 1.2 * r, h, 1.2 * r))
    else:
        S.append(tour([(.86 * r, y1), (.95 * r, y1 + .05 * r), (.9 * r, y1 + .3 * r), (1.0 * r, y1 + .36 * r), (1.28 * r, y1 + .62 * r)], n)); S.append(boite(-1.35 * r, y1 + .62 * r, -1.35 * r, 1.35 * r, h, 1.35 * r))
    return joint(S)


def _plaque(o, y0, y1):
    import mapbox_earcut as ec
    o = np.asarray(o, float); i = ec.triangulate_float64(o, np.array([len(o)], np.uint32)).astype(int).reshape(-1, 3)
    haut = np.stack([o[:, 0], np.full(len(o), y1), o[:, 1]], 1)[i]; bas = np.stack([o[:, 0], np.full(len(o), y0), o[:, 1]], 1)[i]
    h = Soupe(haut, A=20., O=1); k = h.normales()[:, 1] < 0; h.P[k] = h.P[k][:, ::-1]
    b = Soupe(bas, A=20., O=1); k = b.normales()[:, 1] > 0; b.P[k] = b.P[k][:, ::-1]
    c = np.stack([np.stack([o[:, 0], np.full(len(o), y), o[:, 1]], 1) for y in (y0, y1)], 1)
    s = grille(c, True); m = s.centres() - np.array([o[:, 0].mean(), 0, o[:, 1].mean()]); m[:, 1] = 0
    if (s.normales() * m).sum() < 0: s.P = s.P[:, ::-1]
    return joint([h, b, s.matiere(A=25.)])
plaque = _plaque


def balustre(h, r=None, n=8):
    r = r or h * .13
    return tour([(r * 1.1, 0), (r * 1.1, .07 * h), (r * .75, .1 * h), (r * .7, .14 * h), (r * 1.15, .3 * h), (r * 1.1, .4 * h), (r * .55, .68 * h), (r * .55, .8 * h), (r * .85, .84 * h), (r * .6, .88 * h), (r * 1.1, .93 * h), (r * 1.1, h)], n, A=45.)


def balustrade(a, b, h=1., pas=.34, ep=.3, n=8, des=None, socle=.16, main=.16, L=0):
    """balustrade droite entre a et b (points au sol) ; des = écart entre les dés"""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; l = np.linalg.norm(d[[0, 2]]); an = np.arctan2(-d[2], d[0]); S = []
    des = des or l; nd = max(1, int(round(l / des))); p = d[1] / l
    def cis(s): s.P[..., 1] += s.P[..., 0] * p; return s
    S.append(cis(boite(0, 0, -ep / 2, l, socle, ep / 2))); S.append(cis(boite(0, h - main, -ep / 2 - .02, l, h, ep / 2 + .02)))
    for i in range(nd + 1):
        x = l * i / nd; S.append(cis(boite(x - ep * .62, 0, -ep * .62, x + ep * .62, h + .03, ep * .62)))
    B = balustre(h - socle - main, n=n)
    for i in range(nd):
        x0, x1 = l * i / nd + ep * .62, l * (i + 1) / nd - ep * .62; k = max(1, int(round((x1 - x0) / pas)))
        for j in range(k): S.append(cis(B.bouge(t=(x0 + (j + .5) * (x1 - x0) / k, socle, 0))))
    s = joint(S).matiere(L=L); f = joint([cis(boite(0, 0, -ep / 2, l, h, ep / 2))]).matiere(K=L + 1, L=2) if L < 2 else None
    return joint([s, f]).bouge(roty(an), a)


def marches(a, b, dehors, n, h, g, y0):
    """n marches entre a et b (xz), descendant vers `dehors` (xz) ; la plus haute touche la ligne a-b, y0 = pied"""
    a, b, o = (np.asarray(v, float) for v in (a, b, dehors)); o = o / np.linalg.norm(o); S = []
    for i in range(n):
        y = y0 + h * (n - i); r0, r1 = i * g, (i + 1) * g
        c = [a, b, b + o * r1, a + o * r1]
        S.append(_plaque(np.array(c), y0 - .3, y))
    return joint(S)


def croix(h, l, e): return joint([boite(-e, 0, -e, e, h, e), boite(-l, h * .62, -e, l, h * .62 + 2 * e, e)])


def candelabre(h=5.2, globes=3, n=8):
    """candélabre de pont ou de place : (fonte, lumière)"""
    f = [tour([(.3, 0), (.3, .12), (.24, .16), (.22, .5), (.26, .56), (.2, .64), (.1, .8), (.085, 1.6), (.12, 1.66), (.075, 1.74), (.055, h * .8), (.09, h * .8 + .05), (.05, h * .8 + .12), (.045, h - .35)], n)]
    lu = []
    def lanterne(c):
        f.append(tour([(.02, 0), (.13, .03), (.13, .07)], n).bouge(t=c)); lu.append(tour([(.12, .07), (.2, .22), (.21, .32), (.16, .44), (.02, .5)], n + 2, A=80.).bouge(t=c)); f.append(tour([(.17, .43), (.06, .52), (.02, .62), (.0, .68)], n).bouge(t=c))
    lanterne((0, h - .35, 0))
    for i in range(globes - 1):
        a = i * 2 * np.pi / max(1, globes - 1); d = np.array([np.cos(a), 0, np.sin(a)]); y = h * .8
        f.append(tube([d * .05 + UP * y, d * .3 + UP * (y - .08), d * .5 + UP * (y + .02), d * .55 + UP * (y + .2)], .025, 6)); lanterne(tuple(d * .55 + UP * (y + .18)))
    return joint(f).matiere('fer'), joint(lu).matiere('lumiere')


def cable(a, b, r=.04, fleche=0., n=8, seg=5):
    a, b = np.asarray(a, float), np.asarray(b, float); m = 2 if fleche == 0 else n; t = np.linspace(0, 1, m)[:, None]
    return tube(a + (b - a) * t - UP * fleche * 4 * t * (1 - t), r, seg, False)


def gonfle(img, masque, h, ep=.35, pas=.06, relief=.35, base=(0, 0, 0)):
    """statue tirée d'une silhouette photographiée : dos et face bombés. -> Soupe dont U = pixels de img ; face vers +z"""
    import cv2
    H, W = masque.shape; px = h / H
    k = max(1, int(round(pas / px)))
    m = (masque > 127).astype(np.uint8); d = cv2.distanceTransform(m, cv2.DIST_L2, 5) * px
    g = cv2.GaussianBlur(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), max(1, k)) / 255; g = g - cv2.GaussianBlur(g, (0, 0), 6 * k)
    R = ep; z = np.sqrt(np.clip(1 - (1 - np.clip(d / R, 0, 1)) ** 2, 0, 1)) * R
    z = cv2.GaussianBlur(z.astype(np.float32), (0, 0), k * .7) + relief * ep * np.clip(g, -.4, .4) * np.clip(d / R * 2, 0, 1)
    ys, xs = np.arange(0, H - 1, k), np.arange(0, W - 1, k)
    X, Y = np.meshgrid(xs, ys); Z = np.where(m[Y, X] > 0, np.maximum(z[Y, X], .01), 0); In = m[Y, X] > 0
    P = np.stack([(X - W / 2) * px, (H - Y) * px, Z], -1); U = np.stack([X, Y], -1).astype(float)
    T, V = [], []
    for j in range(len(ys) - 1):
        q = In[j, :-1].astype(int) + In[j, 1:] + In[j + 1, :-1] + In[j + 1, 1:]
        for i in np.nonzero(q >= 3)[0]:
            c = [(j, i), (j + 1, i), (j + 1, i + 1), (j, i + 1)]
            for t in ((0, 1, 2), (0, 2, 3)):
                idx = [c[x] for x in t]
                if all(In[a] for a in idx): T.append([P[a] for a in idx]); V.append([U[a] for a in idx])
    f = Soupe(np.array(T), np.array(V), A=60., O=1); b = f.copie(); b.P[..., 2] *= -.8; b.P = b.P[:, ::-1]; b.U = b.U[:, ::-1]
    # tranche : arêtes du bord
    s = joint([f, b]); return s.bouge(t=base)
