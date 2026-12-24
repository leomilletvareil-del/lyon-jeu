"""Tunnels et trémies où l'on roule et marche : maillage de l'intérieur, tuile par tuile, d'après public/ville/relief/tunnels.json (axes et altitudes de l'équipe LASER).
Appelé par tuiles.py (dressees). Matières : tun_sol, tun_trottoir, tun_mur, tun_voute, tun_lampe (éclairage déjà compris dans la clarté), beton (têtes de tunnel).
tuile.tr : têtes [x, z, dir x, dir z (vers l'intérieur), demi-largeur, sol, hauteur, longueur à percer, pente] ; le moteur y troue le terrain (src/sol/tunnels.js)."""
import json, math, os, functools, collections
import numpy as np, shapely, pythoncdt as cdt
from shapely.geometry import LineString, Polygon, Point, box
from shapely.strtree import STRtree
from scipy.spatial import cKDTree
from plan import U, polys, lignes, seg, X0, Z0, C
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); TR = .65; AV = .7; PAS = 8.      # trottoir de service ; une lampe tous les 8 m
@functools.lru_cache(1)
def tous():
    f = RAC + '/public/ville/relief/tunnels.json'; o = []
    if not os.path.exists(f): return o
    for t in json.load(open(f))['tunnels']:
        a = np.array(t['axe'], float); L = float(np.hypot(*np.diff(a[:, :2], axis=0).T).sum())
        if t['genre'] == 'route' and t['hauteur'] >= 2.5 and L > 12 or t['genre'] == 'doux' and t['hauteur'] >= 2.4 and L > 30 and t['bouts'].count('fond') < 2: o.append(dict(t, a=a, L=L))
    return o
class Groupe:
    """tubes reliés entre eux ou côte à côte, au même niveau"""
    def __init__(s, l, T):
        s.l = l; P, S, H, W = [], [], [], []; F = []; s.tetes = []
        for t in l:
            a = t['a']; d = np.r_[0, np.cumsum(np.hypot(*np.diff(a[:, :2], axis=0).T))]; k = np.r_[True, np.diff(d) > .05]; a, d = a[k], d[k]
            if len(a) < 2: continue
            n = max(2, int(d[-1] / 1.) + 1); u = np.linspace(0, d[-1], n); p = np.stack([np.interp(u, d, a[:, i]) for i in range(3)], 1); w = t['largeur'] / 2 + TR; h = float(t['hauteur']); g = np.gradient(p[:, :2], axis=0); g /= np.maximum(np.hypot(*g.T), 1e-6)[:, None]; m = np.stack([-g[:, 1], g[:, 0]], 1)
            ter = np.min([T.h1(*(p[:, :2] + m * q).T) for q in (-.6 * w, 0, .6 * w)], 0) - p[:, 2]; cou = ter > .8                                   # couvert : le terrain passe au-dessus de la chaussée
            i = 0
            while i < n:                                                    # morceaux réellement sous terre
                if not cou[i]: i += 1; continue
                j = i
                while j + 1 < n and (cou[j + 1] or cou[j + 1:j + 5].any()): j += 1
                doux = t['genre'] == 'doux'                                  # vraiment sous terre ? une traboule, un passage sous un immeuble ou un porche n'est pas un tunnel : le sol y est au niveau de la rue
                if (np.median(ter[i:j + 1]) < .65 * h or ter[i:j + 1].max() < h if doux else ter[i:j + 1].max() < .85 * h) or 'raboule' in t['nom']: i = j + 1; continue
                if u[j] - u[i] > 7:
                    q = p[i:j + 1]; e0, e1 = i > 0 or t['bouts'][0] == 'portail', j < n - 1 or t['bouts'][1] == 'portail'; x = q[:, :2].copy()
                    if not e0 and t['bouts'][0] == 'suite': x = np.r_[[x[0] - g[i] * .6], x]
                    if e0: x = np.r_[[x[0] - g[i] * AV], x]                  # le sol du tunnel déborde un peu sur la rampe : pas de fente au passage
                    if e1: x = np.r_[x, [x[-1] + g[j] * AV]]
                    if not e1 and t['bouts'][1] == 'suite': x = np.r_[x, [x[-1] + g[j] * .6]]
                    F.append(LineString(x).simplify(.03).buffer(w, cap_style=2, join_style=2)); P.append(q); S.append(u[i:j + 1]); H.append(np.full(len(q), h)); W.append(np.full(len(q), w))
                    for ok, c, sg, v in ((e0, i, 1, ter[i:j + 1]), (e1, j, -1, ter[i:j + 1][::-1])):
                        if ok: z = np.where(v > h + .5)[0]; lo = float(min(z[0] if len(z) else len(v), 40)) + 2.; c2 = int(np.clip(c + sg * lo, i, j)); s.tetes.append((*p[c, :2], *(g[c] * sg), w, p[c, 2], h, lo, float((p[c2, 2] - p[c, 2]) / max(abs(u[c2] - u[c]), 1.))))
                i = j + 1
        s.F = None
        if not F: return
        s.F = U(F).buffer(.35, join_style=2).buffer(-.35, join_style=2); s.axes = [LineString(p[:, :2]).simplify(.03) for p in P]; s.s0 = [float(q[0]) for q in S]; s.P, s.S, s.H, s.W = map(np.concatenate, (P, S, H, W)); s.T = cKDTree(s.P[:, :2]); s.bouches = [LineString([(x - dz * w * 1.05 - dx * (AV + .02), z + dx * w * 1.05 - dz * (AV + .02)), (x + dz * w * 1.05 - dx * (AV + .02), z - dx * w * 1.05 - dz * (AV + .02))]) for x, z, dx, dz, w, *_ in s.tetes]
        t = np.gradient(s.P[:, :2], axis=0); s.D = t / np.maximum(np.hypot(*t.T), 1e-6)[:, None]; s.jour = np.array([[x, z] for x, z, *_ in s.tetes]).reshape(-1, 2)
    def lit(s, p):
        """(sol, hauteur sous voûte, abscisse, écart à l'axe) au plus proche des axes"""
        d, i = s.T.query(p); v = p - s.P[i, :2]; e = (v * s.D[i]).sum(1); q = (v[:, 1] * s.D[i, 0] - v[:, 0] * s.D[i, 1]); j = np.clip(i + np.sign(e).astype(int), 0, len(s.P) - 1); l = np.hypot(*(s.P[j, :2] - s.P[i, :2]).T); f = np.where((l > .2) & (l < 2), np.clip(np.abs(e) / np.maximum(l, .2), 0, 1), 0); y = s.P[i, 2] * (1 - f) + s.P[j, 2] * f; return y, s.H[i], s.S[i] + e, q
    def uv(s, T3):
        """repère de chaque triangle le long de l'axe le plus proche de son centre : un seul axe par triangle, les lignes restent droites entre deux tubes côte à côte"""
        k = STRtree(s.axes).nearest(shapely.points(T3.mean(1))); o = np.zeros(T3.shape)
        for j in np.unique(k):
            m = k == j; g = s.axes[j]; p = T3[m].reshape(-1, 2); a = shapely.line_locate_point(g, shapely.points(p)); xy = lambda d: shapely.get_coordinates(shapely.line_interpolate_point(g, np.clip(d, 0, g.length))); t = xy(a + .5) - xy(a - .5); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; v = p - xy(a); o[m] = np.stack([a + s.s0[j], 16 + v[:, 1] * t[:, 0] - v[:, 0] * t[:, 1]], 1).reshape(-1, 3, 2)
        return o
    def clarte(s, p, a, fort):
        """lumière cuite : lampes tous les 8 m, jour qui entre par les bouches"""
        l = fort * (.62 + .38 * np.cos(a / PAS * 2 * math.pi) * .8)
        if len(s.jour): l = l + .75 * np.exp(-np.min([np.hypot(*(p - q).T) for q in s.jour], 0) / 9.)
        return np.clip(l, .05, 1.2)
def prepare(T, I, J):
    """groupes de tubes qui touchent le secteur"""
    b = box(X0 + I * C, Z0 + J * C, X0 + I * C + C, Z0 + J * C + C); L = [t for t in tous() if LineString(t['a'][:, :2]).distance(b) < 70]
    if not L: return []
    b2 = b.buffer(70); K = []
    for t in L:                                                             # au-delà du secteur voisin le relief n'est pas lu : on coupe
        a = t['a']; k = shapely.contains_xy(b2, a[:, 0], a[:, 1]); i = np.where(k)[0]
        if not len(i):
            g = LineString(a[:, :2]); d = np.r_[0, np.cumsum(np.hypot(*np.diff(a[:, :2], axis=0).T))]; m = g.intersection(b2); q = [g.project(Point(c)) for l in lignes(m) for c in (l.coords[0], l.coords[-1])]
            if len(q) < 2: continue
            s = np.array([min(q), max(q)]); K.append(dict(t, a=np.stack([np.interp(s, d, a[:, c]) for c in range(3)], 1), bouts=['suite', 'suite'])); continue
        i0, i1 = max(i[0] - 1, 0), min(i[-1] + 1, len(a) - 1); K.append(dict(t, a=a[i0:i1 + 1], bouts=[t['bouts'][0] if i0 == 0 else 'suite', t['bouts'][1] if i1 == len(a) - 1 else 'suite']))
    par = list(range(len(K))); G = [LineString(t['a'][:, :2]).buffer(t['largeur'] / 2 + TR + .4, cap_style=2) for t in K]
    def rac(i):
        while par[i] != i: i = par[i]
        return i
    for i in range(len(K)):
        for j in range(i):
            if not G[i].intersects(G[j]): continue
            a, b_ = K[i]['a'], K[j]['a']; m = G[i].intersection(G[j]).representative_point(); y = [np.interp(LineString(q[:, :2]).project(m), np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))], q[:, 2]) for q in (a, b_)]
            if abs(y[0] - y[1]) < 2.2: par[rac(i)] = rac(j)
    g = collections.defaultdict(list); [g[rac(i)].append(t) for i, t in enumerate(K)]; return [q for q in (Groupe(l, T) for l in g.values()) if q.F is not None and not q.F.is_empty]
def maille(F, x0, z0, retraits, pas, traits=()):
    """triangulation d'une surface avec des lignes de retrait (pour cintrer la voûte) ; rend (points, triangles, dedans)"""
    L = [seg(LineString(r.coords), pas) for q in polys(F) for r in [q.exterior, *q.interiors]]
    for r in retraits: L += [seg(LineString(c.coords), pas) for q in polys(F.buffer(-r, join_style=2).simplify(.08)) for c in [q.exterior, *q.interiors]]
    L += [seg(q, pas) for t in traits for q in lignes(t.intersection(F))]
    u = shapely.union_all(L, grid_size=.01); P, E, n = [], [], 0
    for q in lignes(u): c = np.array(q.coords)[:, :2]; P.append(c); E.append(np.stack([np.arange(n, n + len(c) - 1), np.arange(n + 1, n + len(c))], 1)); n += len(c)
    if not P: return None
    P = np.round(np.concatenate(P), 3); E = np.concatenate(E); P, inv = np.unique(P, axis=0, return_inverse=True); E = inv.reshape(-1)[E]; E = np.unique(np.sort(E[E[:, 0] != E[:, 1]], 1), axis=0)
    t = cdt.Triangulation(cdt.VertexInsertionOrder.AUTO, cdt.IntersectingConstraintEdges.TRY_RESOLVE, 1e-3); t.insert_vertices(np.ascontiguousarray(P - [x0, z0])); t.insert_edges(np.ascontiguousarray(E.astype(np.uint32))); t.erase_super_triangle(); P = np.array(t.vertices_array().view(np.float64).reshape(-1, 2)) + [x0, z0]
    ta = t.triangles_array(); tri = np.array(ta['vertices'] if ta.dtype.names else ta.view(np.uint32).reshape(len(ta), -1)[:, :3]).astype(np.int64); c = P[tri].mean(1); tri = tri[shapely.contains_xy(F, c[:, 0], c[:, 1])]; a = (P[tri[:, 1], 0] - P[tri[:, 0], 0]) * (P[tri[:, 2], 1] - P[tri[:, 0], 1]) - (P[tri[:, 2], 0] - P[tri[:, 0], 0]) * (P[tri[:, 1], 1] - P[tri[:, 0], 1]); tri = tri[np.abs(a) > 1e-3]; a = a[np.abs(a) > 1e-3]; tri[a > 0] = tri[a > 0][:, [0, 2, 1]]; return P, tri      # vus du dessus
def pose(L, x0, z0, V):
    """ajoute à la tuile (x0, z0) sa part des tunnels ; rend les têtes de tunnel de la tuile"""
    B = box(x0, z0, x0 + 128, z0 + 128); tr = []
    for G in L:
        if not G.F.intersects(B): continue
        F = G.F.intersection(B); X = lambda p, y: np.stack([p[:, 0], y, p[:, 1]], 1); h0 = float(np.median(G.H)); r = [.5, 1.3, 2.6, 4.2] if h0 >= 4 else [.4]
        Fi = G.F.buffer(-TR, join_style=2); fi = Fi.intersection(B)
        for q, dy, mat in ((fi, .02, 'tun_sol'), (F.difference(Fi), .2, 'tun_trottoir')):
            if q.is_empty or q.area < .05: continue
            o = maille(q, x0, z0, [], 6., G.axes if mat == 'tun_sol' else ())
            if o is None or not len(o[1]): continue
            P, tri = o; y, h, a, e = G.lit(P); V.tri(mat, X(P, y + dy)[tri], G.uv(P[tri]), G.clarte(P, a, .62)[tri])
        # voûte : même surface vue de dessous, cintrée près des murs
        o = maille(F, x0, z0, r, 6.)
        if o is not None and len(o[1]):
            P, tri = o; y, h, a, e = G.lit(P); d = shapely.distance(G.F.boundary, shapely.points(P)); lar = np.minimum(np.where(h0 >= 4, 4.2, .4), 4.2); f = np.clip(d / lar, 0, 1); hv = h * (.68 + .32 * np.sqrt(1 - (1 - f) ** 2)) if h0 >= 4 else h * (.93 + .07 * f); uv_ = G.uv(P[tri]); uv_[..., 1] += np.sign(uv_[..., 1] - 16) * (h - hv)[tri]; V.tri('tun_voute', X(P, y + hv)[tri][:, [0, 2, 1]], uv_[:, [0, 2, 1]], G.clarte(P, a, .5)[tri][:, [0, 2, 1]]); hm = .68 if h0 >= 4 else .93
        # murs : tout le contour, sauf les bouches et les bords de tuile
        W = G.F.boundary.intersection(B); bo = shapely.union_all([b.buffer(.3) for b in G.bouches]) if G.bouches else Polygon(); W = W.difference(bo)
        for l in lignes(shapely.line_merge(W) if W.geom_type != 'LineString' else W):
            c = np.asarray(seg(l, 5.).coords)[:, :2]
            if len(c) < 2 or l.length < .05: continue
            y, h, a, e = G.lit(c); m = (c[:-1] + c[1:]) / 2; t = c[1:] - c[:-1]; k = np.hypot(*t.T) > .02; n = np.stack([-t[:, 1], t[:, 0]], 1) / np.maximum(np.hypot(*t.T), 1e-6)[:, None]; de = shapely.contains_xy(G.F, *(m + n * .1).T); cl = G.clarte(c, a, .8); A, D = X(c, y), X(c, (y + h * hm if h0 >= 4 else y + h * .93) + .14); ha = D[:, 1] - A[:, 1]
            for i in np.where(k)[0]:
                q = (i, i + 1) if not de[i] else (i + 1, i); V.quad('tun_mur', A[q[0]], A[q[1]], D[q[1]], D[q[0]], [a[q[0]], 0], [a[q[1]], 0], [a[q[1]], ha[q[1]]], [a[q[0]], ha[q[0]]], float((cl[i] + cl[i + 1]) / 2))
        # bordure des trottoirs de service
        for l in lignes(Fi.boundary.intersection(B)):
            c = np.asarray(seg(l, 5.).coords)[:, :2]; y, h, a, e = G.lit(c)
            for i in range(len(c) - 1):
                t = c[i + 1] - c[i]
                if np.hypot(*t) < .02: continue
                n = np.array([-t[1], t[0]]) / np.hypot(*t); q = (i, i + 1) if not shapely.contains_xy(Fi, *((c[i] + c[i + 1]) / 2 + n * .1)) else (i + 1, i); V.quad('tun_trottoir', *[[c[j][0], y[j] + b, c[j][1]] for j, b in ((q[0], .0), (q[1], .0), (q[1], .2), (q[0], .2))], [a[q[0]], 16], [a[q[1]], 16], [a[q[1]], 16.2], [a[q[0]], 16.2], .5)
        # lampes : deux rangées, sous la voûte
        for l in lignes(G.F.buffer(-(1.5 if h0 >= 4 else .5), join_style=2).boundary.intersection(B)):
            for s_ in np.arange(PAS / 2, l.length, PAS):
                p, p2 = l.interpolate(s_ - .6), l.interpolate(min(s_ + .6, l.length)); c = np.array([[p.x, p.y], [p2.x, p2.y]]); t = c[1] - c[0]; k = np.hypot(*t)
                if k < .5: continue
                y, h, a, e = G.lit(c); n = np.array([-t[1], t[0]]) / k * .11; hy = y + h * (.86 if h0 >= 4 else .97); q = np.array([c[0] - n, c[1] - n, c[1] + n, c[0] + n]); z = X(q, hy[[0, 1, 1, 0]]); V.tri('tun_lampe', np.stack([z[[0, 1, 2]], z[[0, 2, 3]], z[[0, 2, 1]], z[[0, 3, 2]]]), np.zeros((4, 3, 2)), 1.)
        for x, z, dx, dz, w, y, h, L_, pe in G.tetes:                           # tête de tunnel : cadre de béton
            if not (x0 <= x < x0 + 128 and z0 <= z < z0 + 128): continue
            tr.append([round(float(v), 3) for v in (x, z, dx, dz, w, y, h, L_, pe)]); n = np.array([-dz, dx]); c = np.array([x, z]) - np.array([dx, dz]) * .25; e_ = 1.7
            for sg in (-1, 1):
                q = c + n * sg * (w + e_ / 2)
                if shapely.contains_xy(G.F, *(q + np.array([dx, dz]) * 1.5)): continue      # deux tubes côte à côte : pas de pilier au milieu
                V.boite('beton', q - np.array([dx, dz]) * .35, q + np.array([dx, dz]) * min(L_, 12.), e_, (y - .6, y - .6), (y + h + .75, y + h + .75), .9, True)
            hb = h * (1. if h0 >= 4 else .99); V.boite('beton', c - n * (w + e_), c + n * (w + e_), .7, (y + hb - (.25 if h0 >= 4 else 0), ) * 2, (y + h + .95, y + h + .95), .95, True)
            q0, q1 = c - np.array([dx, dz]) * .35, c + np.array([dx, dz]) * min(L_, 12.); V.boite('beton', q0, q1, 2 * w, (y + h + .1, y + h + .1), (y + h + .7, y + h + .7), .9, True)
    return tr
