"""Façades planes : regroupe les murs coplanaires d'une Soupe, les redresse, et y creuse ou en fait sortir du relief en gardant la photo."""
import numpy as np, cv2, mapbox_earcut as ec
from shapely.geometry import Polygon, MultiPolygon, Point, box, LineString
from shapely.ops import unary_union
from shapely import prepare, contains_xy
from soupe import *


def polys(g):
    if g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [p for q in getattr(g, 'geoms', []) for p in polys(q)]


class Facade:
    """repère : u (vers la droite quand on regarde le mur), v = hauteur y, w = vers l'extérieur"""
    def __init__(f, s, idx):
        f.idx = idx; p = s.P[idx]
        n = np.average(s.normales()[idx], axis=0, weights=s.aires()[idx]); n[1] = 0; f.n = n / np.linalg.norm(n)
        f.a = np.array([f.n[2], 0, -f.n[0]]); c = p.reshape(-1, 3)
        f.d = np.average(c @ f.n)
        t = c @ f.a; f.u0 = t.min(); f.o = f.a * f.u0 + f.n * f.d
        f.L = t.max() - f.u0; f.y0, f.y1 = c[:, 1].min(), c[:, 1].max()
        f.aire = s.aires()[idx].sum(); f.centre = c.mean(0)
        f.az = np.degrees(np.arctan2(f.n[0], -f.n[2])) % 360          # 0 = face au nord, 90 = face à l'est
        X = np.stack([p @ f.a - f.u0, p[..., 1]], -1); f.X = X
        f.T = s.T[idx]; f.C = s.C[idx][:, 0].mean(0); f.Mt = s.M[idx]
        A = np.concatenate([X, np.ones((len(X), 3, 1))], -1); det = np.abs(np.linalg.det(A))
        ok = det > 1e-6; f.ok = ok
        f.Af = np.zeros((len(X), 3, 2)); f.Af[ok] = np.linalg.solve(A[ok], s.U[idx][ok])   # uv photo = [u v 1] @ Af
        f.tri = [Polygon(x).buffer(0) for x in X]
        f.union = unary_union([t.buffer(.012, join_style=2) for t in f.tri]).buffer(-.012, join_style=2).simplify(.01)
        # régions de même photo (mêmes coefficients) : évite de découper par triangle
        gr = {}
        for i in range(len(X)):
            if not ok[i]: continue
            for k in gr:
                j = gr[k][0]
                if f.T[i] == f.T[j] and np.abs((np.c_[X[i], np.ones(3)] @ f.Af[j]) - (np.c_[X[i], np.ones(3)] @ f.Af[i])).max() < 1.5: gr[k].append(i); break
            else: gr[len(gr)] = [i]
        f.reg = [(unary_union([f.tri[i].buffer(.006, join_style=2) for i in g]), f.T[g[0]], f.Af[g[int(np.argmax([f.tri[i].area for i in g]))]]) for g in gr.values()]
        f.couches = []

    def p3(f, uv, w=0.):
        uv = np.asarray(uv, float); return f.o + uv[..., :1] * f.a + uv[..., 1:2] * np.array([0, 1, 0]) + np.asarray(w)[..., None] * f.n

    def plan(f, P):
        """points 3D (…,3) -> (u, v)"""
        return np.stack([P @ f.a - f.u0, P[..., 1]], -1)

    def repere(f, u):
        """(a, n) au point u ; u peut être un tableau"""
        u = np.asarray(u, float); return np.broadcast_to(f.a, u.shape + (3,)), np.broadcast_to(f.n, u.shape + (3,))

    def chemin(f, a, b, v, w=0.):
        """points 3D d'une horizontale de a à b"""
        return [f.p3([a, v], w), f.p3([b, v], w)]

    def coupe(f, c):
        """ligne brisée (n,2) coupée aux plis de la façade (rien à faire quand elle est plane)"""
        return c

    def quelle(f, x):
        """indice de région photo pour des points (n,2)"""
        r = np.full(len(x), -1)
        for i, (g, _, _) in enumerate(f.reg):
            k = r < 0
            if not k.any(): break
            r[k] = np.where(contains_xy(g, x[k, 0], x[k, 1]), i, -1)
        for j in np.nonzero(r < 0)[0]:
            q = Point(x[j]); r[j] = int(np.argmin([g.distance(q) for g, _, _ in f.reg]))
        return r

    def photo(f, px=.04, marge=0.):
        """image redressée (v vers le bas à partir de y1) + masque"""
        W, H = int(np.ceil(f.L / px)), int(np.ceil((f.y1 - f.y0) / px)); out = np.zeros((H, W, 3), np.uint8); M = np.zeros((H, W), np.uint8)
        for g, t, A in f.reg:
            if t < 0: continue
            # (col,lig) -> (u,v) -> pixel photo
            B = np.array([[px, 0, .5 * px], [0, -px, f.y1 - .5 * px], [0, 0, 1]]); K = (A.T @ B)
            K[:, 2] -= .5
            im = cv2.warpAffine(pixels(t), K.astype(float), (W, H), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
            m = np.zeros((H, W), np.uint8)
            for p in polys(g):
                q = [np.round(np.stack([np.array(r.coords)[:, 0] / px, (f.y1 - np.array(r.coords)[:, 1]) / px], 1) * 16).astype(np.int32) for r in [p.exterior, *p.interiors]]
                cv2.fillPoly(m, q, 255, cv2.LINE_8, 4)
            out[m > 0] = im[m > 0]; M |= m
        return out, M


class FacadeCourbe(Facade):
    """suite de façades planes jointives (abside, tour ronde ou polygonale) déroulée en une seule : même usage qu'une Facade"""
    def __init__(f, F, ferme=False):
        """F : façades rangées de gauche à droite vues de dehors"""
        f.F = F; f.idx = np.concatenate([q.idx for q in F]); L = np.array([q.L for q in F]); f.off = np.r_[0, np.cumsum(L)]; f.L = f.off[-1]; f.u0 = 0.; f.ferme = ferme
        f.y0, f.y1 = min(q.y0 for q in F), max(q.y1 for q in F); f.aire = sum(q.aire for q in F); f.centre = np.average([q.centre for q in F], axis=0, weights=[q.aire for q in F]); f.C = np.mean([q.C for q in F], 0)
        f.O = np.array([q.o for q in F]); f.A_ = np.array([q.a for q in F]); f.N_ = np.array([q.n for q in F]); k = len(F) // 2; f.a, f.n, f.az = F[k].a, F[k].n, F[k].az; f.o = F[0].o
        f.B = np.vstack([f.O, F[-1].o + F[-1].a * F[-1].L])                                    # sommets de la ligne brisée au sol
        for i in range(1, len(F)): f.B[i] = (F[i].o + F[i - 1].o + F[i - 1].a * F[i - 1].L) / 2
        g = np.vstack([f.N_[:1] if not ferme else f.N_[-1:], f.N_]); d = np.vstack([f.N_, f.N_[-1:] if not ferme else f.N_[:1]]); m = g + d; m /= np.linalg.norm(m, axis=1, keepdims=True); f.NB = m / np.maximum((m * d).sum(1, keepdims=True), .5)
        f.X = np.concatenate([q.X + (o, 0) for q, o in zip(F, f.off)]); f.T = np.concatenate([q.T for q in F]); f.Mt = np.concatenate([q.Mt for q in F]); f.ok = np.concatenate([q.ok for q in F]); f.tri = []
        from shapely import affinity
        f.reg = []; U = []
        for q, o in zip(F, f.off):
            for g_, t, A in q.reg:
                A = A.copy(); A[2] = A[2] - o * A[0]; f.reg.append((inter(affinity.translate(g_, o, 0), box(o, -999, o + q.L, 9999)), t, A))
            U.append(affinity.translate(q.union, o, 0).buffer(.012, join_style=2))
        f.union = unary_union(U).buffer(-.012, join_style=2); f.couches = []

    def ou(f, u): return np.clip(np.searchsorted(f.off, u, 'right') - 1, 0, len(f.F) - 1)

    def p3(f, uv, w=0.):
        uv = np.asarray(uv, float); u = uv[..., 0]; i = f.ou(u); t = ((u - f.off[i]) / (f.off[i + 1] - f.off[i]))[..., None]; w = np.broadcast_to(np.asarray(w, float), u.shape)[..., None]
        P = f.B[i] * (1 - t) + f.B[i + 1] * t; N = f.NB[i] * (1 - t) + f.NB[i + 1] * t; P = P + N * w; P[..., 1] = uv[..., 1]; return P

    def plan(f, P):
        Q = P.reshape(-1, 3); b = np.full(len(Q), 1e18); U = np.zeros(len(Q))
        for i in range(len(f.F)):
            d = f.B[i + 1] - f.B[i]; l = np.linalg.norm(d); d = d / l; t = np.clip((Q - f.B[i]) @ d, 0, l); e = Q - f.B[i] - t[:, None] * d; e = np.hypot(e[:, 0], e[:, 2]); k = e < b - 1e-6; b[k] = e[k]; U[k] = f.off[i] + t[k] / l * (f.off[i + 1] - f.off[i])
        return np.stack([U, Q[:, 1]], -1).reshape(P.shape[:-1] + (2,))

    def repere(f, u): i = f.ou(np.asarray(u, float)); return f.A_[i], f.N_[i]

    def chemin(f, a, b, v, w=0.):
        k = f.off[(f.off > a + .02) & (f.off < b - .02)]; return [f.p3([x, v], w) for x in (a, *k, b)]

    def coupe(f, c):
        out = [c[0]]
        for a, b in zip(c[:-1], c[1:]):
            lo, hi = sorted((a[0], b[0])); k = f.off[(f.off > lo + 1e-4) & (f.off < hi - 1e-4)]
            if len(k):
                if a[0] > b[0]: k = k[::-1]
                out += [a + (b - a) * ((x - a[0]) / (b[0] - a[0])) for x in k]
            out.append(b)
        return np.array(out)


def deroule(F, ferme=False, tol=.6):
    """range des façades voisines (bout à bout) de gauche à droite -> FacadeCourbe"""
    F = list(F); fin = lambda q: q.o + q.a * q.L; d2 = lambda a, b: np.hypot(a[0] - b[0], a[2] - b[2])
    deb = [q for q in F if min([d2(fin(r), q.o) for r in F if r is not q] + [9e9]) > tol]; c = [deb[0] if deb else F[0]]; reste = [q for q in F if q is not c[0]]
    while reste:
        q = min(reste, key=lambda r: d2(fin(c[-1]), r.o))
        if d2(fin(c[-1]), q.o) > tol: break
        c.append(q); reste.remove(q)
    return FacadeCourbe(c, ferme or (len(c) > 2 and d2(fin(c[-1]), c[0].o) < tol))


def facades(s, amin=4., tol_ang=4., tol_d=.3, masque=None):
    """regroupe les triangles verticaux coplanaires et jointifs"""
    n = s.normales(); a = s.aires(); k = (np.abs(n[:, 1]) < .06) & (a > 1e-4)
    if masque is not None: k &= masque
    I = np.nonzero(k)[0]
    ang = np.degrees(np.arctan2(n[I, 0], -n[I, 2])); d = (s.centres()[I] * n[I]).sum(1)
    out = []; reste = np.ones(len(I), bool)
    o = np.argsort(-a[I])
    for j in o:
        if not reste[j]: continue
        da = np.abs((ang - ang[j] + 180) % 360 - 180)
        dd = np.abs((s.centres()[I] - s.centres()[I[j]]) @ n[I[j]])
        q = reste & (da < tol_ang) & (dd < tol_d)
        # connexité (boîtes en u,y qui se touchent)
        c = np.nonzero(q)[0]; ax = np.array([n[I[j], 2], 0, -n[I[j], 0]])
        t = s.P[I[c]] @ ax; y = s.P[I[c]][..., 1]; b = np.stack([t.min(1), t.max(1), y.min(1), y.max(1)], 1)
        gr = np.zeros(len(c), bool); gr[c == j] = True
        while True:
            u0, u1, v0, v1 = b[gr, 0], b[gr, 1], b[gr, 2], b[gr, 3]
            t2 = ((b[:, None, 0] < u1 + .05) & (b[:, None, 1] > u0 - .05) & (b[:, None, 2] < v1 + .05) & (b[:, None, 3] > v0 - .05)).any(1)
            if (t2 & ~gr).any(): gr |= t2
            else: break
        reste[c[gr]] = False
        g = I[c[gr]]
        if a[g].sum() >= amin: out.append(g)
    F = [Facade(s, g) for g in out]
    return sorted(F, key=lambda f: -f.aire)


class R:
    """une couche de relief : polygone (repère façade), saillie w, matière, enfants (par-dessus). tex : échantillon qui remplace la photo"""
    def __init__(r, poly, w, enfants=(), mat=None, L=0, cote=.25, A=30., tex=None, img=None, cadre=None, bord=True):
        r.poly, r.w, r.enfants, r.mat, r.L, r.cote, r.A, r.tex, r.img, r.cadre, r.bord = poly, w, list(enfants), mat, L, cote, A, tex, img, cadre, bord  # bord=False : pas de côtés (volet, chambranle mince) ; cadre : rectangle (u0, v0, u1, v1) couvert par img, sinon celui du polygone


def _tri(p):
    R_ = [np.array(r.coords)[:-1] for r in [p.exterior, *p.interiors]]
    V = np.concatenate(R_); i = ec.triangulate_float64(V, np.cumsum([len(r) for r in R_]).astype(np.uint32)).astype(int).reshape(-1, 3)
    a, b = V[i[:, 1]] - V[i[:, 0]], V[i[:, 2]] - V[i[:, 0]]; k = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
    i[k < 0] = i[k < 0][:, ::-1]
    return V[i[np.abs(k) > 1e-7]]


def nappe(f, g, w, mat=None, L=2, A=30.):
    """surface plane de la région g à la profondeur w, avec la photo"""
    out = []
    for q, t, Af in f.reg:
        for p in polys(inter(g, q) if len(f.reg) > 1 else g):
            if p.area < 1e-4: continue
            v = _tri(p)
            if not len(v): continue
            U = np.concatenate([v, np.ones(v.shape[:2] + (1,))], -1) @ Af
            m = np.bincount(f.Mt).argmax() if mat is None else mat
            out.append(Soupe(f.p3(v, np.full(v.shape[:2], w)), U, t, m, L, A, f.C))
    return joint(out)


def jupe(f, anneau, w0, w1, dehors, L=0, cote=.25, mat=None, A=30.):
    """côtés d'une couche le long d'un anneau orienté (intérieur à gauche) ; la photo est prise juste à côté du bord"""
    p = f.coupe(np.array(anneau.coords)); a, b = p[:-1], p[1:]; d = b - a; l = np.linalg.norm(d, axis=1); k = l > 1e-4; a, b, d, l = a[k], b[k], d[k], l[k]
    if not len(a): return Soupe()
    nx = np.stack([d[:, 1], -d[:, 0]], 1) / l[:, None]                   # vers l'extérieur de l'anneau
    mid = (a + b) / 2
    prof = min(abs(w1 - w0), cote)
    s = 1 if dehors else -1                                             # creux : photo prise dehors ; saillie : prise dedans
    r = f.quelle(mid + nx * s * .02)
    P = np.empty((len(a), 4, 3)); U = np.empty((len(a), 4, 2)); T = np.empty(len(a), int)
    P[:, 0] = f.p3(a, np.full(len(a), w0)); P[:, 1] = f.p3(b, np.full(len(a), w0)); P[:, 2] = f.p3(b, np.full(len(a), w1)); P[:, 3] = f.p3(a, np.full(len(a), w1))
    for i in range(len(a)):
        _, t, Af = f.reg[r[i]]; T[i] = t
        e0 = nx[i] * s * .015; e1 = nx[i] * s * (.015 + prof)
        if dehors: x = (a[i] + e1, b[i] + e1, b[i] + e0, a[i] + e0)     # creux : bord extérieur (w0) loin, fond près
        else: x = (a[i] + e1, b[i] + e1, b[i] + e0, a[i] + e0)
        U[i] = np.c_[np.array(x), np.ones(4)] @ Af
    tri = np.array([[0, 1, 2], [0, 2, 3]])
    Q = P[:, tri].reshape(-1, 3, 3); V = U[:, tri].reshape(-1, 3, 2); T = np.repeat(T, 2)
    m = np.bincount(f.Mt).argmax() if mat is None else mat
    if w1 < w0: pass                                                    # creux : faces tournées vers l'intérieur de l'anneau
    s_ = Soupe(Q, V, T, m, L, A, f.C, O=1)
    # orientation : normale attendue = -nx (creux) ou +nx (saillie)
    att = np.repeat(-nx if w1 < w0 else nx, 2, 0); n3 = att[:, :1] * np.repeat(f.repere(mid[:, 0])[0], 2, 0) + att[:, 1:] * np.array([0, 1, 0])
    inv = (s_.normales() * n3).sum(1) < 0
    s_.P[inv] = s_.P[inv][:, ::-1]; s_.U[inv] = s_.U[inv][:, ::-1]
    return s_


def inter(a, b):
    import shapely
    try: return a.intersection(b)
    except Exception: return shapely.intersection(shapely.make_valid(a), shapely.make_valid(b), grid_size=1e-4)
def moins(a, b):
    import shapely
    try: return a.difference(b)
    except Exception: return shapely.difference(shapely.make_valid(a), shapely.make_valid(b), grid_size=1e-4)


def _rec(f, g, w, enfants, mat, L, A, out, tex=None):
    """g = région du parent ; enfants découpés dedans, le dernier l'emporte"""
    pris = None; E = []
    for r in reversed(enfants):
        q = inter(r.poly, g)
        if pris is not None: q = moins(q, pris)
        q = unary_union([p.buffer(0) for p in polys(q) if p.area > 2e-3])
        if q.is_empty: continue
        pris = q if pris is None else unary_union([pris, q]); E.append((r, q))
    fond = g if pris is None else moins(g, pris.buffer(1e-5))
    out.append((fond, w, mat, L, A, tex))
    for r, q in E:
        for p in polys(q):
            from shapely.geometry.polygon import orient
            p = orient(p, 1.)
            for an in [p.exterior, *p.interiors]:
                if abs(r.w - w) > 1e-4 and r.bord: out.append(('jupe', an, w, r.w, r))
        _rec(f, q, r.w, r.enfants, r.mat, r.L, r.A, out, r.tex if r.img is None else ('img', r.img, r.cadre or r.poly.bounds))


def plaque_image(f, q, tex):
    """étire une image entière (fenêtre, vitrine…) sur le rectangle de la baie"""
    _, t, (a, b, c, d) = tex; h, w = pixels(t).shape[:2]
    if len(q): u = f.plan(q.P)[..., 0]; q.U = np.stack([((u - a) / (c - a)).clip(0, 1) * (w - 1) + .5, (1 - ((q.P[..., 1] - b) / (d - b)).clip(0, 1)) * (h - 1) + .5], -1); q.T[:] = t
    return q


def sculpte(f, couches, L=0, mappe=None):
    """-> Soupe du mur avec ses couches"""
    li = []; _rec(f, f.union, 0., couches, None, L, 30., li); S = []
    for x in li:
        if isinstance(x[0], str):
            _, an, w0, w1, r = x
            m = None if r.mat in (None, 'verre', 'bois', 'or') else IDM[r.mat]
            q = jupe(f, an, w0, w1, w1 < w0, r.L, r.cote, m, r.A); S.append(mappe(q, r.tex) if r.tex else q)
        else:
            g, w, mat, L_, A, tex = x; q = nappe(f, g, w, None if mat is None else IDM[mat], L_, A); S.append(plaque_image(f, q, tex) if isinstance(tex, tuple) else mappe(q, tex) if tex and len(q) else q)
    return joint(S)


# --- formes 2D utiles ---
def rect(u0, v0, u1, v1): return box(min(u0, u1), min(v0, v1), max(u0, u1), max(v0, v1))
def arc(u0, v0, u1, vs, n=10, brise=0.):
    """baie en plein cintre (ou brisée) : naissance de l'arc à vs"""
    c = (u0 + u1) / 2; r = (u1 - u0) / 2
    if brise <= 0: p = [(c + r * np.cos(t), vs + r * np.sin(t)) for t in np.linspace(0, np.pi, 2 * n + 1)]
    else:   # deux arcs de rayon R = r(1+brise)
        R_ = r * (1 + brise); xc = u0 + R_; h = np.sqrt(R_ ** 2 - (R_ - r) ** 2); t1 = np.arctan2(h, R_ - r)
        g = [(xc - R_ * np.cos(t), vs + R_ * np.sin(t)) for t in np.linspace(0, t1, n + 1)]; p = [(2 * c - x, y) for x, y in g] + g[-2::-1]
    return Polygon([(u0, v0), (u1, v0)] + p).buffer(0)
def ogive(u0, v0, u1, vs, sommet, n=8):
    r = (u1 - u0) / 2; h = sommet - vs; return arc(u0, v0, u1, vs, n, max(0., (h * h / (r * r) - 1) / 2))
def surbaisse(u0, v0, u1, vs, sommet, n=6):
    c = (u0 + u1) / 2; r = (u1 - u0) / 2; h = sommet - vs; R_ = (r * r + h * h) / (2 * h); t1 = np.arcsin(min(1., r / R_)); return Polygon([(u0, v0), (u1, v0)] + [(c + R_ * np.sin(t), sommet - R_ + R_ * np.cos(t)) for t in np.linspace(t1, -t1, 2 * n + 1)]).buffer(0)
def rond(u, v, r, n=32): return Polygon([(u + r * np.cos(t), v + r * np.sin(t)) for t in np.linspace(0, 2 * np.pi, n, endpoint=False)])
def poly(*p): return Polygon(p).buffer(0)


def sombre(f, zone, seuil=.45, px=.04, amin=.05, simp=.05, ferme=0, ref=None, ouvre=1, bleu=None):
    """contours des parties sombres de la photo dans une zone (vitraux entre les meneaux, vitres) -> liste de polygones"""
    if not hasattr(f, '_ph') or f._px != px: f._ph = f.photo(px); f._px = px
    im, M = f._ph; g = cv2.GaussianBlur(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), (0, 0), 1.0).astype(float)
    m = np.zeros(g.shape, np.uint8)
    for p in polys(zone): cv2.fillPoly(m, [np.round(np.stack([np.array(p.exterior.coords)[:, 0] / px, (f.y1 - np.array(p.exterior.coords)[:, 1]) / px], 1)).astype(np.int32)], 1)
    m = (m > 0) & (M > 0)
    if not m.any(): return []
    r = np.percentile(g[m], 85) if ref is None else ref
    b = ((g < seuil * r) & m).astype(np.uint8)
    if bleu is not None: c = cv2.GaussianBlur(im, (0, 0), 1.0).astype(int); b |= ((c[..., 0] - c[..., 2] > bleu) & (g < .97 * r) & m).astype(np.uint8)
    if ferme: k = int(ferme / px) | 1; b = cv2.morphologyEx(b, cv2.MORPH_CLOSE, np.ones((k, k), np.uint8))
    if ouvre: b = cv2.morphologyEx(b, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    out = []
    c, _ = cv2.findContours(cv2.resize(b, None, fx=2, fy=2, interpolation=cv2.INTER_NEAREST), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    for q in c:
        if len(q) < 6: continue
        q = q[:, 0].astype(float) / 2
        p = Polygon(np.stack([(q[:, 0] + .25) * px, f.y1 - (q[:, 1] + .25) * px], 1)).buffer(0).simplify(simp)
        for t in polys(p.buffer(0)):
            if t.area >= amin: out.append(Polygon(t.exterior))
    return out
