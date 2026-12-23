"""Volumes : formes données par une fonction signée (négative dedans), maillées finement avec des normales exactes, puis découpées au trait.
Tous les véhicules dessinés par l'équipe (carrosseries, carénages, coques, cabines) passent par ici : surfaces lisses, raccords doux, aucun modèle extérieur."""
import numpy as np, numba as nb
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import spline_filter1d, gaussian_filter1d
from scipy.sparse import coo_matrix
from maillage import decoupe, soude
# ---------- mélanges doux (cubiques : la courbure reste continue, les reflets aussi)
def smax(a, b, k): h = np.maximum(k-np.abs(a-b), 0)/k; return np.maximum(a, b) + h*h*h*k/6
def smin(a, b, k): h = np.maximum(k-np.abs(a-b), 0)/k; return np.minimum(a, b) - h*h*h*k/6
def pas(t): t = np.clip(t, 0, 1); return t*t*(3-2*t)
def entre(v, a, b): return pas((v-a)/(b-a))
def bosse(d): return np.exp(-d*d)
def pli(t): """0 d'un côté, pente 1 de l'autre, arrondi sur ±1 (t sans unité)."""; return np.where(t < -1, 0, np.where(t > 1, t, (t+1)**2/4))
# ---------- courbes et nappes : points donnés à la main, lissées puis évaluées en B-splines cubiques
@nb.njit(cache=True, fastmath=True)
def _b1(c, x0, h, t, o):
    n = len(c)
    for q in range(len(t)):
        u = (t[q]-x0)/h; u = min(max(u, 0.0), n-1.000001); i = int(u); f = u-i; g = 1-f; s = 0.0
        w0 = g*g*g/6; w1 = (4-6*f*f+3*f*f*f)/6; w2 = (4-6*g*g+3*g*g*g)/6; w3 = f*f*f/6
        s = w0*c[max(i-1, 0)] + w1*c[i] + w2*c[min(i+1, n-1)] + w3*c[min(i+2, n-1)]; o[q] = s
@nb.njit(cache=True, fastmath=True)
def _b2(C, x0, hx, y0, hy, a, b, o):
    n, m = C.shape
    for q in range(len(a)):
        u = min(max((a[q]-x0)/hx, 0.0), n-1.000001); v = min(max((b[q]-y0)/hy, 0.0), m-1.000001); i = int(u); j = int(v); f = u-i; g = 1-f; e = v-j; d = 1-e
        wx = (g*g*g/6, (4-6*f*f+3*f*f*f)/6, (4-6*g*g+3*g*g*g)/6, f*f*f/6); wy = (d*d*d/6, (4-6*e*e+3*e*e*e)/6, (4-6*d*d+3*d*d*d)/6, e*e*e/6); s = 0.0
        for k in range(4):
            r = min(max(i-1+k, 0), n-1); t = 0.0
            for l in range(4): t += wy[l]*C[r, min(max(j-1+l, 0), m-1)]
            s += wx[k]*t
        o[q] = s
def _filtre(v, axe): return spline_filter1d(v, order=3, axis=axe, mode='nearest')
class Courbe:
    """Courbe v(t) passant près des points donnés. lisse : rayon d'adoucissement en mètres. Constante au-delà des bouts."""
    def __init__(s, pts, lisse=.05, h=.01):
        p = np.array(sorted(pts), float); m = max(.04, 3*lisse); s.x0 = p[0, 0]-m; n = int(np.ceil((p[-1, 0]+m-s.x0)/h))+1; t = s.x0+h*np.arange(n); v = PchipInterpolator(p[:, 0], p[:, 1])(np.clip(t, p[0, 0], p[-1, 0])) if len(p) > 2 else np.interp(t, p[:, 0], p[:, 1])
        s.h = h; s.c = _filtre(gaussian_filter1d(v, lisse/h, mode='nearest') if lisse else v, 0)
    def __call__(s, t): t = np.atleast_1d(np.asarray(t, float)); o = np.empty(t.size); _b1(s.c, s.x0, s.h, t.ravel(), o); return o.reshape(t.shape)
class Nappe:
    """Surface v(a, b) d'après des sections : [(b, [(a, v)…])…]. Lissée dans les deux sens."""
    def __init__(s, sections, lisse_a=.03, lisse_b=.10, ha=.01, hb=.02):
        S = sorted(sections, key=lambda q: q[0]); a0 = min(p[0] for _, q in S for p in q)-3*lisse_a-.02; a1 = max(p[0] for _, q in S for p in q)+3*lisse_a+.02; A = a0+ha*np.arange(int(np.ceil((a1-a0)/ha))+1); L = []
        for _, q in S: q = np.array(sorted(q), float); L.append(PchipInterpolator(q[:, 0], q[:, 1])(np.clip(A, q[0, 0], q[-1, 0])) if len(q) > 2 else np.interp(A, q[:, 0], q[:, 1]))
        L = np.array(L); Bz = np.array([b for b, _ in S], float); b0 = Bz[0]-3*lisse_b-.04; b1 = Bz[-1]+3*lisse_b+.04; B = b0+hb*np.arange(int(np.ceil((b1-b0)/hb))+1); V = (PchipInterpolator(Bz, L, axis=0)(np.clip(B, Bz[0], Bz[-1])) if len(S) > 1 else np.repeat(L, len(B), 0)).T
        if lisse_a: V = gaussian_filter1d(V, lisse_a/ha, axis=0, mode='nearest')
        if lisse_b: V = gaussian_filter1d(V, lisse_b/hb, axis=1, mode='nearest')
        s.C = np.ascontiguousarray(_filtre(_filtre(V, 0), 1)); s.a0, s.b0, s.ha, s.hb = a0, b0, ha, hb
    def __call__(s, a, b): a, b = np.broadcast_arrays(np.asarray(a, float), np.asarray(b, float)); o = np.empty(a.size); _b2(s.C, s.a0, s.ha, s.b0, s.hb, np.ascontiguousarray(a).ravel(), np.ascontiguousarray(b).ravel(), o); return o.reshape(a.shape)
# ---------- polygones arrondis
@nb.njit(cache=True, fastmath=True)
def _poly(u, v, Q, o):
    n = len(Q)
    for q in range(len(u)):
        x, y = u[q], v[q]; d = 1e18; s = 1.0; j = n-1
        for i in range(n):
            ex, ey = Q[j, 0]-Q[i, 0], Q[j, 1]-Q[i, 1]; wx, wy = x-Q[i, 0], y-Q[i, 1]; l = ex*ex+ey*ey; t = min(max((wx*ex+wy*ey)/l, 0.0), 1.0) if l > 0 else 0.0; bx, by = wx-ex*t, wy-ey*t; d = min(d, bx*bx+by*by)
            a, b, c = y >= Q[i, 1], y < Q[j, 1], ex*wy > ey*wx
            if (a and b and c) or (not a and not b and not c): s = -s
            j = i
        o[q] = s*np.sqrt(d)
def _rentre(Q, r):
    """Polygone rentré de r (décalage des côtés vers l'intérieur)."""
    Q = np.array(Q, float); Q = Q[np.linalg.norm(Q-np.roll(Q, 1, 0), axis=1) > 1e-6]; a = Q; b = np.roll(Q, -1, 0); aire = (a[:, 0]*b[:, 1]-b[:, 0]*a[:, 1]).sum(); d = b-a; d /= np.maximum(np.linalg.norm(d, axis=1), 1e-12)[:, None]; n = np.stack([-d[:, 1], d[:, 0]], 1)*(1 if aire > 0 else -1); p = (a+n*r); o = []
    for i in range(len(Q)):
        p1, d1, p2, d2 = p[i-1], d[i-1], p[i], d[i]; c = d1[0]*d2[1]-d1[1]*d2[0]
        o.append(p2 if abs(c) < 1e-6 else p1+d1*(((p2-p1)[0]*d2[1]-(p2-p1)[1]*d2[0])/c))
    return np.array(o)
class Trace:
    """Contour fermé du plan (u, v), coins arrondis de rayon r ; appel : distance signée, négative dedans."""
    def __init__(s, pts, r=.02): s.r = r; s.Q = np.ascontiguousarray(_rentre(pts, r) if r else np.array(pts, float)); s.pts = np.array(pts, float)
    def __call__(s, u, v): u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float)); o = np.empty(u.size); _poly(np.ascontiguousarray(u).ravel(), np.ascontiguousarray(v).ravel(), s.Q, o); return o.reshape(u.shape)-s.r
def lisse_poly(pts, n=8):
    """Contour fermé lissé (Catmull-Rom) : pour des ouvertures sans angle."""
    p = np.array(pts, float); k = len(p); o = []
    for i in range(k):
        a, b, c, d = p[i-1], p[i], p[(i+1) % k], p[(i+2) % k]
        for t in np.arange(n)/n: o.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    return np.array(o)
# ---------- maillage d'une fonction
def gradient(f, P, h=1.2e-3):
    G = np.empty_like(P)
    for k in range(3): e = np.zeros(3); e[k] = h; G[:, k] = (f(P+e)-f(P-e))/(2*h)
    return G
def maille(f, bornes, h=.008, k=4, moitie=True, detend=2, bavard=False):
    """Maille f = 0 dans bornes ((x0,y0,z0),(x1,y1,z1)). moitie : x part de 0, la surface s'arrête net sur le plan de symétrie. Renvoie P, N, F."""
    from skimage.measure import marching_cubes
    a, b = np.array(bornes[0], float), np.array(bornes[1], float)
    if moitie: a[0] = 0
    n = np.ceil((b-a)/(h*k)).astype(int)*k; Xc = [a[i]+h*k*np.arange(n[i]//k+1) for i in range(3)]; G = np.stack(np.meshgrid(*Xc, indexing='ij'), -1); c = f(G.reshape(-1, 3)).reshape(G.shape[:3])
    mi = np.minimum.reduce([c[i:c.shape[0]-1+i, j:c.shape[1]-1+j, l:c.shape[2]-1+l] for i in (0, 1) for j in (0, 1) for l in (0, 1)]); ma = np.maximum.reduce([c[i:c.shape[0]-1+i, j:c.shape[1]-1+j, l:c.shape[2]-1+l] for i in (0, 1) for j in (0, 1) for l in (0, 1)]); act = (mi < h*k*.9) & (ma > -h*k*.9)
    V = np.repeat(np.repeat(np.repeat(np.where(mi+ma > 0, 1.0, -1.0).astype('f4'), k, 0), k, 1), k, 2); V = np.pad(V, ((0, 1),)*3, 'edge'); M = np.repeat(np.repeat(np.repeat(act, k, 0), k, 1), k, 2); M = np.pad(M, ((0, 1),)*3, 'constant')
    for ax in range(3): sl = [slice(None)]*3; sr = [slice(None)]*3; sl[ax] = slice(1, None); sr[ax] = slice(None, -1); T = M.copy(); T[tuple(sl)] |= M[tuple(sr)]; M = T
    I = np.argwhere(M); val = np.empty(len(I), 'f4')
    for q in range(0, len(I), 400000): val[q:q+400000] = f(a+h*I[q:q+400000].astype(float))
    V[M] = val; P, F, _, _ = marching_cubes(V, 0.0); P = a+h*P.astype(float); F = F[:, ::-1].astype(np.int64)
    if bavard: print('  maille', V.shape, len(I), 'points,', len(F), 'triangles')
    bord = np.abs(P[:, 0]) < 1e-6 if moitie else np.zeros(len(P), bool)
    def pose(P, it):
        for _ in range(it): g = gradient(f, P); g[bord, 0] = 0; v = f(P); P = P-(v/np.maximum((g*g).sum(1), .05))[:, None]*g; P[bord, 0] = 0
        return P
    P = pose(P, 2); w = soude(P, 1e-5); _, pr, inv = np.unique(w, return_index=True, return_inverse=True); P = P[pr]; bord = bord[pr]; F = inv.reshape(-1)[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
    E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); E = np.concatenate([E, E[:, ::-1]]); A = coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(P), len(P))).tocsr(); A.data[:] = 1; dg = np.asarray(A.sum(1)).ravel()
    for _ in range(detend): N = gradient(f, P); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; d = (A @ P)/dg[:, None]-P; d -= (d*N).sum(1)[:, None]*N; P = P+.6*d; P[bord, 0] = 0; P = pose(P, 1)
    P = pose(P, 1); N = gradient(f, P); N[bord, 0] = 0; N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
    fn = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]); ar = np.linalg.norm(fn, axis=1); F = F[ar > 1e-11]; fn = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]])
    if (fn*N[F[:, 0]]).sum() < 0: F = F[:, ::-1]
    return P, N, F
# ---------- peau : un maillage partagé en zones que l'on découpe
class Peau:
    def __init__(s, P, N, F): s.P, s.N, s.Z = P, N, {'peau': F}
    def coupe(s, nom, f, dedans, dehors=None):
        """Sépare la zone nom le long de f(P) = 0 ; la partie f < 0 va dans dedans, le reste garde son nom (ou dehors)."""
        for n in ([nom] if isinstance(nom, str) else list(nom)):
            F = s.Z.get(n)
            if F is None or not len(F): continue
            v = f(s.P); si = v[F] < 0
            if not si.any(): continue
            if si.all(): I, O = F, F[:0]
            else: s.P, s.N, I, O = decoupe(s.P, s.N, F, lambda q, v=v: v)
            s.Z[n] = F[:0]; s._met(dehors or n, O); s._met(dedans, I)
        return s
    def _met(s, n, F):
        if len(F): s.Z[n] = np.vstack([s.Z[n], F]) if n in s.Z and len(s.Z[n]) else F
        elif n not in s.Z: s.Z[n] = F
    def zone(s, n): return s.Z.get(n, np.zeros((0, 3), np.int64))
    def joint(s, noms, f, dedans, l=.004):
        """Ligne d'ouverture : retire une bande de largeur l autour de f = 0. Renvoie f pour les tranches."""
        noms = [noms] if isinstance(noms, str) else list(noms)
        for n in noms: s.coupe(n, lambda P: f(P)-l/2, '_b'); s.coupe('_b', lambda P: f(P)+l/2, dedans if isinstance(dedans, str) else dedans[n]); s.Z['_b'] = s.Z['_b'][:0]
        return f
    def bords(s, F, si=None):
        """Arêtes de bord (a, b) orientées comme leur triangle, filtrées par si(P) sur les deux bouts."""
        E = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); w = soude(s.P[np.unique(F)], 2e-5); u = np.unique(F); m = np.full(len(s.P), -1); m[u] = w; W = m[E]; k = np.maximum(W[:, 0], W[:, 1])*(w.max()+1)+np.minimum(W[:, 0], W[:, 1]); _, inv, c = np.unique(k, return_inverse=True, return_counts=True); E = E[(c[inv.reshape(-1)] == 1) & (W[:, 0] != W[:, 1])]
        if si is not None: q = si(s.P); E = E[q[E[:, 0]] & q[E[:, 1]]]
        return E
    def tranche(s, F, si, prof, dir=None):
        """Paroi rentrante le long des bords choisis : P, F (faces tournées vers l'extérieur du morceau). prof : nombre ou fonction des points."""
        E = s.bords(F, si)
        if not len(E): return np.zeros((0, 3)), np.zeros((0, 3), np.int64)
        u, i = np.unique(E, return_inverse=True); i = i.reshape(-1, 2); A = s.P[u]; d = prof(A)[:, None] if callable(prof) else prof; B = A - (s.N[u] if dir is None else np.broadcast_to(dir, A.shape))*d; n = len(u); a, b = i[:, 0], i[:, 1]; return np.vstack([A, B]), np.concatenate([np.stack([a, a+n, b], 1), np.stack([b, a+n, b+n], 1)])
    def boucles(s, F, si=None, mini=6):
        """Bords mis bout à bout : liste de tableaux d'indices (fermés si le premier = le dernier)."""
        E = s.bords(F, si); w = soude(s.P, 2e-5); suiv = {}
        for a, b in E: suiv.setdefault(w[a], []).append((w[b], a, b))
        o = []; dep = set(suiv) - {w[b] for _, b in E}
        while suiv:
            k = next((q for q in dep if q in suiv), None); k = next(iter(suiv)) if k is None else k; L = []; d = k
            while k in suiv:
                l = suiv[k]; q = l.pop()
                if not l: del suiv[k]
                if not L: L.append(q[1])
                L.append(q[2]); k = q[0]
                if k == d: break
            if len(L) >= mini: o.append(np.array(L))
        return o
def redecoupe(L, n=None, pas=None, ferme=None):
    """Ligne (k,3) à points régulièrement espacés."""
    L = np.asarray(L, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; n = n or max(4, int(round(d[-1]/pas))+1); t = np.linspace(0, d[-1], n); return np.stack([np.interp(t, d, L[:, k]) for k in range(L.shape[1])], 1)
def lisse_ligne(L, n=2, ferme=False):
    L = np.asarray(L, float).copy()
    for _ in range(n):
        if ferme: L = (np.roll(L, 1, 0)+2*L+np.roll(L, -1, 0))/4
        else: L[1:-1] = (L[:-2]+2*L[1:-1]+L[2:])/4
    return L
def miroir(P, N, F): return P*[-1, 1, 1], N*[-1, 1, 1], F[:, ::-1]
