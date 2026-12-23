"""Outils de maillage en numpy : soudure, lissage par triangles courbes (PN), tubes, révolutions, transformations, occlusion."""
import numpy as np

def soude(P, tol=1e-4):
    """Numéro de sommet soudé (même position à tol près)."""
    k = np.round(P / tol).astype(np.int64); _, inv = np.unique(k, axis=0, return_inverse=True); return inv.reshape(-1)

def normales(P, F, lisse=None, angle=40, poids='aire'):
    """Normales par sommet. lisse=None : normales lissées sur les sommets soudés, coupées au-delà de l'angle. Renvoie (P, N, F, src) avec sommets dédoublés."""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; fn = np.cross(b - a, c - a); ar = np.linalg.norm(fn, axis=1); u = fn / np.maximum(ar, 1e-14)[:, None]
    w = soude(P)[F]; co = np.cos(np.radians(angle)); m = len(F)
    # angle au coin comme poids
    def ang(p, q, r): x = q - p; y = r - p; x /= np.maximum(np.linalg.norm(x, axis=1), 1e-12)[:, None]; y /= np.maximum(np.linalg.norm(y, axis=1), 1e-12)[:, None]; return np.arccos(np.clip((x * y).sum(1), -1, 1))
    an = np.stack([ang(a, b, c), ang(b, c, a), ang(c, a, b)], 1) * ar[:, None]
    coin_v = w.reshape(-1); coin_f = np.repeat(np.arange(m), 3); ordre = np.argsort(coin_v, kind='stable'); cv = coin_v[ordre]; deb = np.flatnonzero(np.r_[True, cv[1:] != cv[:-1]]); fin = np.r_[deb[1:], len(cv)]
    N = np.zeros((m * 3, 3)); poi = an.reshape(-1)
    _norm(ordre, deb, fin, coin_f, u, poi, co, N)
    N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
    # regroupe les coins identiques
    cle = np.concatenate([F.reshape(-1)[:, None], np.round(N * 500).astype(np.int64)], 1); _, prem, inv = np.unique(cle, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1)
    src = F.reshape(-1)[prem]; return P[src], N[prem], inv.reshape(-1, 3), src
import numba as nb
@nb.njit(cache=True)
def _norm(ordre, deb, fin, cf, u, poi, co, N):
    for g in range(len(deb)):
        for i in range(deb[g], fin[g]):
            ci = ordre[i]; fi = cf[ci]
            for k in range(deb[g], fin[g]):
                ck = ordre[k]; fk = cf[ck]
                if u[fi, 0]*u[fk, 0]+u[fi, 1]*u[fk, 1]+u[fi, 2]*u[fk, 2] >= co: N[ci] += u[fk] * poi[ck]

def pn(P, N, F, n=2, UV=None, attr=None):
    """Triangles courbes PN sans fissure : n divisions par arête. Conserve les sommets d'origine, arrondit les silhouettes. Renvoie P, N, F, UV, attr."""
    w = soude(P); T = F; p = [P[T[:, i]] for i in range(3)]; nn = [N[T[:, i]] for i in range(3)]; W = w[T]; m = len(T)
    proj = lambda a, b, na: (2*a + b - ((b - a) * na).sum(1)[:, None] * na) / 3
    # points de contrôle d'arête, moyennés entre faces voisines (arêtes vives comprises)
    cles, vals = [], []
    for i in range(3):
        j = (i+1) % 3
        for a, b in ((i, j), (j, i)): cles.append(np.stack([W[:, a], W[:, b]], 1)); vals.append(proj(p[a], p[b], nn[a]))
    K = np.concatenate(cles); V = np.concatenate(vals); _, inv = np.unique(K, axis=0, return_inverse=True); inv = inv.reshape(-1); cnt = np.bincount(inv); M = np.stack([np.bincount(inv, V[:, k]) / cnt for k in range(3)], 1)[inv]
    E = [M[i*m:(i+1)*m] for i in range(6)]  # b210(0->1), b120(1->0), b021(1->2), b012(2->1), b102(2->0), b201(0->2)
    ee = sum(E) / 6; vv = (p[0]+p[1]+p[2]) / 3; b111 = ee + (ee - vv) / 2
    base = []; idx = {}
    for i in range(n+1):
        for j in range(n+1-i): idx[(i, j)] = len(base); base.append((1-(i+j)/n, i/n, j/n))
    tri = []
    for i in range(n):
        for j in range(n-i):
            tri.append((idx[(i, j)], idx[(i+1, j)], idx[(i, j+1)]))
            if i+j < n-1: tri.append((idx[(i+1, j)], idx[(i+1, j+1)], idx[(i, j+1)]))
    q = len(base); OP = np.zeros((m, q, 3)); ON = np.zeros((m, q, 3)); OU = None if UV is None else np.zeros((m, q, UV.shape[1])); OA = None if attr is None else np.zeros((m, q, attr.shape[1]))
    for k, (a, b, c) in enumerate(base):
        OP[:, k] = p[0]*a**3 + p[1]*b**3 + p[2]*c**3 + 3*(E[0]*a*a*b + E[1]*a*b*b + E[2]*b*b*c + E[3]*b*c*c + E[4]*c*c*a + E[5]*c*a*a) + 6*b111*a*b*c
        ON[:, k] = nn[0]*a + nn[1]*b + nn[2]*c
        if OU is not None: OU[:, k] = UV[T[:, 0]]*a + UV[T[:, 1]]*b + UV[T[:, 2]]*c
        if OA is not None: OA[:, k] = attr[T[:, 0]]*a + attr[T[:, 1]]*b + attr[T[:, 2]]*c
    FF = (np.arange(m)[:, None, None]*q + np.array(tri)[None]).reshape(-1, 3); OP = OP.reshape(-1, 3); ON = ON.reshape(-1, 3); ON /= np.maximum(np.linalg.norm(ON, axis=1), 1e-9)[:, None]
    # fusion des doublons
    col = [np.round(OP*1e5).astype(np.int64), np.round(ON*200).astype(np.int64)]
    if OU is not None: OU = OU.reshape(-1, OU.shape[2]); col.append(np.round(OU*4096).astype(np.int64))
    if OA is not None: OA = OA.reshape(-1, OA.shape[2]); col.append(np.round(OA*255).astype(np.int64))
    _, pr, inv = np.unique(np.concatenate(col, 1), axis=0, return_index=True, return_inverse=True); FF = inv.reshape(-1)[FF]
    ok = (FF[:, 0] != FF[:, 1]) & (FF[:, 1] != FF[:, 2]) & (FF[:, 0] != FF[:, 2])
    return OP[pr], ON[pr], FF[ok], None if OU is None else OU[pr], None if OA is None else OA[pr]

# ---------- formes ----------
def revolution(prof, n=48, ferme=True, a0=0.0, a1=2*np.pi):
    """Profil [(x, r)…] tourné autour de l'axe x (axe d'une roue), parcouru vers les x croissants sur la surface extérieure. Renvoie P, F."""
    pr = np.array(prof, float); k = len(pr); A = a0 + (a1-a0)*np.arange(n + (0 if ferme else 1))/n; m = len(A)
    P = np.stack([np.repeat(pr[None, :, 0], m, 0), pr[None, :, 1]*np.cos(A)[:, None], pr[None, :, 1]*np.sin(A)[:, None]], 2).reshape(-1, 3); F = []
    for i in range(n):
        j = (i+1) % m
        for q in range(k-1): a, b, c, d = i*k+q, i*k+q+1, j*k+q+1, j*k+q; F += [(a, c, b), (a, d, c)]
    F = np.array(F); ar = np.linalg.norm(np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]), axis=1); return P, F[ar > 1e-12]
def loft(S, bouts=True):
    """Relie des sections fermées S (k, n, 3) ; ferme les bouts."""
    S = np.array(S, float); k, n = S.shape[:2]; P = S.reshape(-1, 3); F = []
    for i in range(k-1):
        for q in range(n): r = (q+1) % n; a, b, c, d = i*n+q, i*n+r, (i+1)*n+r, (i+1)*n+q; F += [(a, b, c), (a, c, d)]
    if bouts:
        for i, s in ((0, -1), (k-1, 1)):
            c = len(P); P = np.vstack([P, S[i].mean(0)])
            for q in range(n): r = (q+1) % n; F.append((c, i*n+q, i*n+r) if s > 0 else (c, i*n+r, i*n+q))
    return P, np.array(F)
def section_ronde(w, h, r, n=4):
    """Rectangle arrondi centré (2D), sens direct."""
    r = min(r, w/2*0.999, h/2*0.999); o = []
    for cx, cy, a in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for k in range(n+1): t = np.radians(a + 90*k/n); o.append((cx + r*np.cos(t), cy + r*np.sin(t)))
    return np.array(o)
def boite(cx, cy, cz, sx, sy, sz, r=0.02, n=3, div=1):
    """Boîte aux arêtes arrondies (rayon r). div : subdivisions des faces planes (pour la déformer ensuite)."""
    r = min(r, sx/2*0.99, sy/2*0.99, sz/2*0.99); hx, hy, hz = sx/2-r, sy/2-r, sz/2-r
    def axe(h): a = np.linspace(-h, h, div+1); t = np.linspace(-90, 0, n+1)[:-1]; return a
    # grille sphérique cubique : chaque face du cube est une grille (div + 2n) dont les bords suivent l'arrondi
    P, F = [], []
    def ligne(h):
        t = np.linspace(-45, 45, 2*n+1) if n else np.array([0.]); b = np.tan(np.radians(t))[:n]; return [(-h, v) for v in b] + [(u, 0.0) for u in np.linspace(-h, h, div+1)] + [(h, -v) for v in b[::-1]]
    H = (hx, hy, hz)
    for ax in range(3):
        for s in (1, -1):
            u, v = (ax+1) % 3, (ax+2) % 3; Lu, Lv = ligne(H[u]), ligne(H[v]); o = len(P)
            for (a, da) in Lu:
                for (b, db) in Lv:
                    d = np.zeros(3); d[ax] = s; d[u] = da; d[v] = db; d /= np.linalg.norm(d); p = np.zeros(3); p[ax] = s*H[ax]; p[u] = a; p[v] = b; P.append(p + d*r)
            nu, nv = len(Lu), len(Lv)
            for i in range(nu-1):
                for j in range(nv-1):
                    a, b, c, d_ = o+i*nv+j, o+(i+1)*nv+j, o+(i+1)*nv+j+1, o+i*nv+j+1; F += [(a, b, c), (a, c, d_)] if s > 0 else [(a, c, b), (a, d_, c)]
    P = np.array(P) + np.array([cx, cy, cz]); F = np.array(F); ar = np.linalg.norm(np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]), axis=1); return P, F[ar > 1e-12]
def tube(pts, r, n=8, ferme=False):
    """Tube le long d'une ligne (k,3), rayon constant ou par point."""
    p = np.array(pts, float); r = np.broadcast_to(np.array(r, float), (len(p),)); g = np.r_[True, np.linalg.norm(np.diff(p, axis=0), axis=1) > 1e-7]; p, r = (p[g], r[g]) if g.sum() > 1 else (p[:1]+np.array([[0, 0, 0], [0, 1e-4, 0]]), r[:1].repeat(2)); k = len(p); t = np.gradient(p, axis=0) if not ferme else np.roll(p, -1, 0) - np.roll(p, 1, 0); t /= np.linalg.norm(t, axis=1)[:, None]
    u = np.cross(t[0], [0, 1, 0]); u = u if np.linalg.norm(u) > 1e-3 else np.cross(t[0], [1, 0, 0]); u /= np.linalg.norm(u); S = []
    for i in range(k):
        u = u - t[i]*(u @ t[i]); u /= np.linalg.norm(u); v = np.cross(t[i], u); a = 2*np.pi*np.arange(n)/n; S.append(p[i] + r[i]*(np.cos(a)[:, None]*u + np.sin(a)[:, None]*v))
    if ferme: S.append(S[0]); return loft(S, False)
    return loft(S)
def lisse_courbe(pts, n=8):
    """Catmull-Rom passant par les points."""
    p = np.array(pts, float); q = np.vstack([2*p[0]-p[1], p, 2*p[-1]-p[-2]]); o = []
    for i in range(1, len(q)-2):
        for t in np.arange(n)/n: o.append(0.5*((2*q[i]) + (q[i+1]-q[i-1])*t + (2*q[i-1]-5*q[i]+4*q[i+1]-q[i+2])*t*t + (3*q[i]-q[i-1]-3*q[i+1]+q[i+2])*t**3))
    o.append(p[-1]); return np.array(o)
def composantes(P, F, tol=1e-4):
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    w = soude(P, tol); E = np.concatenate([w[F[:, [0, 1]]], w[F[:, [1, 2]]]]); n = w.max()+1; k, l = connected_components(coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (n, n)), directed=False); return k, l[w[F[:, 0]]]
def tourne(P, axe, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a); i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axe]; Q = P.copy(); Q[:, i] = P[:, i]*c - P[:, j]*s; Q[:, j] = P[:, i]*s + P[:, j]*c; return Q

# ---------- rayons (embree) ----------
class Rayons:
    def __init__(s, P, F):
        from embreex.rtcore_scene import EmbreeScene; from embreex.mesh_construction import TriangleMesh
        s.sc = EmbreeScene(); s.m = TriangleMesh(s.sc, P[F].astype(np.float32))
    def cache(s, o, d, dmax=1e30):
        dd = np.full(len(o), dmax, np.float32); r = s.sc.run(o.astype(np.float32), d.astype(np.float32), dists=dd, query='INTERSECT'); return r >= 0
    def touche(s, o, d): return s.sc.run(o.astype(np.float32), d.astype(np.float32), query='INTERSECT')
def fibo(n):
    i = np.arange(n) + 0.5; y = 1 - 2*i/n; r = np.sqrt(1-y*y); a = np.pi*(1+5**0.5)*i; return np.stack([r*np.cos(a), y, r*np.sin(a)], 1)
def occlusion(P, N, R, n=40, dmax=1.6, sol=0.45, eps=0.006):
    """Lumière ambiante reçue par sommet (0 à 1), sol compris."""
    D = fibo(n); s = np.zeros(len(P)); pt = np.zeros(len(P))
    for d in D:
        c = N @ d; m = c > 0.02; k = np.flatnonzero(m)
        if not len(k): continue
        o = P[k] + N[k]*eps; h = R.cache(o, np.repeat(d[None], len(k), 0), dmax); v = np.where(h, 0.0, 1.0)
        if d[1] < 0: v *= np.where(P[k, 1]/max(-d[1], 1e-3) < 2.5, sol, 1.0)
        s[k] += c[k]*v; pt[k] += c[k]
    return s/np.maximum(pt, 1e-6)
def visibles(P, F, R, n=60, eps=0.004, haut=-0.35, deux=False):
    """Triangles visibles de l'extérieur (au moins un rayon s'échappe). haut : direction la plus basse regardée."""
    c = P[F].mean(1); fn = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1), 1e-12)[:, None]; v = np.zeros(len(F), bool)
    for d in fibo(n):
        if d[1] < haut: continue
        k = np.flatnonzero(~v & ((np.abs(fn @ d) if deux else fn @ d) > 0.03))
        if len(k): h = R.cache(c[k] + (d*eps if deux else fn[k]*eps), np.repeat(d[None], len(k), 0)); v[k[~h]] = True
    return v

def dilate(P, F, v, fois=2):
    """Étend une sélection de triangles à leurs voisins (évite les trous aux bords des parties visibles)."""
    w = soude(P)[F]; m = w.max()+1
    for _ in range(fois): s = np.zeros(m, bool); s[w[v].ravel()] = True; v = v | s[w].any(1)
    return v

def decoupe(P, N, F, f, eps=1e-6):
    """Coupe un maillage le long de f = 0 (f : fonction des points). Renvoie P, N, dedans (f < 0), dehors : arêtes nettes, normales interpolées."""
    v = f(P); v = np.where(np.abs(v) < eps, eps, v); s = v[F] < 0; k = s.sum(1); D, O = [F[k == 3]], [F[k == 0]]; Ps, Ns, n = [P], [N], len(P)
    for seul, liste1, liste2 in ((True, D, O), (False, O, D)):  # un seul sommet dedans, puis un seul dehors
        m = k == (1 if seul else 2); G = F[m]
        if not len(G): continue
        i = np.argmax(s[m] if seul else ~s[m], 1); r = np.arange(len(G)); a, b, c = G[r, i], G[r, (i+1) % 3], G[r, (i+2) % 3]; tb = (v[a]/(v[a]-v[b]))[:, None]; tc = (v[a]/(v[a]-v[c]))[:, None]
        for t, q in ((tb, b), (tc, c)): x = N[a]*(1-t) + N[q]*t; Ps.append(P[a]*(1-t) + P[q]*t); Ns.append(x/np.maximum(np.linalg.norm(x, axis=1), 1e-9)[:, None])
        e, g = n + r, n + len(G) + r; n += 2*len(G); liste1.append(np.stack([a, e, g], 1)); liste2 += [np.stack([e, b, c], 1), np.stack([e, c, g], 1)]
    return np.vstack(Ps), np.vstack(Ns), np.vstack(D), np.vstack(O)
def arrondi(u, v, u0, u1, v0, v1, r):
    """Distance signée à un rectangle arrondi [u0,u1]×[v0,v1] (négatif dedans)."""
    r = min(r, (u1-u0)/2, (v1-v0)/2); a = np.abs(u-(u0+u1)/2)-(u1-u0)/2+r; b = np.abs(v-(v0+v1)/2)-(v1-v0)/2+r; return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r

def nappes(P, F, tol=1e-4):
    """Groupes de triangles voisins orientés dans le même sens (une arête commune parcourue en sens contraires)."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    w = soude(P, tol)[F].astype(np.int64); n = w.max()+1; m = len(F); a = np.concatenate([w[:, 0], w[:, 1], w[:, 2]]); b = np.concatenate([w[:, 1], w[:, 2], w[:, 0]]); t = np.tile(np.arange(m), 3); k = a*n + b; r = b*n + a; o = np.argsort(k, kind='stable'); ks = k[o]; i = np.searchsorted(ks, r); i[i >= len(ks)] = 0; ok = ks[i] == r; return connected_components(coo_matrix((np.ones(ok.sum()), (t[ok], t[o][i[ok]])), (m, m)), directed=False)
def oriente(d, R, n=48, eps=.003):
    """Retourne les morceaux dont les faces regardent vers l'intérieur (fréquent dans les modèles libres) : on compare ce qui s'échappe devant et derrière."""
    P, F = d['P'], d['F']
    if not len(F): return d
    k, l = nappes(P, F); c = P[F].mean(1); fn = np.cross(P[F[:, 1]]-P[F[:, 0]], P[F[:, 2]]-P[F[:, 0]]); ar = np.linalg.norm(fn, axis=1); fn /= np.maximum(ar, 1e-12)[:, None]; ordre = np.random.RandomState(1).permutation(len(F)); rang = np.empty(len(F), int); o = ordre[np.argsort(l[ordre], kind='stable')]; deb = np.searchsorted(l[o], np.arange(k)); rang[o] = np.arange(len(F)) - deb[l[o]]; e = np.flatnonzero(rang < 160); av = np.zeros(k); de = np.zeros(k)
    for v in fibo(n):
        co = fn[e] @ v; m = np.abs(co) > .05; q = e[m]; h = R.cache(c[q] + v*eps, np.repeat(v[None], len(q), 0)); w = np.abs(co[m])*ar[q]*~h; f = co[m] > 0; np.add.at(av, l[q][f], w[f]); np.add.at(de, l[q][~f], w[~f])
    r = de > av*1.6 + 1e-9; m = r[l]
    if m.any():
        d = dict(d); F = F.copy(); u = np.unique(F[m]); part = np.intersect1d(u, np.unique(F[~m])); n0 = len(P); loc = np.arange(n0)
        if len(part):  # sommets partagés avec une nappe non retournée : on les dédouble
            loc[part] = n0 + np.arange(len(part))
            for q in ('P', 'N', 'T', 'B', 'C', 'U'): d[q] = np.concatenate([d[q], d[q][part]])
        F[m] = loc[F[m]][:, ::-1]; N = d['N'].copy(); N[np.unique(F[m])] *= -1; d['F'], d['N'] = F, N
    return d
