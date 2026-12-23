"""Maille le sol : une triangulation contrainte par tuile de 128 m (bords des chaussées, trottoirs, places, murs…), posée sur le relief.
usage : maillage.py [I_J ...]   (secteurs ; tous par défaut) -> public/ville/sol/s_I_J.pk"""
import pickle, sys, time, cv2, os
import numpy as np, numba as nb
import pythoncdt as cdt
from scipy import ndimage as ndi
from shapely.strtree import STRtree
from commun import *
import paquet
MATS = ['asphalte', 'asphalte_use', 'trottoir', 'dalle_granit', 'pave', 'pave_vieux', 'beton', 'gravier', 'gore_rouge', 'herbe', 'terre', 'bois', 'metal', 'bordure', 'quai', 'marbre', 'fonte', 'peinture', 'decalque', 'moellon', 'pierre_doree', 'sable']
IM = {m: i for i, m in enumerate(MATS)}
MOTIF = {'pave', 'dalle_granit', 'bois', 'pave_vieux'}
BORD, EAU_Y = 0.13, -6.0
HX, HZ = X1 - X0 + 1, Z1 - Z0 + 1

class Monde:
    def __init__(s):
        s.D = pickle.load(open(EQ + 'classes.pkl', 'rb')); s.C = pickle.load(open(EQ + 'chaussees.pkl', 'rb'))
        s.R = Relief(); d = np.load(RAW + 'relief_1m.npz'); s.h1 = d['h']; s.p1 = d['p']
        s.K = np.load(EQ + 'trottoir_1m.npz')['K']
        s.cl = [('mur', 'quai', s.D['murs'])] + list(s.D['classes'])
        s.bati = s.D['B']; s.sect = {}
        P, A = [], []
        for v in s.C['voies']: P.append(v['g'])
        for p, g in s.D['trottoirs']: P.append(g)
        for p, g, c in osm():
            if g.geom_type == 'LineString' and p.get('highway') == 'pedestrian': P.append(g)
        seg = [LineString([a, b]) for g in P for a, b in zip(g.coords[:-1], g.coords[1:]) if a != b]
        s.axes = STRtree(seg); s.dir = np.array([np.arctan2(q.coords[1][1] - q.coords[0][1], q.coords[1][0] - q.coords[0][0]) for q in seg])
    def secteur(s, I, J):
        b = box(X0 + I * 512, Z0 + J * 512, X0 + I * 512 + 512, Z0 + J * 512 + 512).buffer(8, join_style=2)
        L = [(c, m, g.intersection(b)) for c, m, g in s.cl]; murs = L[0][2]; out = [L[0]]
        for c, m, g in L[1:]:
            if not g.is_empty: g = g.difference(murs)
            if not g.is_empty: out.append((c, m, MultiPolygon(polys(g))))
        return out

@nb.njit(cache=True)
def bil(t, u, v):
    o = np.empty(len(u))
    nz, nx = t.shape
    for k in range(len(u)):
        a = min(max(u[k], 0.), nx - 1.001); b = min(max(v[k], 0.), nz - 1.001); i = int(a); j = int(b); a -= i; b -= j
        o[k] = (t[j, i] * (1 - a) + t[j, i + 1] * a) * (1 - b) + (t[j + 1, i] * (1 - a) + t[j + 1, i + 1] * a) * b
    return o

def reseau_lignes(cl, T, simpl):
    big = T.buffer(2, join_style=2); L = []
    for c, m, g in cl:
        q = shapely.clip_by_rect(g.boundary, *big.bounds)
        if not q.is_empty: L.append(q)
    u = shapely.union_all(L, grid_size=.01) if L else LineString()
    if simpl and not u.is_empty: u = shapely.union_all([q for q in shapely.simplify(shapely.get_parts(shapely.line_merge(u)), simpl) if q.length > simpl * 2], grid_size=.01)
    bord = shapely.segmentize(LineString(T.exterior.coords), 4.0 if not simpl else 16.0)
    u = shapely.union_all([shapely.clip_by_rect(u, *T.bounds), bord], grid_size=.01)
    return shapely.segmentize(u, 5.0 if not simpl else 24.0)

def points_aretes(u):
    P, E, n = [], [], 0
    for q in lignes(u):
        c = np.array(q.coords)[:, :2]; k = len(c); P.append(c); E.append(np.stack([np.arange(n, n + k - 1), np.arange(n + 1, n + k)], 1)); n += k
    P = np.round(np.concatenate(P), 3); E = np.concatenate(E); U_, inv = np.unique(P, axis=0, return_inverse=True); E = inv.reshape(-1)[E]
    E = np.unique(np.sort(E[E[:, 0] != E[:, 1]], 1), axis=0); return U_, E

def tuile(M, cl, i, j, niv, pont=False):
    x0, z0 = X0 + i * 128, Z0 + j * 128; T = box(x0, z0, x0 + 128, z0 + 128)
    cl = [(c, m, shapely.clip_by_rect(g, x0 - 3, z0 - 3, x0 + 131, z0 + 131)) for c, m, g in cl]; cl = [q for q in cl if not q[2].is_empty]
    if not cl: return None
    simpl = [0, .35][niv]; u = reseau_lignes(cl, T, simpl); P, E = points_aretes(u)
    # images de travail à 0,25 m : distance aux lignes et aux murs
    pas = .25; n = 560; ox, oz = x0 - 6, z0 - 6
    li = np.ones((n, n), np.uint8); q = np.round((P - [ox, oz]) / pas * 16).astype(np.int32)
    for a, b in E: cv2.line(li, tuple(map(int, q[a])), tuple(map(int, q[b])), 0, 1, shift=4)
    dl = cv2.distanceTransform(li, cv2.DIST_L2, 5) * pas
    mur = next((g for c, m, g in cl if c == 'mur'), None)
    mm = masque(mur, pas, ox, oz, n, n) if mur is not None else np.zeros((n, n), np.uint8)
    aM = mm.any()
    if aM: dm, idx = ndi.distance_transform_edt(1 - mm, return_indices=True); dm *= pas
    def zsol(x, z):
        if pont: return bil(M.pp, x - X0, z - Z0)
        """relief publié (2 m) ; près d'un mur, valeur prise à 2,2 m du mur, du même côté, dans le relief à 1 m"""
        y = bil(M.H2, (x - X0) / 2, (z - Z0) / 2)
        if aM:
            a = np.clip(((x - ox) / pas).round().astype(int), 0, n - 1); b = np.clip(((z - oz) / pas).round().astype(int), 0, n - 1); d = dm[b, a]
            k = d < 3.4
            if k.any():
                mx = ox + idx[1][b[k], a[k]] * pas; mz = oz + idx[0][b[k], a[k]] * pas; vx, vz = x[k] - mx, z[k] - mz; l = np.hypot(vx, vz)
                # au contact : direction donnée par le gradient de la distance
                g = l < .45
                if g.any():
                    aa, bb = np.clip(a[k][g], 3, n - 4), np.clip(b[k][g], 3, n - 4)
                    sx = sum(dm[bb + e, aa + 3] - dm[bb + e, aa - 3] for e in (-2, 0, 2)); sz = sum(dm[bb + 3, aa + e] - dm[bb - 3, aa + e] for e in (-2, 0, 2)); vx[g], vz[g] = sx, sz; l[g] = np.hypot(sx, sz)
                l[l < 1e-6] = 1; r = np.maximum(1.6, d[k])
                w = np.clip((3.4 - d[k]) / 1.2, 0, 1)
                y[k] = y[k] * (1 - w) + w * bil(M.h1, mx + vx / l * r - X0, mz + vz / l * r - Z0)
        return y
    # points intérieurs : plus serrés là où le relief se plie
    pub = [g for c, m, g in cl if c in ('chaussee', 'cyclable', 'pieton', 'place', 'trottoir', 'allee', 'marches')]
    mp = masque(shapely.union_all([g for g in map(lambda q: MultiPolygon(polys(q)), pub) if not g.is_empty]) if pub else Polygon(), pas, ox, oz, n, n)
    g2 = np.arange(2, 128, 2.0); gx, gz = [a.ravel() for a in np.meshgrid(x0 + g2, z0 + g2)]
    a = ((gx - ox) / pas).astype(int); b = ((gz - oz) / pas).astype(int); y = zsol(gx, gz).reshape(63, 63)
    L = np.abs(cv2.Laplacian(y.astype(np.float32), cv2.CV_32F)).ravel(); ip = mp[b, a] > 0; dd = dl[b, a]
    I_, J_ = np.meshgrid(np.arange(63), np.arange(63)); I_ = I_.ravel() + 1; J_ = J_.ravel() + 1
    r4 = (I_ % 2 == 0) & (J_ % 2 == 0); r8 = (I_ % 4 == 0) & (J_ % 4 == 0); r16 = (I_ % 8 == 0) & (J_ % 8 == 0)
    if niv == 0: gd = (ip & r4 & (dd > 1.1)) | (ip & (L > .05) & (dd > .8)) | (~ip & r8 & (dd > 1.5)) | (~ip & (L > .12) & r4 & (dd > 1.2)) | (~ip & (L > .3) & (dd > .8))
    else: gd = (r16 & (dd > 3)) | (r8 & (L > .12) & (dd > 2)) | (r4 & (L > .35) & (dd > 1.5))
    P = np.unique(np.round(np.concatenate([P, np.stack([gx, gz], 1)[gd]]), 3), axis=0) if False else np.concatenate([P, np.stack([gx, gz], 1)[gd]])
    t = cdt.Triangulation(cdt.VertexInsertionOrder.AUTO, cdt.IntersectingConstraintEdges.TRY_RESOLVE, 1e-3)
    t.insert_vertices(np.ascontiguousarray(P - [x0, z0])); t.insert_edges(np.ascontiguousarray(E.astype(np.uint32))); t.erase_super_triangle()
    P = t.vertices_array(); P = np.array(P.view(np.float64).reshape(-1, 2)) + [x0, z0]
    ta = t.triangles_array(); tri = np.array(ta['vertices'] if ta.dtype.names else ta.view(np.uint32).reshape(len(ta), -1)[:, :3]).astype(np.int64)
    A2 = (P[tri[:, 1], 0] - P[tri[:, 0], 0]) * (P[tri[:, 2], 1] - P[tri[:, 0], 1]) - (P[tri[:, 2], 0] - P[tri[:, 0], 0]) * (P[tri[:, 1], 1] - P[tri[:, 0], 1])
    tri = tri[np.abs(A2) > 2e-4]; A2 = A2[np.abs(A2) > 2e-4]; tri[A2 > 0] = tri[A2 > 0][:, [0, 2, 1]]            # vers le haut (y) en repère x, z
    c = P[tri].mean(1); cls = np.full(len(tri), -1)
    for k, (cn, m, g) in enumerate(cl):
        shapely.prepare(g); f = cls < 0; w = np.where(f)[0]
        if len(w): cls[w[shapely.contains_xy(g, c[w, 0], c[w, 1])]] = k
    gdr = cls >= 0; tri, cls, c = tri[gdr], cls[gdr], c[gdr]
    noms = [q[0] for q in cl]; cn = np.array([dict(chaussee=0, mur=2, eau=3).get(q, 1) for q in noms] or [1]); kind = cn[cls]
    return dict(P=P, tri=tri, cls=cls, kind=kind, cl=cl, noms=noms, zsol=zsol, dl=dl, x0=x0, z0=z0, bati=None)

def K_(M, x, z): return bil(M.K, x - X0, z - Z0)


class Tampon:
    """accumule des triangles non indexés par matériau : positions, normales, uv en mètres, ombre"""
    def __init__(s): s.d = {}
    def tri(s, mat, p, uv, o=1.0, nrm=None):
        p = np.asarray(p, float).reshape(-1, 3, 3); uv = np.asarray(uv, float).reshape(-1, 3, 2)
        if not len(p): return
        if nrm is None: nrm = np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]); nrm /= np.maximum(np.linalg.norm(nrm, axis=1), 1e-9)[:, None]; nrm = np.repeat(nrm[:, None], 3, 1)
        s.d.setdefault(mat, []).append((p, uv, nrm, np.broadcast_to(np.asarray(o, float).reshape(-1, 1) if np.ndim(o) else o, (len(p), 3)).copy() if np.ndim(o) < 2 else np.asarray(o, float)))
    def quad(s, mat, a, b, c, d, ua, ub, uc, ud, o=1.0):
        """quadrilatères a b c d (n, 3) dans le sens direct vus de face"""
        a, b, c, d = [np.asarray(q, float).reshape(-1, 3) for q in (a, b, c, d)]; ua, ub, uc, ud = [np.asarray(q, float).reshape(-1, 2) for q in (ua, ub, uc, ud)]
        s.tri(mat, np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]), np.concatenate([np.stack([ua, ub, uc], 1), np.stack([ua, uc, ud], 1)]), o)
    def boite(s, mat, p0, p1, l, y0, y1, o=1.0, bouts=True):
        """murets : boîte de largeur l le long de p0-p1 (2D), bas y0 et haut y1 donnés aux deux bouts"""
        p0, p1 = np.asarray(p0, float), np.asarray(p1, float); t = p1 - p0; L = np.hypot(*t)
        if L < 1e-3: return
        t /= L; n = np.array([-t[1], t[0]]) * l / 2; q = lambda p, y: [p[0], y, p[1]]
        a0, a1, b0, b1 = p0 - n, p1 - n, p0 + n, p1 + n; u0 = float(p0 @ t); u1 = u0 + L
        s.quad(mat, q(a0, y0[0]), q(a1, y0[1]), q(a1, y1[1]), q(a0, y1[0]), [u0, y0[0]], [u1, y0[1]], [u1, y1[1]], [u0, y1[0]], o)
        s.quad(mat, q(b1, y0[1]), q(b0, y0[0]), q(b0, y1[0]), q(b1, y1[1]), [u1, y0[1]], [u0, y0[0]], [u0, y1[0]], [u1, y1[1]], o)
        s.quad(mat, q(a0, y1[0]), q(a1, y1[1]), q(b1, y1[1]), q(b0, y1[0]), [u0, 0], [u1, 0], [u1, l], [u0, l], o)
        if bouts:
            s.quad(mat, q(b0, y0[0]), q(a0, y0[0]), q(a0, y1[0]), q(b0, y1[0]), [0, y0[0]], [l, y0[0]], [l, y1[0]], [0, y1[0]], o); s.quad(mat, q(a1, y0[1]), q(b1, y0[1]), q(b1, y1[1]), q(a1, y1[1]), [0, y0[1]], [l, y0[1]], [l, y1[1]], [0, y1[1]], o)

def chaines(E):
    """arêtes orientées -> suites de sommets"""
    suiv = {}; 
    for k, (a, b) in enumerate(E): suiv.setdefault(a, []).append(b)
    deb = set(suiv) - {b for _, b in E}; out = []
    for tour in (sorted(deb), sorted(suiv)):
        for a in tour:
            while suiv.get(a):
                c = [a]
                while suiv.get(c[-1]): c.append(suiv[c[-1]].pop())
                out.append(c)
    return out

def normales2(P, c):
    """décalage unitaire vers la gauche du sens de marche (x, z), avec onglet"""
    p = P[c]; t = np.diff(p, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]; f = c[0] == c[-1]
    a = np.concatenate([t[-1:] if f else t[:1], t]); b = np.concatenate([t, t[:1] if f else t[-1:]]); m = a + b; l = np.hypot(*m.T); m = np.where(l[:, None] > .3, m / np.maximum(l, 1e-9)[:, None], b)
    n = np.stack([m[:, 1], -m[:, 0]], 1); k = 1 / np.maximum((n * np.stack([b[:, 1], -b[:, 0]], 1)).sum(1), .5); return n * k[:, None]

def assemble(M, t, niv, V):
    """hauteurs, sommets dédoublés entre chaussée et trottoir, bordures, murs, parapets"""
    P, tri, kind, cls, cl = t['P'], t['tri'], t['kind'], t['cls'], t['cl']; n = len(P); base = t['zsol'](P[:, 0], P[:, 1]); K = K_(M, P[:, 0], P[:, 1])
    def a(k): m = np.zeros(n, bool); m[tri[kind == k]] = True; return m
    ch, ht, mu, ea = a(0), a(1), a(2), a(3)
    zr = base - np.where(ch & ht, .03 if niv == 0 else 0, 0); zh = base + K
    if niv: m = (zr + zh) / 2; zr = np.where(ch & ht, m, zr); zh = np.where(ch & ht, m, zh)
    zm = np.where(ht, zh, np.where(ch, zr, base)); zm = np.where(ea & ~ht & ~ch, EAU_Y - 1, zm)
    Z = np.stack([zr, zh, zm, np.full(n, EAU_Y)], 1)
    # arêtes -> triangles voisins
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); q = np.tile(np.arange(len(tri)), 3); s = np.sort(e, 1); cle = s[:, 0] * n + s[:, 1]; o = np.argsort(cle, kind='stable'); m = np.where(cle[o][1:] == cle[o][:-1])[0]
    e1, e2 = o[m], o[m + 1]; k1, k2 = kind[q[e1]], kind[q[e2]]
    # bordures : arête orientée comme dans le triangle côté trottoir
    def aretes(ka, kb): return np.concatenate([np.c_[e[e1[(k1 == ka) & (k2 == kb)]], q[e1[(k1 == ka) & (k2 == kb)]], q[e2[(k1 == ka) & (k2 == kb)]]], np.c_[e[e2[(k2 == ka) & (k1 == kb)]], q[e2[(k2 == ka) & (k1 == kb)]], q[e1[(k2 == ka) & (k1 == kb)]]]])
    if niv == 0:
        B = aretes(1, 0)
        for c in chaines(B[:, :2].tolist()):
            c = np.array(c); p = P[c]; nn = normales2(P, c); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))] + (p[0, 0] * 7.3 % 1)
            g = np.mean([np.sign(np.dot(nn[k], (P[tri[f]].mean(0) - p[k]))) for k, f in [(0, B[(B[:, 0] == c[0]) & (B[:, 1] == c[1])][0, 2])]]); nn = nn * (g or 1)
            r, h = zr[c], zh[c]; i2 = p + nn * .24; hi = t['zsol'](i2[:, 0], i2[:, 1]) + K_(M, i2[:, 0], i2[:, 1]); i1 = p + nn * .02
            X = lambda q_, y: np.stack([q_[:, 0], y, q_[:, 1]], 1); uv = lambda v: np.stack([L, np.full(len(L), v)], 1)
            # sens : la face est vue depuis la chaussée
            prof = [(X(p, r - .03), uv(0)), (X(p, h - .018), uv(.13)), (X(i1, h + .004), uv(.155)), (X(i2, hi + .003), uv(.375))]
            for (A, ua), (C, uc), sh in zip(prof[:-1], prof[1:], (.86, 1, 1)):
                f = (A[:-1], A[1:], C[1:], C[:-1], ua[:-1], ua[1:], uc[1:], uc[:-1])
                nv = np.cross(f[1] - f[0], f[2] - f[0]).sum(0); ref = np.array([-nn[0, 0], .8, -nn[0, 1]])
                if nv @ ref < 0: f = (A[1:], A[:-1], C[:-1], C[1:], ua[1:], ua[:-1], uc[:-1], uc[1:])
                V.quad('bordure', *f, sh)
    # murs
    w = np.where(kind == 2)[0]
    if len(w):
        p3 = np.stack([P[tri[w], 0], Z[tri[w], 2], P[tri[w], 1]], 2); nr = np.cross(p3[:, 1] - p3[:, 0], p3[:, 2] - p3[:, 0]); l = np.linalg.norm(nr, axis=1); nr /= np.maximum(l, 1e-9)[:, None]
        g = np.hypot(nr[:, 0], nr[:, 2]); an = np.arctan2(nr[:, 0], -nr[:, 2]); an = np.round(an / (np.pi / 18)) * (np.pi / 18); tx = np.stack([-np.cos(an), -np.sin(an)], 1) if False else np.stack([np.cos(an), np.sin(an)], 1)
        u = p3[:, :, 0] * tx[:, None, 0] + p3[:, :, 2] * tx[:, None, 1]; uv = np.where((g > .3)[:, None, None], np.stack([u, p3[:, :, 1]], 2), p3[:, :, [0, 2]])
        pres = np.array([M.eauT.query(Point(*P[tri[k]].mean(0)), 'dwithin', 45).size > 0 for k in w]) if len(w) < 4000 else np.zeros(len(w), bool)
        rai = g > .3
        for mat, m_ in (('quai', pres), ('moellon', ~pres)): V.tri(mat, p3[m_], uv[m_], .92)
        # parapets sur les arêtes hautes
        minv = np.full(n, 99.); 
        for k in range(3): np.minimum.at(minv, tri[w, k], Z[tri[w], 2].min(1))
        for k in range(3): np.minimum.at(minv, tri[w, k], minv[tri[w]].min(1))
        ar = np.concatenate([aretes(1, 2), aretes(0, 2)])
        if len(ar):
            top = Z[ar[:, 0], 2]; tob = Z[ar[:, 1], 2]; ok = (top - minv[ar[:, 0]] > 1.0) & (tob - minv[ar[:, 1]] > 1.0)
            pubk = np.array([c in ('chaussee', 'cyclable', 'pieton', 'place', 'trottoir', 'allee', 'libre') for c in t['noms']]); ok &= pubk[cls[ar[:, 2]]]
            ar = ar[ok]
            marche = [g for c, m, g in cl if c == 'marches']; mz = shapely.union_all([MultiPolygon(polys(g)) for g in marche]).buffer(1.2) if marche else None
            for c in chaines(ar[:, :2].tolist()):
                c = np.array(c); p = P[c]
                if np.hypot(*np.diff(p, axis=0).T).sum() < 4: continue
                if M.nus.contains(Point(*p[len(p) // 2])): continue
                nn = normales2(P, c); f = ar[(ar[:, 0] == c[0]) & (ar[:, 1] == c[1])][0, 2]; nn *= -(np.sign(np.dot(nn[0], P[tri[f]].mean(0) - p[0])) or 1)       # vers le vide
                ax = p + nn * .12; y = Z[c, 2]; pr = M.eauT.query(Point(*p[len(p) // 2]), 'dwithin', 60).size > 0
                for k in range(len(c) - 1):
                    if mz is not None and mz.intersects(LineString([p[k], p[k + 1]])): continue
                    if abs(y[k + 1] - y[k]) > .3 * np.hypot(*(p[k + 1] - p[k])) + .04: continue           # bout de rampe, retour de mur : pas de garde-corps de travers
                    if pr:
                        V.boite('quai', ax[k], ax[k + 1], .34, (y[k] - .5, y[k + 1] - .5), (y[k] + .82, y[k + 1] + .82), .95, False); V.boite('dalle_granit', ax[k], ax[k + 1], .44, (y[k] + .82, y[k + 1] + .82), (y[k] + .95, y[k + 1] + .95), 1, False)
                    else:
                        V.boite('quai', ax[k], ax[k + 1], .3, (y[k] - .4, y[k + 1] - .4), (y[k] + .12, y[k + 1] + .12), .95, False); grille(V, ax[k], ax[k + 1], y[k] + .12, y[k + 1] + .12, .95, niv)
    return Z, ch, ht

def grille(V, a, b, ya, yb, h, niv, mat='grille'):
    """garde-corps : panneau à barreaux (texture découpée) et main courante"""
    L = float(np.hypot(*(np.asarray(b) - a))); q = lambda p, y: [p[0], y, p[1]]; u0 = float(np.dot(a, (np.asarray(b) - a) / max(L, 1e-6)))
    V.quad(mat, q(a, ya), q(b, yb), q(b, yb + h), q(a, ya + h), [u0, 0], [u0 + L, 0], [u0 + L, 1], [u0, 1])
    if niv == 0: V.boite('fonte', a, b, .05, (ya + h - .02, yb + h - .02), (ya + h + .03, yb + h + .03), 1, False)

def escaliers(M, i, j, niv, V):
    x0, z0 = X0 + i * 128, Z0 + j * 128
    for e in M.D['escaliers']:
        P, w, p = e['P'], e['w'], e['p']; s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; mil = np.array([np.interp(s[-1] / 2, s, P[:, 0]), np.interp(s[-1] / 2, s, P[:, 1])])
        if not (x0 <= mil[0] < x0 + 128 and z0 <= mil[1] < z0 + 128): continue
        L = s[-1]; st = np.linspace(0, L, max(3, int(L / .25) + 1)); X = np.interp(st, s, P[:, 0]); Zz = np.interp(st, s, P[:, 1]); h = bil(M.h1, X - X0, Zz - Z0) + K_(M, X, Zz)
        if h[-1] < h[0]: X, Zz, h = X[::-1], Zz[::-1], h[::-1]
        if len(h) > 12: h = np.convolve(np.pad(h, 3, mode='edge'), np.ones(7) / 7, 'valid')
        dh = h[-1] - h[0]
        if dh < .2: continue
        h = np.clip((np.maximum.accumulate(h) + np.minimum.accumulate(h[::-1])[::-1]) / 2, h[0], h[-1]); nb_ = max(1, int(round(dh / .165))); pas = dh / nb_
        niveaux = h[0] + pas * (np.arange(nb_) + .5); sk = np.interp(niveaux, h + np.arange(len(h)) * 1e-7, st); sk = np.maximum.accumulate(sk)
        for k in range(1, nb_):
            if sk[k] < sk[k - 1] + .27: sk[k] = sk[k - 1] + .27
        if sk[-1] > L - .05: sk = sk * (L - .05) / sk[-1]
        f = lambda q: np.stack([np.interp(q, st, X), np.interp(q, st, Zz)], 1); d = lambda q: (lambda v: v / np.maximum(np.hypot(*v.T), 1e-9)[:, None])(f(np.minimum(q + .3, L)) - f(np.maximum(q - .3, 0)))
        sb = np.r_[0, sk]; se = np.r_[sk, L]; y = h[0] + pas * np.arange(nb_ + 1); surf_ = (p.get('surface') or '').split(';')[0]
        mat = {'sett': 'pave', 'unhewn_cobblestone': 'pave_vieux', 'cobblestone': 'pave_vieux', 'concrete': 'beton', 'asphalt': 'beton', 'wood': 'bois', 'metal': 'metal', 'paving_stones': 'dalle_granit'}.get(surf_, 'dalle_granit')
        A, Bb, na, nb2 = f(sb), f(se), d(sb), d(se); na, nb2 = np.stack([-na[:, 1], na[:, 0]], 1) * w / 2, np.stack([-nb2[:, 1], nb2[:, 0]], 1) * w / 2
        q = lambda p_, y_: np.stack([p_[:, 0], np.broadcast_to(y_, len(p_)), p_[:, 1]], 1); n1 = nb_ + 1; uu = lambda a, b: np.stack([np.full(n1, a) if np.ndim(a) == 0 else a, np.full(n1, b) if np.ndim(b) == 0 else b], 1)
        V.quad(mat, q(A - na, y), q(A + na, y), q(Bb + nb2, y), q(Bb - nb2, y), uu(0., sb), uu(w, sb), uu(w, se), uu(0., se), 1)
        c = slice(1, None); V.quad('bordure', q(A - na, y)[c][:, :] - [0, pas, 0], q(A + na, y)[c] - [0, pas, 0], q(A + na, y)[c], q(A - na, y)[c], uu(0., 0.)[c], uu(w, 0.)[c], uu(w, pas)[c], uu(0., pas)[c], .82)
        # nez de marche clair
        if niv == 0 and nb_ < 400:
            v = d(sb) * .06; V.quad('bordure', q(A - na, y + .004)[c], q(A + na, y + .004)[c], q(A + na + v, y + .004)[c], q(A - na + v, y + .004)[c], uu(0., 0.)[c], uu(w, 0.)[c], uu(w, .06)[c], uu(0., .06)[c], 1.12)
        # limons
        sl = np.linspace(0, L, max(2, int(L / 1.5) + 1)); C = f(sl); n_ = d(sl); n_ = np.stack([-n_[:, 1], n_[:, 0]], 1); yl = np.interp(sl, st, h) + .16
        for g in (-1, 1):
            for k in range(len(sl) - 1): V.boite('beton' if mat == 'beton' else 'quai', C[k] + n_[k] * g * (w / 2 + .1), C[k + 1] + n_[k + 1] * g * (w / 2 + .1), .26, (yl[k] - 1.0, yl[k + 1] - 1.0), (yl[k], yl[k + 1]), .95, k in (0, len(sl) - 2))
        if niv == 0 and p.get('handrail') not in (None, 'no') or p.get('handrail:center') == 'yes' or p.get('handrail:both') == 'yes':
            for g in ((0,) if w > 4 or p.get('handrail:center') == 'yes' else (-1, 1)):
                for k in range(len(sl) - 1):
                    a, b = C[k] + n_[k] * g * (w / 2 - .12), C[k + 1] + n_[k + 1] * g * (w / 2 - .12); V.boite('fonte', a, b, .045, (yl[k] + .72, yl[k + 1] + .72), (yl[k] + .765, yl[k + 1] + .765), 1, False)
                    V.boite('fonte', a - [.02, 0], a + [.02, 0], .04, (yl[k] - .15, yl[k] - .15), (yl[k] + .73, yl[k] + .73), 1, False)

def barrieres(M, i, j, niv, V):
    """murets, clôtures et haies relevés dans OpenStreetMap"""
    x0, z0 = X0 + i * 128, Z0 + j * 128
    for g, k, h in M.barT.geometries[[]] if False else [M.bar[q] for q in M.barT.query(box(x0, z0, x0 + 128, z0 + 128), 'intersects')]:
        c = np.array(shapely.segmentize(g, 4.0).coords)[:, :2]; mi = (c[:-1] + c[1:]) / 2; de = (mi[:, 0] >= x0) & (mi[:, 0] < x0 + 128) & (mi[:, 1] >= z0) & (mi[:, 1] < z0 + 128)
        if not de.any(): continue
        y = M.surface(c[:, 0], c[:, 1])
        for q in np.where(de)[0]:
            a, b = c[q], c[q + 1]
            if k == 'mur':
                V.boite('moellon' if h > 1.3 else 'quai', a, b, .3, (y[q] - .5, y[q + 1] - .5), (y[q] + h, y[q + 1] + h), .95, True)
                if niv == 0: V.boite('dalle_granit' if h <= 1.3 else 'tuile_plate' if False else 'dalle_granit', a, b, .4, (y[q] + h, y[q + 1] + h), (y[q] + h + .08, y[q + 1] + h + .08), 1, True)
            elif k == 'grille': grille(V, a, b, y[q], y[q + 1], h, niv)

@nb.njit(cache=True)
def drape(px, pz, pn, pu, pv, T2, TY, cell, nc, tete, suite, tris, x0, z0):
    """découpe des polygones convexes par les triangles du sol : le résultat épouse exactement le maillage"""
    out = []; ox = np.empty(32); oz = np.empty(32); nx_ = np.empty(32); nz_ = np.empty(32)
    vu = np.full(len(T2), -1)
    for k in range(len(pn)):
        n = pn[k]; mnx = px[k, :n].min(); mxx = px[k, :n].max(); mnz = pz[k, :n].min(); mxz = pz[k, :n].max()
        # repère affine u, v à partir des 3 premiers points
        ax, az = px[k, 0], pz[k, 0]; bx, bz = px[k, 1] - ax, pz[k, 1] - az; cx, cz = px[k, 2] - ax, pz[k, 2] - az; d = bx * cz - cx * bz
        if abs(d) < 1e-9: continue
        for cj in range(max(0, int((mnz - z0) / cell)), min(nc - 1, int((mxz - z0) / cell)) + 1):
            for ci in range(max(0, int((mnx - x0) / cell)), min(nc - 1, int((mxx - x0) / cell)) + 1):
                q = tete[cj * nc + ci]
                while q >= 0:
                    f = tris[q]; q = suite[q]
                    if vu[f] == k: continue
                    vu[f] = k; t = T2[f]
                    if max(t[0, 0], t[1, 0], t[2, 0]) < mnx or min(t[0, 0], t[1, 0], t[2, 0]) > mxx or max(t[0, 1], t[1, 1], t[2, 1]) < mnz or min(t[0, 1], t[1, 1], t[2, 1]) > mxz: continue
                    m = n
                    for a in range(n): ox[a] = px[k, a]; oz[a] = pz[k, a]
                    s = 1.0 if (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1]) > 0 else -1.0
                    for e in range(3):
                        x1, z1 = t[e]; x2, z2 = t[(e + 1) % 3]; r = 0
                        for a in range(m):
                            b = (a + 1) % m
                            da = s * ((x2 - x1) * (oz[a] - z1) - (z2 - z1) * (ox[a] - x1)); db = s * ((x2 - x1) * (oz[b] - z1) - (z2 - z1) * (ox[b] - x1))
                            if da >= 0: nx_[r] = ox[a]; nz_[r] = oz[a]; r += 1
                            if (da >= 0) != (db >= 0): w = da / (da - db); nx_[r] = ox[a] + (ox[b] - ox[a]) * w; nz_[r] = oz[a] + (oz[b] - oz[a]) * w; r += 1
                        m = r
                        for a in range(m): ox[a] = nx_[a]; oz[a] = nz_[a]
                        if m < 3: break
                    if m < 3: continue
                    D = (t[1, 1] - t[2, 1]) * (t[0, 0] - t[2, 0]) + (t[2, 0] - t[1, 0]) * (t[0, 1] - t[2, 1])
                    for a in range(1, m - 1):
                        for b in (0, a, a + 1):
                            x, z = ox[b], oz[b]; u = ((t[1, 1] - t[2, 1]) * (x - t[2, 0]) + (t[2, 0] - t[1, 0]) * (z - t[2, 1])) / D; v = ((t[2, 1] - t[0, 1]) * (x - t[2, 0]) + (t[0, 0] - t[2, 0]) * (z - t[2, 1])) / D
                            y = u * TY[f, 0] + v * TY[f, 1] + (1 - u - v) * TY[f, 2]; l1 = ((x - ax) * cz - cx * (z - az)) / d; l2 = (bx * (z - az) - (x - ax) * bz) / d
                            out.append((x, y, z, pu[k, 0] + l1 * (pu[k, 1] - pu[k, 0]) + l2 * (pu[k, 2] - pu[k, 0]), pv[k, 0] + l1 * (pv[k, 1] - pv[k, 0]) + l2 * (pv[k, 2] - pv[k, 0]), float(k)))
    return out

def pose(T2, TY, L, x0, z0):
    """L : liste de (points (n,2), uv (n,2)) ; renvoie un tableau (m, 6) x y z u v rang"""
    if not L or not len(T2): return np.zeros((0, 6))
    n = max(len(p) for p, u in L); px = np.zeros((len(L), n)); pz = px.copy(); pu = px.copy(); pv = px.copy(); pn = np.array([len(p) for p, u in L])
    for k, (p, u) in enumerate(L): px[k, :len(p)] = p[:, 0]; pz[k, :len(p)] = p[:, 1]; pu[k, :len(p)] = u[:, 0]; pv[k, :len(p)] = u[:, 1]
    cell, nc = 2.0, 72; ox, oz = x0 - 8, z0 - 8; tete = np.full(nc * nc, -1); suite, tris = [], []
    a = np.clip(((T2.min(1) - [ox, oz]) / cell).astype(int), 0, nc - 1); b = np.clip(((T2.max(1) - [ox, oz]) / cell).astype(int), 0, nc - 1)
    for f in range(len(T2)):
        for cj in range(a[f, 1], b[f, 1] + 1):
            for ci in range(a[f, 0], b[f, 0] + 1): suite.append(tete[cj * nc + ci]); tris.append(f); tete[cj * nc + ci] = len(tris) - 1
    r = drape(px, pz, pn, pu, pv, T2, TY, cell, nc, tete, np.array(suite), np.array(tris), ox, oz); return np.array(r).reshape(-1, 6)

# ---------- écriture ----------
def quant(p, x0, z0, y0, ys):
    q = np.empty((len(p), 3), np.uint16); q[:, 0] = np.clip(np.round((p[:, 0] - x0 + 4) / 136 * 65535), 0, 65535); q[:, 1] = np.clip(np.round((p[:, 1] - y0) / ys), 0, 65535); q[:, 2] = np.clip(np.round((p[:, 2] - z0 + 4) / 136 * 65535), 0, 65535); return q
def cale(b): return b + b'\0' * (-len(b) % 4)
def ordre(idx, n):
    """renumérote les sommets dans l'ordre d'apparition : (nouvel indice, anciens sommets dans l'ordre)"""
    u, pr = np.unique(idx, return_index=True); o = u[np.argsort(pr)]; r = np.empty(n, np.int64); r[o] = np.arange(len(o)); return r[idx], o
def plans(a):
    """différences successives par colonne, octets bas puis octets hauts : se compresse bien"""
    q = np.diff(a.astype(np.int32), axis=0, prepend=0).astype(np.int16); q = ((q << 1) ^ (q >> 15)).astype(np.uint16); return cale(np.concatenate([(q & 255).astype(np.uint8).T.ravel(), (q >> 8).astype(np.uint8).T.ravel()]).tobytes())
def plansi(i):
    """indices : écart au plus grand déjà vu"""
    i = i.astype(np.int64); m = np.maximum.accumulate(np.r_[-1, i])[:-1] + 1; q = (m - i).astype(np.uint32); return cale(np.concatenate([(q & 255).astype(np.uint8), (q >> 8 & 255).astype(np.uint8), (q >> 16).astype(np.uint8)]).tobytes())
def morton(c, x0, z0):
    a = np.clip((c - [x0, z0]) / 128 * 255, 0, 255).astype(np.uint32); f = lambda v: (lambda w: (w | w << 1) & 0x5555)((lambda w: (w | w << 2) & 0x3333)((v | v << 4) & 0x0F0F)); return f(a[:, 0]) | f(a[:, 1]) << 1

def nappe(M, t, Z, ch, ht, niv):
    P, tri, kind, cls = t['P'], t['tri'], t['kind'], t['cls']; x0, z0 = t['x0'], t['z0']; g = (kind < 2); T_, k_, c_ = tri[g], kind[g], cls[g]
    mats = np.array([IM.get(m, 0) for c, m, q in t['cl']])[c_]; noms = np.array(t['noms'])[c_]
    b = noms == 'marches'; bb = b | (noms == 'bassin')
    if b.any(): mats[b] = IM['quai' if niv == 0 else 'beton']
    an = np.zeros(len(T_), int); mo = np.isin(mats, [IM[m] for m in MOTIF]) & (niv == 0)
    if mo.any():
        cen = P[T_[mo]].mean(1); q = M.axes.nearest(shapely.points(cen)); an[mo] = np.round((M.dir[q] % np.pi) / np.pi * 60).astype(int) % 60 * 4
    dy = np.where(bb, 30 if niv == 0 else 0, 0)                             # sous les escaliers et les bassins : sol abaissé
    cle = T_ * 1 + len(P) * (k_[:, None] + 2 * (an[:, None] + 256 * (dy[:, None] > 0) + 512 * mats[:, None].astype(np.int64))); u, inv = np.unique(cle, return_inverse=True); inv = inv.reshape(-1, 3)
    iv = u % len(P); r = u // len(P); kv = r % 2; av = (r // 2) % 256; dv = (r // 512) % 2 > 0
    pos = np.stack([P[iv, 0], Z[iv, kv] - dv * .35, P[iv, 1]], 1); nr = np.cross(pos[inv[:, 1]] - pos[inv[:, 0]], pos[inv[:, 2]] - pos[inv[:, 0]])
    N2 = np.zeros((len(P) * 2, 3))
    for k in range(3): np.add.at(N2, T_[:, k] + len(P) * k_, nr)
    N = N2[iv + len(P) * kv]; N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; N[N[:, 1] < .2] = [0, 1, 0]
    li = shapely.clip_by_rect(M.batiS, x0 - 3, z0 - 3, x0 + 131, z0 + 131); db = shapely.distance(shapely.points(P[iv]), li) if not li.is_empty else np.full(len(iv), 9.)
    om = np.where(db < .3, .74, 1.0); om = np.where((kv == 0) & ch[iv] & ht[iv], .84, om)       # pied des façades, caniveau
    hz = np.stack([Z[T_[:, k], k_] for k in range(3)], 1)
    return pos, N, om, av, inv, mats, (P[T_], hz, k_ == 0, ~bb)

def fabrique(M, cl, clp, i, j, niv):
    t = tuile(M, cl, i, j, niv); V = Tampon()
    if t is None or not len(t['tri']): return None
    x0, z0 = t['x0'], t['z0']; Z, ch, ht = assemble(M, t, niv, V); NA = [nappe(M, t, Z, ch, ht, niv)]; escaliers(M, i, j, niv, V); barrieres(M, i, j, niv, V)
    tp = tuile(M, clp, i, j, niv, True)
    if tp is not None and len(tp['tri']): Zp, cp, hp = assemble(M, tp, niv, V); NA.append(nappe(M, tp, Zp, cp, hp, niv))
    dec = np.cumsum([0] + [len(q[0]) for q in NA]); pos, N, om, av = [np.concatenate([q[k] for q in NA]) for k in range(4)]; inv = np.concatenate([q[4] + d for q, d in zip(NA, dec)]); mats = np.concatenate([q[5] for q in NA])
    o = np.lexsort((morton(pos[inv][:, :, [0, 2]].mean(1), x0, z0), mats)); inv = inv[o]; mats = mats[o]; gs = [[int(m), int(np.searchsorted(mats, m) * 3), int((mats == m).sum() * 3)] for m in np.unique(mats)]
    if not len(mats): return None
    # tampon vertical, soudé
    vp, vu, vn, vo, gv = [], [], [], [], []; nn = 0
    for m, L in V.d.items():
        a = [np.concatenate([q[k].reshape(-1, q[k].shape[-1]) if k < 3 else q[k].reshape(-1) for q in L]) for k in range(4)]; ok = np.repeat(np.linalg.norm(np.cross(a[0][1::3] - a[0][::3], a[0][2::3] - a[0][::3]), axis=1) > 1e-6, 3); a = [q[ok] for q in a]
        if not len(a[0]): continue
        vp.append(a[0]); vu.append(a[1]); vn.append(a[2]); vo.append(a[3]); gv.append([m, nn, len(a[0])]); nn += len(a[0])
    if nn:
        vp, vu, vn, vo = map(np.concatenate, (vp, vu, vn, vo)); vu[:, 0] = np.concatenate([(lambda c: c - np.floor(c.min(1, keepdims=True) / 32) * 32)(vu[:, 0].reshape(-1, 3)).reshape(-1)]); vu[:, 1] = (lambda c: c - np.floor(c.min(1, keepdims=True) / 32) * 32)(vu[:, 1].reshape(-1, 3)).reshape(-1)
    y0 = min(pos[:, 1].min(), vp[:, 1].min() if nn else 1e9) - .5; y1 = max(pos[:, 1].max(), vp[:, 1].max() if nn else -1e9) + .5; ys = max((y1 - y0) / 65535, [.003, .01][niv])
    d = dict(y0=round(float(y0), 4), ys=float(ys), nv=len(pos), ni=inv.size, g=gs); I_, or_ = ordre(inv.reshape(-1), len(pos)); d['nv'] = len(or_); pas_ = [2, 6][niv]; Q_ = lambda p_: np.round(quant(p_, x0, z0, y0, ys) / [pas_, 1, pas_]).astype(np.uint16); d['p'] = pas_; blob = plans(Q_(pos[or_]))
    aux = np.stack([np.round(N[:, 0] * 127).astype(np.int8).view(np.uint8), np.round(N[:, 2] * 127).astype(np.int8).view(np.uint8), np.round(om * 200).astype(np.uint8), av.astype(np.uint8)], 1); blob += cale((aux[or_] & np.array([252, 252, 252, 255], np.uint8)).T.tobytes()); blob += plansi(I_)
    if nn:
        r = np.concatenate([Q_(vp), np.round(np.clip(vu, 0, 63.9) * [256, 64][niv]).astype(np.uint16)], 1); a = np.concatenate([(np.round(vn * 31).astype(np.int8) * 4).view(np.uint8), (np.round(vo * 50).clip(0, 63) * 4).astype(np.uint8)[:, None]], 1); d['u'] = [256, 64][niv]
        full = np.concatenate([r.view(np.uint8).reshape(nn, -1), a], 1); u, ix = [], []; bas = 0; gv2 = []; ni = 0
        for m, s_, c in gv:
            uu, iv2 = np.unique(full[s_:s_ + c].copy().view(np.dtype((np.void, full.shape[1]))).ravel(), return_inverse=True); iv2, oo = ordre(iv2.reshape(-1), len(uu)); u.append(uu.view(np.uint8).reshape(-1, full.shape[1])[oo]); ix.append(iv2 + bas); bas += len(uu); gv2.append([m, ni, c]); ni += c
        u = np.concatenate(u); ix = np.concatenate(ix); d.update(vv=len(u), vi=len(ix), vg=gv2); blob += plans(u[:, :10].copy().view(np.uint16).reshape(-1, 5)) + cale(u[:, 10:14].T.tobytes()) + plansi(ix)
    tot, dm = [], []                                                         # marquages et décalques, posés sur les triangles
    for nom in ('peinture', 'decalque') if niv == 0 else ('peinture',):
        rs = []; L_ = [M.marq[nom][q] for q in M.marqT[nom].get((i, j), [])]
        for sp, q in enumerate(NA):
            T2, hz, f0, f1 = q[6]; l = [m for m in L_ if m[3] == bool(sp)]; f = f0 if nom == 'peinture' else f1
            if not l: continue
            r = pose(T2[f], hz[f], [(m[0], m[1]) for m in l], x0, z0)
            if not len(r): continue
            r[:, 5] = np.array([m[2] for m in l])[r[:, 5].astype(int)]
            r = r.reshape(-1, 3, 6); r = r[np.isfinite(r).all((1, 2))]; ab, ac = r[:, 1] - r[:, 0], r[:, 2] - r[:, 0]; ny = ab[:, 2] * ac[:, 0] - ab[:, 0] * ac[:, 2]; r = r[np.abs(ny) > 1e-5]; ny = ny[np.abs(ny) > 1e-5]; r[ny < 0] = r[ny < 0][:, [0, 2, 1]]; rs.append(r.reshape(-1, 6))
        if not rs: continue
        r = np.concatenate(rs); q = np.empty((len(r), 6), np.uint16); q[:, :3] = Q_(r[:, :3]); uv = r[:, 3:5]; q[:, 3:5] = 0 if nom == 'peinture' else np.round(np.clip(uv, 0, 1) * 4096); q[:, 5] = r[:, 5]
        uu, iv2 = np.unique(q.copy().view(np.dtype((np.void, 12))).ravel(), return_inverse=True); iv2, oo = ordre(iv2.reshape(-1), len(uu)); uu = uu.view(np.uint16).reshape(-1, 6)[oo]; dm.append([nom, len(uu), len(iv2)]); tot.append(plans(uu) + plansi(iv2))
    if dm: d['m'] = dm; blob += b''.join(tot)
    return d, blob

def prepare():
    M = Monde(); M.H2 = M.R.h.astype(np.float64) * .01; M.h1 = M.h1.astype(np.float64); M.K = M.K.astype(np.float64)
    ix = ndi.distance_transform_edt(np.isnan(M.p1), return_distances=False, return_indices=True); M.pp = np.where(np.isnan(M.p1), M.p1[tuple(ix)], M.p1).astype(np.float64); e = next(g for c, m, g in M.cl if c == 'eau'); M.eauT = STRtree(polys(shapely.segmentize(e, 50))); M.batiS = M.bati.boundary
    M.surface = lambda x, z: bil(M.H2, (np.asarray(x, float) - X0) / 2, (np.asarray(z, float) - Z0) / 2) + K_(M, np.asarray(x, float), np.asarray(z, float))
    f = EQ + 'marques.pkl'; M.marq = pickle.load(open(f, 'rb')) if os.path.exists(f) else {'peinture': [], 'decalque': []}; M.marqT = {}
    for n, L in M.marq.items():
        d = M.marqT[n] = {}
        for k, l in enumerate(L): c = l[0].mean(0); d.setdefault((int((c[0] - X0) // 128), int((c[1] - Z0) // 128)), []).append(k)
    M.nus = Polygon(); bar = []
    obst = polys(M.D['murs'].buffer(1.0)) + polys(M.bati) + polys(M.C['chaussee']); obT = STRtree(obst)
    for p, g, c in osm():
        if g.geom_type != 'LineString' or not g.intersects(ZONE) or p.get('tunnel') not in (None, 'no') or (nombre(p.get('layer'), 0) or 0) < 0: continue
        b = p.get('barrier'); h = nombre(p.get('height'))
        if b in ('wall', 'city_wall'): k, h = 'mur', h or (3 if b == 'city_wall' else 1.9)
        elif b in ('fence', 'guard_rail', 'railing', 'handrail'): k, h = 'grille', h or (1.5 if b == 'fence' else 1.0)
        else: continue
        ou = obT.query(g, 'intersects')
        for q in lignes(g if len(ou) == 0 else g.difference(shapely.union_all([shapely.clip_by_rect(obst[u], *g.buffer(2).bounds) for u in ou]))): 
            if q.length > .8: bar.append((q, k, min(h, 4)))
    M.bar = bar; M.barT = STRtree([q[0] for q in bar]); print('barrières', len(bar)); return M

PREP = EQ + 'prepa/'
def prepa():
    """découpe tout le nécessaire par secteur : chaque secteur se maille ensuite seul, en quelques secondes"""
    M = prepare(); os.makedirs(PREP, exist_ok=True)
    for n in ('H2', 'h1', 'K', 'pp'): np.save(PREP + n + '.npy', getattr(M, n).astype(np.float32))
    seg = np.array([[*q.coords[0], *q.coords[1]] for q in M.axes.geometries]); mi = (seg[:, :2] + seg[:, 2:]) / 2; ep = M.eauT.geometries
    for J in range(6):
        for I in range(5):
            x0, z0 = X0 + I * 512, Z0 + J * 512; b = box(x0, z0, x0 + 512, z0 + 512); g8 = b.buffer(8, join_style=2); k = (np.abs(mi[:, 0] - x0 - 256) < 330) & (np.abs(mi[:, 1] - z0 - 256) < 330)
            d = dict(cl=M.secteur(I, J), clp=[q for q in ((c, m, g.intersection(g8)) for c, m, g in M.D['ponts']) if not q[2].is_empty], bati=shapely.clip_by_rect(M.batiS, *b.buffer(60).bounds), seg=seg[k], dir=M.dir[k], eau=[q for q in ep if q.intersects(b.buffer(80))], bar=[M.bar[q] for q in M.barT.query(b, 'intersects')])
            d['esc'] = [e for e in M.D['escaliers'] if g8.intersects(e['g'])]
            d['marq'] = {n: [M.marq[n][q] for i in range(I * 4, I * 4 + 4) for j in range(J * 4, J * 4 + 4) for q in M.marqT[n].get((i, j), [])] for n in M.marq}
            pickle.dump(d, open(PREP + f'{I}_{J}.pkl', 'wb'), protocol=4)
class Leger:
    """même visage que Monde, pour un seul secteur"""
    def __init__(s, I, J):
        for n in ('H2', 'h1', 'K', 'pp'): setattr(s, n, np.load(PREP + n + '.npy').astype(np.float64))
        d = pickle.load(open(PREP + f'{I}_{J}.pkl', 'rb')); s.cl_, s.clp = d['cl'], d['clp']; s.batiS = d['bati']; s.axes = STRtree([LineString(q.reshape(2, 2)) for q in d['seg']]); s.dir = d['dir']; s.eauT = STRtree(d['eau']); s.bar = d['bar']; s.barT = STRtree([q[0] for q in d['bar']]); s.D = {'escaliers': d['esc']}; s.nus = Polygon(); s.marq = d['marq']; s.marqT = {}
        for n, L in s.marq.items():
            t = s.marqT[n] = {}
            for k, l in enumerate(L): c = l[0].mean(0); t.setdefault((int((c[0] - X0) // 128), int((c[1] - Z0) // 128)), []).append(k)
    def surface(s, x, z): return bil(s.H2, (np.asarray(x, float) - X0) / 2, (np.asarray(z, float) - Z0) / 2) + K_(s, np.asarray(x, float), np.asarray(z, float))

if __name__ == '__main__':
    if sys.argv[1:] == ['prepa']: prepa(); sys.exit()
    T = sys.argv[1:] or [f'{I}_{J}' for J in range(6) for I in range(5)]; tot = np.zeros(2)
    for s in T:
        I, J = map(int, s.split('_')); t0 = time.time(); M = Leger(I, J); it = {}; meta = {}
        for i in range(I * 4, min(NTX, I * 4 + 4)):
            for j in range(J * 4, min(NTZ, J * 4 + 4)):
                for niv in (0, 1):
                    if niv == 0 and not box(X0 + i * 128, Z0 + j * 128, X0 + i * 128 + 128, Z0 + j * 128 + 128).intersects(JEU.buffer(45)): meta.setdefault(f'{i}_{j}', [None, None]); continue
                    r = fabrique(M, M.cl_, M.clp, i, j, niv)
                    if r: meta.setdefault(f'{i}_{j}', [None, None])[niv] = r[0]; it[f'{i}_{j}_{niv}'] = (r[1], 'bin.gz'); tot[niv] += (r[0]['ni'] + r[0].get('vi', 0) + sum(q[2] for q in r[0].get('m', []))) / 3
        it = {'meta': (meta, 'json.gz'), **it}; f = RAC + f'/public/ville/sol/s_{I}_{J}.pk'; paquet.ecrit(f + '.tmp', it); os.replace(f + '.tmp', f); print(s, round(time.time() - t0), 's', os.path.getsize(f) // 1024, 'Ko', tot.round(), flush=True)
