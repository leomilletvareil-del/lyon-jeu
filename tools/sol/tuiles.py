"""Maille le sol d'un secteur d'après plan.py et peinture.py : 16 tuiles de 128 m, deux niveaux de détail, posées sur le relief publié.
usage : tuiles.py I_J …   -> public/ville/sol/t_I_J.pk      (format : docs/equipes/rues.md)"""
import relief1m as R1, ortho5, souterrains
import sys, os, pickle, math, time, collections, json, zlib, functools
import numba as nb, numpy as np, cv2, shapely, shapely.ops, pythoncdt as cdt
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box
from shapely.strtree import STRtree
from plan import EQ, SRC, X0, Z0, C, polys, lignes, U, MATS, DEF, large, seg
from maillage import bil, Tampon, chaines, normales2, drape, pose, quant, cale, ordre, plans, plansi, morton
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); import paquet
EAU_Y = -6.0; IM = {m: i for i, m in enumerate(MATS)}; MOTIF = {IM[m] for m in ('dalles', 'pave', 'mosaique', 'pave_vieux', 'bois', 'bordure')}
MUR = ['quai', 'moellon', 'bordure', 'beton', 'fonte', 'pierre', 'grille', 'bois', 'metal']                  # matières des éléments dressés (bibliothèque commune)
H_ = lambda *a: zlib.crc32(repr(a).encode()) / 2**32
class Terrain:
    """relief publié autour du secteur (marge 24 m) : ce que lit src/core/relief.js"""
    M = 24
    def __init__(s, I, J, P):
        from trottoir_secteur import tk
        s.x0, s.z0 = X0 + I * C - s.M, Z0 + J * C - s.M; n = C + 2 * s.M; s.n = n; f = RAC + '/public/ville/relief/'; s.H2 = np.full((n // 2 + 1, n // 2 + 1), np.nan); 
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                g = f'{f}r_{I + a}_{J + b}.pk'
                if os.path.exists(g): d = paquet.lit(g); m = d['meta']; s.colle(s.H2, np.frombuffer(d['h'], np.int16).reshape(m['n'], m['n']) * m['ech'], (a * C + s.M) // 2, (b * C + s.M) // 2)
        s.H1 = R1.grille('h', s.x0, s.z0, n + 1, n + 1).astype(float); s.pp = R1.grille('p', s.x0, s.z0, n + 1, n + 1).astype(float)
        if np.isnan(s.H2).any():
            k = np.isnan(s.H2)
            if k.all(): raise SystemExit(f'relief absent pour {I}_{J}')
            s.H2 = s.H2[tuple(ndi.distance_transform_edt(k, return_distances=False, return_indices=True))]
        up = ndi.zoom(s.H2, (n + 1) / (n // 2 + 1), order=1) if np.isnan(s.H1).any() else None
        if up is not None: s.H1 = np.where(np.isnan(s.H1), up[:n + 1, :n + 1], s.H1)
        s.pont = ~np.isnan(s.pp)
        if s.pont.any(): s.pp = s.pp[tuple(ndi.distance_transform_edt(~s.pont, return_distances=False, return_indices=True))]
        t, k = tk(P, s.M); s.K = k.astype(float) / 1000
    @staticmethod
    def colle(D, a, i, j):
        h, w = D.shape; y0, x0 = max(0, j), max(0, i); y1, x1 = min(h, j + a.shape[0]), min(w, i + a.shape[1])
        if y1 > y0 and x1 > x0: D[y0:y1, x0:x1] = a[y0 - j:y1 - j, x0 - i:x1 - i]
    def h(s, x, z): return bil(s.H2, (np.asarray(x, float) - s.x0) / 2, (np.asarray(z, float) - s.z0) / 2)
    def h1(s, x, z): return bil(s.H1, np.asarray(x, float) - s.x0, np.asarray(z, float) - s.z0)
    def k(s, x, z): return bil(s.K, (np.asarray(x, float) - s.x0) / 2, (np.asarray(z, float) - s.z0) / 2)
    vol = None
    def abords(s, x, z): a, b = (np.asarray(x, float) - s.x0) * 2, (np.asarray(z, float) - s.z0) * 2; return bil(s.vol[1], a, b), bil(s.vol[0], a, b)      # abords des escaliers (volees) : poids, altitude du sol
    def sol(s, x, z):
        y = s.h(x, z) + s.k(x, z)
        if s.vol is not None: w, v = s.abords(x, z); y = y * (1 - w) + w * v
        return y
    def tablier(s, x, z): return bil(s.pp, np.asarray(x, float) - s.x0, np.asarray(z, float) - s.z0)
# ---------- murs ----------
class Passages:
    """là où une rue passe, ni mur ni garde-corps ne la barre : couloirs roulés des voies ouvertes, avec la direction de l'axe. Un mur qui reste sous un pont, ou un garde-corps posé sur un pont au-dessus de la rue, est gardé"""
    def __init__(s, P, T):
        s.T, L, G = T, [], []
        for v in P['voies']:
            if v['t'] > 6 or (v['p'].get('tunnel') or 'no') != 'no' or v['p'].get('access') == 'no': continue
            w = min((float(np.nanmedian(np.asarray(q, float))) for q in v['w'].values() if np.size(q)), default=2.4); w = float(np.clip(w if w == w else 2.4, 1.6, 7.)) - .35
            for a, b in zip(v['P'][:-1], v['P'][1:]):
                q = LineString([a, b])
                if q.length > .05: L.append((q, w, bool(v['pont']))); G.append(q.buffer(w, cap_style='flat'))
        s.L, s.G, s.t = L, G, STRtree(G) if G else None; s.D = U([g for *_, g in P['ponts']]); shapely.prepare(s.D)
    def libre(s, m, y=None, t=None):
        """hauteur libre entre le tablier d'un pont et ce qui se dresse en m (y : son pied ; à défaut le plus haut du sol à 2,5 m)"""
        if y is None: q = m + np.outer([-2.5, 0, 2.5], t); y = float(s.T.h1(q[:, 0], q[:, 1]).max())
        return float(s.T.tablier(m[:1], m[1:2])[0]) - y
    def tablier(s, a, b, y):
        """parapet de quai qui passerait sur la chaussée ou le trottoir d'un pont, à son niveau"""
        m = (np.asarray(a, float) + np.asarray(b, float)) / 2; return bool(shapely.contains_xy(s.D, *m)) and abs(s.libre(m, y)) < 1.2
    def barre(s, a, b, y=None):
        """couloirs que le segment a-b coupe de travers"""
        if s.t is None: return []
        a, b = np.asarray(a, float), np.asarray(b, float); q = LineString([a, b]); l = np.hypot(*(b - a)); o = []
        if l < .05: return o
        for i in s.t.query(q, 'intersects'):
            x, w, pont = s.L[int(i)]; c = np.asarray(x.coords); t = (c[1] - c[0]) / x.length
            if abs(t @ (b - a)) / l > .88 or q.intersection(s.G[int(i)]).length < .25: continue      # moins de 28 degrés : le mur longe la rue
            m = np.asarray(q.intersection(s.G[int(i)]).interpolate(.5, normalized=True).coords[0])
            if shapely.contains_xy(s.D, *m) and (not pont or s.libre(m, y, t) > 1.2): continue       # garde-corps du pont au-dessus de la rue ; mur qui reste sous le pont
            o.append(int(i))
        return o
    def coupe(s, g):
        """portions à retirer d'un ensemble de murs"""
        o = []
        if s.t is None: return MultiPolygon()
        for q in polys(g):
            for i in s.t.query(q, 'intersects'):
                x, w, pont = s.L[int(i)]; e = x.intersection(q)
                if e.is_empty or not 0 < e.length < 1.7: continue
                m = np.asarray(e.interpolate(.5, normalized=True).coords[0]) if e.geom_type == 'LineString' else np.asarray(e.representative_point().coords[0]); c = np.asarray(x.coords); t = (c[1] - c[0]) / x.length; r = q.intersection(Point(m).buffer(2.5))
                if r.is_empty: continue
                k = np.asarray(r.minimum_rotated_rectangle.exterior.coords)[:3]; u = k[1] - k[0] if np.hypot(*(k[1] - k[0])) > np.hypot(*(k[2] - k[1])) else k[2] - k[1]
                if abs(t @ u) / max(np.hypot(*u), 1e-6) > .88: continue
                if pont or shapely.contains_xy(s.D, *m): continue                  # au bout d'un pont, le mur de quai reste : seul son parapet s'ouvre
                o.append(LineString([m - t * 3, m + t * 3]).buffer(w, cap_style='flat'))
        return U(o)
def murs(P, T):
    """partage les murs du plan : ceux qui retiennent la terre (bandes dont les deux bords n'ont pas la même altitude) et ceux qui se dressent seuls [(a, b, épaisseur, hauteur, genre)]"""
    bandes, seuls = [], []; Bb = P['B'].boundary; faces = [q for c, m, t, g in P['classes'] if c == 'mur' for q in polys(g)]; tf = STRtree(faces) if faces else None; haut = None; fh = f"/home/claude/raw/laser/haut/{P['I']}_{P['J']}.npz"
    if os.path.exists(fh): haut = np.load(fh)['d']
    def deniv(a, b):
        t = (b - a) / max(np.hypot(*(b - a)), 1e-6); n = np.array([-t[1], t[0]]); m = (a + b) / 2; y = [T.h1(*[[v] for v in m + n * s * 2.0])[0] for s in (1, -1)]; return y, n, m
    def mesure(a, b):
        if haut is None: return None
        n = max(2, int(np.hypot(*(b - a)) * 3)); q = a + (b - a) * np.linspace(.1, .9, n)[:, None]; i = np.clip(((q[:, 0] - (X0 + P['I'] * C)) * 2).astype(int), 0, 1023); j = np.clip(((q[:, 1] - (Z0 + P['J'] * C)) * 2).astype(int), 0, 1023); return float(np.percentile(haut[j, i], 60)) / 10
    for q in faces:
        c = np.asarray(seg(q.exterior, 1.5).coords)[:, :2]; a, b = c[:-1], c[1:]; t = b - a; l = np.hypot(*t.T); k = l > .3
        if k.sum() < 2: continue
        t = t[k] / l[k][:, None]; m = (a + b)[k] / 2; n = np.stack([t[:, 1], -t[:, 0]], 1); s = 1 if Polygon(q.exterior).exterior.is_ccw else -1; o = m + n * s * 1.9; y = T.h1(o[:, 0], o[:, 1])
        if np.percentile(y, 88) - np.percentile(y, 12) > .42: bandes.append(q)
        else:
            r = np.asarray(q.minimum_rotated_rectangle.exterior.coords)[:4]; e = np.hypot(*(np.roll(r, -1, 0) - r).T); i = int(np.argmax(e[:2])); p0, p1 = (r[i] + r[(i + 3) % 4]) / 2, (r[(i + 1) % 4] + r[(i + 2) % 4]) / 2
            seuls.append((q, None, min(e[0], e[1]), mesure(p0, p1), 0))
    for a, t in P['murs']:
        if len(a) < 2 or part(a, ponts_modeles()) > .6: continue
        c = np.asarray(seg(LineString(a[:, :2]), 5.).coords)[:, :2]
        for p, q in zip(c[:-1], c[1:]):
            if np.hypot(*(q - p)) < .25: continue
            m = Point((p + q) / 2)
            if tf is not None and len(tf.query(m, 'dwithin', .08)): continue        # déjà pris comme face
            if Bb.distance(m) < .7: continue
            y, n, _ = deniv(p, q)
            if abs(y[0] - y[1]) > .42: bandes.append(LineString([p, q]).buffer(.17, cap_style='square', join_style=2))
            else: seuls.append((p, q, .28, mesure(p, q), t))
    f = EQ + 'murs_centre.pkl' if os.path.exists(EQ + 'murs_centre.pkl') else EQ + 'classes.pkl'; ancien = []
    if os.path.exists(f) and 0 <= P['I'] < 5 and 0 <= P['J'] < 6:                 # au centre : parois du modèle de terrain, là où le plan n'a rien
        g = shapely.clip_by_rect(pickle.load(open(f, 'rb'))['murs'], X0 + P['I'] * C - 12, Z0 + P['J'] * C - 12, X0 + P['I'] * C + C + 12, Z0 + P['J'] * C + C + 12); tb = STRtree(bandes) if bandes else None; esc = U(P['marches']).buffer(.6)
        for q in polys(g):
            if tb is not None and len(tb.query(q, 'dwithin', 1.4)) and shapely.length(q.intersection(U([bandes[int(i)] for i in tb.query(q, 'dwithin', 1.4)]).buffer(1.4)).boundary) > .5 * q.length: continue
            q = q.difference(esc); ancien += [z for z in polys(q) if z.area > .8]
    G = U(bandes + ancien); G = G.buffer(.03, join_style=2).buffer(-.03, join_style=2); return U([q for q in polys(G) if q.area > .15]), seuls
# ---------- une tuile : triangulation contrainte ----------
def lignes_tuile(cl, T, simpl):
    big = T.buffer(2, join_style=2).bounds; L = [q for q in (shapely.clip_by_rect(g.boundary, *big) for _, _, _, g in cl) if not q.is_empty]; u = shapely.union_all(L, grid_size=.01) if L else LineString()
    if simpl and not u.is_empty: u = shapely.union_all([q for q in shapely.simplify(shapely.get_parts(shapely.line_merge(u)), simpl) if q.length > simpl * 2], grid_size=.01)
    b = seg(LineString(T.exterior.coords), 4. if not simpl else 16.); u = shapely.union_all([shapely.clip_by_rect(u, *T.bounds), b], grid_size=.01); return seg(u, 5. if not simpl else 24.)
def points_aretes(u):
    P, E, n = [], [], 0
    for q in lignes(u): c = np.array(q.coords)[:, :2]; k = len(c); P.append(c); E.append(np.stack([np.arange(n, n + k - 1), np.arange(n + 1, n + k)], 1)); n += k
    P = np.round(np.concatenate(P), 3); E = np.concatenate(E); U_, inv = np.unique(P, axis=0, return_inverse=True); E = inv.reshape(-1)[E]; return U_, np.unique(np.sort(E[E[:, 0] != E[:, 1]], 1), axis=0)
def img(g, pas, ox, oz, n):
    m = np.zeros((n, n), np.uint8)
    for p in polys(g): cv2.fillPoly(m, [np.round((np.asarray(r.coords)[:, :2] - [ox, oz]) / pas * 16).astype(np.int32) for r in [p.exterior, *p.interiors]], 1, cv2.LINE_8, 4)
    return m
GENRE = {'chaussee': 0, 'mur': 2, 'eau': 3, 'trou': 4}
PUBLIC = {'chaussee', 'cyclable', 'pieton', 'place', 'place2', 'trottoir', 'allee', 'bordure', 'bande', 'refuge'}
def tuile(T, cl, x0, z0, niv, pont=False):
    B_ = box(x0, z0, x0 + 128, z0 + 128); cl = [(c, m, t, MultiPolygon(polys(shapely.clip_by_rect(g, x0 - 3, z0 - 3, x0 + 131, z0 + 131)))) for c, m, t, g in cl]; cl = [q for q in cl if not q[3].is_empty]
    if not cl: return None
    u = lignes_tuile(cl, B_, [0, .35][niv]); P, E = points_aretes(u); pas = .25; n = 560; ox, oz = x0 - 6, z0 - 6; li = np.ones((n, n), np.uint8); q = np.round((P - [ox, oz]) / pas * 16).astype(np.int32)
    for a, b in E: cv2.line(li, tuple(map(int, q[a])), tuple(map(int, q[b])), 0, 1, shift=4)
    dl = cv2.distanceTransform(li, cv2.DIST_L2, 5) * pas; mur = [g for c, m, t, g in cl if c in ('mur', 'eau')]; mm = img(U(mur), pas, ox, oz, n) if mur else np.zeros((n, n), np.uint8); aM = mm.any()
    if aM: dm, idx = ndi.distance_transform_edt(1 - mm, return_indices=True); dm = dm * pas
    def zsol(x, z):
        """relief publié ; près d'un mur, valeur prise à 2 m du mur, du même côté"""
        if pont: return T.tablier(x, z)
        y = T.h(x, z)
        if aM:
            a = np.clip(((x - ox) / pas).round().astype(int), 0, n - 1); b = np.clip(((z - oz) / pas).round().astype(int), 0, n - 1); d = dm[b, a]; k = d < 3.4
            if k.any():
                mx = ox + idx[1][b[k], a[k]] * pas; mz = oz + idx[0][b[k], a[k]] * pas; vx, vz = x[k] - mx, z[k] - mz; l = np.hypot(vx, vz); g = l < .45
                if g.any(): aa, bb = np.clip(a[k][g], 3, n - 4), np.clip(b[k][g], 3, n - 4); sx = sum(dm[bb + e, aa + 3] - dm[bb + e, aa - 3] for e in (-2, 0, 2)); sz = sum(dm[bb + 3, aa + e] - dm[bb - 3, aa + e] for e in (-2, 0, 2)); vx[g], vz[g] = sx, sz; l[g] = np.hypot(sx, sz)
                l[l < 1e-6] = 1; r = np.maximum(1.8, d[k]); w = np.clip((3.4 - d[k]) / 1.2, 0, 1); ux, uz = vx / l, vz / l; pr = lambda q: (T.h1(mx + ux * (r + q), mz + uz * (r + q)), dm[np.clip(((mz + uz * (r + q) - oz) / pas).round().astype(int), 0, n - 1), np.clip(((mx + ux * (r + q) - ox) / pas).round().astype(int), 0, n - 1)]); y1, (y2, d2), (y3, d3) = T.h1(mx + ux * r, mz + uz * r), pr(1.6), pr(3.2)
                plat = (np.abs(y3 - y2) < .22) & (np.abs(y1 - y2) > .30) & (d2 > r + 1.) & (d3 > r + 2.3); y1 = np.where(plat, y2, y1); y[k] = y[k] * (1 - w) + w * y1      # au bord d'un quai ou d'un mur, le relief est arrondi sur deux ou trois mètres : on lit l'altitude du plat, juste derrière
        for g_, h_ in T.bas:
            b_ = g_.bounds; e_ = (x > b_[0]) & (x < b_[2]) & (z > b_[1]) & (z < b_[3])
            if e_.any(): w_ = np.where(e_)[0]; y[w_[shapely.contains_xy(g_, x[w_], z[w_])]] = h_
        if T.vol is not None: w_, v_ = T.abords(x, z); y = y * (1 - w_) + w_ * (v_ - T.k(x, z))
        return y
    mp = img(U([g for c, m, t, g in cl if c in PUBLIC]), pas, ox, oz, n); g2 = np.arange(2, 128, 2.); gx, gz = [a.ravel() for a in np.meshgrid(x0 + g2, z0 + g2)]; a = ((gx - ox) / pas).astype(int); b = ((gz - oz) / pas).astype(int); y = zsol(gx, gz).reshape(63, 63)
    L = np.abs(cv2.Laplacian(y.astype(np.float32), cv2.CV_32F)).ravel(); ip = mp[b, a] > 0; dd = dl[b, a]; I_, J_ = [q.ravel() + 1 for q in np.meshgrid(np.arange(63), np.arange(63))]; r = lambda k: (I_ % k == 0) & (J_ % k == 0)
    gd = (ip & r(4) & (dd > 1.3)) | (ip & (L > .06) & (dd > .8)) | (r(8) & (dd > 1.5)) | ((L > .14) & r(4) & (dd > 1.2)) | ((L > .3) & (dd > .8)) if niv == 0 else (r(16) & (dd > 3)) | (r(8) & (L > .12) & (dd > 2)) | (r(4) & (L > .35) & (dd > 1.5))
    P = np.concatenate([P, np.stack([gx, gz], 1)[gd]]); t = cdt.Triangulation(cdt.VertexInsertionOrder.AUTO, cdt.IntersectingConstraintEdges.TRY_RESOLVE, 1e-3); t.insert_vertices(np.ascontiguousarray(P - [x0, z0])); t.insert_edges(np.ascontiguousarray(E.astype(np.uint32))); t.erase_super_triangle(); P = np.array(t.vertices_array().view(np.float64).reshape(-1, 2)) + [x0, z0]
    ta = t.triangles_array(); tri = np.array(ta['vertices'] if ta.dtype.names else ta.view(np.uint32).reshape(len(ta), -1)[:, :3]).astype(np.int64); A2 = (P[tri[:, 1], 0] - P[tri[:, 0], 0]) * (P[tri[:, 2], 1] - P[tri[:, 0], 1]) - (P[tri[:, 2], 0] - P[tri[:, 0], 0]) * (P[tri[:, 1], 1] - P[tri[:, 0], 1]); k = np.abs(A2) > 2e-4; tri, A2 = tri[k], A2[k]; tri[A2 > 0] = tri[A2 > 0][:, [0, 2, 1]]
    c = P[tri].mean(1); cls = np.full(len(tri), -1); pr = shapely.points(c); G = np.array([g for *_, g in cl], object); shapely.prepare(G); i, j = STRtree(G).query(pr, predicate='intersects')
    pri = np.array([{'trou': 0, 'mur': 1}.get(q[0], 2) for q in cl]); o = np.lexsort((j, pri[j])); i, j = i[o][::-1], j[o][::-1]; cls[i] = j; k = cls >= 0; tri, cls, c = tri[k], cls[k], c[k]
    return dict(P=P, tri=tri, cls=cls, kind=np.array([GENRE.get(q[0], 1) for q in cl])[cls] if len(cls) else np.zeros(0, int), cl=cl, zsol=zsol, x0=x0, z0=z0, pont=pont)
def grille(V, a, b, ya, yb, h, niv, mat='grille', fin=.05):
    """garde-corps : panneau à barreaux (texture découpée) et main courante"""
    a, b = np.asarray(a, float), np.asarray(b, float); L = float(np.hypot(*(b - a)))
    if L < .05: return
    q = lambda p, y: [p[0], y, p[1]]; u0 = float(np.dot(a, (b - a) / L)); V.quad(mat, q(a, ya), q(b, yb), q(b, yb + h), q(a, ya + h), [u0, 0], [u0 + L, 0], [u0 + L, 1], [u0, 1])
    if niv == 0: V.boite('fonte', a, b, fin, (ya + h - .02, yb + h - .02), (ya + h + .03, yb + h + .03), 1, False)
def assemble(T, t, niv, V, ctx):
    """hauteurs, sommets dédoublés entre chaussée et trottoir, bordures, murs, quais, parapets"""
    P, tri, kind, cls, cl = t['P'], t['tri'], t['kind'], t['cls'], t['cl']; n = len(P); base = t['zsol'](P[:, 0], P[:, 1]); K = T.k(P[:, 0], P[:, 1]) if not t['pont'] else np.full(n, .14)
    a = lambda k: (lambda m: (m.__setitem__(np.unique(tri[kind == k]), True), m)[1])(np.zeros(n, bool)); ch, ht, mu, ea, tr = [a(k) for k in range(5)]; zr = base - np.where(ch & ht, .012 if niv == 0 else 0, 0); zh = base + K
    if niv: m = (zr + zh) / 2; zr = np.where(ch & ht, m, zr); zh = np.where(ch & ht, m, zh)
    zm = np.where(ht, zh, np.where(ch, zr, base)); zm = np.where(ea & ~ht & ~ch, EAU_Y - 1, zm); Z = np.stack([zr, zh, zm, np.full(n, EAU_Y), zh], 1)
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]); q = np.tile(np.arange(len(tri)), 3); s = np.sort(e, 1); cle = s[:, 0] * n + s[:, 1]; o = np.argsort(cle, kind='stable'); m = np.where(cle[o][1:] == cle[o][:-1])[0]; e1, e2 = o[m], o[m + 1]; k1, k2 = kind[q[e1]], kind[q[e2]]
    def aretes(ka, kb): x, y = (k1 == ka) & (k2 == kb), (k2 == ka) & (k1 == kb); return np.concatenate([np.c_[e[e1[x]], q[e1[x]], q[e2[x]]], np.c_[e[e2[y]], q[e2[y]], q[e1[y]]]])
    X = lambda p, y: np.stack([p[:, 0], np.broadcast_to(y, len(p)), p[:, 1]], 1)
    rive = np.concatenate([aretes(1, 3), aretes(0, 3), aretes(4, 3)])
    if len(rive) and not t['pont']:                                          # crête des quais : pas de dent où le sol pendrait devant le mur (le relief y mord sur l'eau)
        for c in chaines(rive[:, :2].tolist()):
            c = np.array(c)
            if len(c) < 4: continue
            d_ = np.maximum(lisse(P[c], zh[c], R_=5.5) - zh[c], 0); d_[d_ < .15] = 0; zh[c] += d_; zr[c] += d_
        zm = np.where(ht, zh, np.where(ch, zr, base)); zm = np.where(ea & ~ht & ~ch, EAU_Y - 1, zm); Z = np.stack([zr, zh, zm, np.full(n, EAU_Y), zh], 1)
    if niv == 0:
        Bo = aretes(1, 0)
        for c in chaines(Bo[:, :2].tolist()):                                # bordures : trois facettes, arête adoucie, dessus de 24 cm
            c = np.array(c); p = P[c]; nn = normales2(P, c); L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))] + (p[0, 0] * 7.3 % 1); f = Bo[(Bo[:, 0] == c[0]) & (Bo[:, 1] == c[1])][0, 2]; nn = nn * (np.sign(np.dot(nn[0], P[tri[f]].mean(0) - p[0])) or 1)
            r, h = zr[c], zh[c]; i2 = p + nn * .24; hi = t['zsol'](i2[:, 0], i2[:, 1]) + (T.k(i2[:, 0], i2[:, 1]) if not t['pont'] else .14); g_ = normales2(P, c); b_ = np.c_[p[:, 0], r, p[:, 1], h, hi]; V.bo.append(b_ if g_[0] @ nn[0] > 0 else b_[::-1])      # suite de points, trottoir à gauche ; les trois facettes sont montées par le lecteur (decode_v2.js, bordures)
    # quais : paroi verticale entre la terre et l'eau
    qe = np.concatenate([aretes(1, 3), aretes(0, 3), aretes(4, 3)])
    if len(qe):
        for c in chaines(qe[:, :2].tolist()):
            c = np.array(c); p = P[c]; y = np.where(ch[c] & ~ht[c], zr[c], zh[c]); f = qe[(qe[:, 0] == c[0]) & (qe[:, 1] == c[1])][0, 2]; L = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; A, D = X(p, EAU_Y - 1.6), X(p, y); uv = lambda v: np.stack([L, v], 1); nn = normales2(P, c); sg = np.sign(np.dot(nn[0], P[tri[f]].mean(0) - p[0])) or 1; nv = np.cross(A[1:] - A[:-1], D[1:] - A[:-1]).sum(0); g = (A[:-1], A[1:], D[1:], D[:-1], uv(A[:, 1])[:-1], uv(A[:, 1])[1:], uv(D[:, 1])[1:], uv(D[:, 1])[:-1])
            if nv @ np.array([-nn[0, 0] * sg, 0, -nn[0, 1] * sg]) < 0: g = (g[1], g[0], g[3], g[2], g[5], g[4], g[7], g[6])
            V.quad('quai', *g, .92)
    # bassins : parois entre le bord et le fond
    bs = np.array([q[0] == 'bassin' for q in cl])
    if bs.any():
        b1, b2 = bs[cls[q[e1]]], bs[cls[q[e2]]]; x, y = b1 & ~b2, b2 & ~b1; be = np.concatenate([np.c_[e[e1[x]], q[e1[x]], q[e2[x]]], np.c_[e[e2[y]], q[e2[y]], q[e1[y]]]])
        if len(be):
            i, j = be[:, 0], be[:, 1]; kb, kn = kind[be[:, 2]], kind[be[:, 3]]; bi, bj = Z[i, kb] - CREUX - .02, Z[j, kb] - CREUX - .02; hi_, hj_ = np.maximum(Z[i, kn], Z[i, kb]), np.maximum(Z[j, kn], Z[j, kb]); L_ = np.hypot(*(P[j] - P[i]).T); o_ = np.zeros(len(be)); A, B, C2, D = (np.stack([P[v, 0], y_, P[v, 1]], 1) for v, y_ in ((i, bi), (j, bj), (j, hj_), (i, hi_))); u_ = (np.c_[o_, o_], np.c_[L_, o_], np.c_[L_, hj_ - bj], np.c_[o_, hi_ - bi])
            V.quad('bordure', A, B, C2, D, *u_, .8); V.quad('bordure', B, A, D, C2, u_[1], u_[0], u_[3], u_[2], .8)
    # cage des escaliers : ce qui domine la marche (mur, talus, trottoir) descend jusqu'à elle
    if niv == 0 and ctx['pas'] is not None:
        kd, zp = ctx['pas']; zp = np.r_[zp, np.inf]
        def pied(p): d_, k_ = kd.query(p, k=6, distance_upper_bound=.9); b_ = np.where(d_ < .12, zp[k_], np.inf).min(1); return np.where(np.isfinite(b_), b_, zp[k_[:, 0]])
        for ka in (0, 1, 2):
            f_ = aretes(ka, 4)
            if not len(f_): continue
            i, j = f_[:, 0].copy(), f_[:, 1].copy(); nn = (P[i] + P[j]) / 2 - P[tri[f_[:, 2]]].mean(1); d_ = P[j] - P[i]; r = -d_[:, 1] * nn[:, 0] + d_[:, 0] * nn[:, 1] < 0; i[r], j[r] = j[r], i[r].copy(); bi, bj = pied(P[i]), pied(P[j]); hi_, hj_ = Z[i, ka], Z[j, ka]; g = np.isfinite(bi) & np.isfinite(bj) & (np.maximum(hi_ - bi, hj_ - bj) > .02) & (np.hypot(*(P[j] - P[i]).T) > .01)
            if not g.any(): continue
            i, j, bi, bj, hi_, hj_ = i[g], j[g], bi[g] - .3, bj[g] - .3, hi_[g], hj_[g]; hi_, hj_ = np.maximum(hi_, bi), np.maximum(hj_, bj); L_ = np.hypot(*(P[j] - P[i]).T); o_ = np.zeros(len(i)); V.quad('bordure' if ka < 2 else 'moellon', *(np.stack([P[v, 0], y_, P[v, 1]], 1) for v, y_ in ((i, bi), (j, bj), (j, hj_), (i, hi_))), np.c_[o_, o_], np.c_[L_, o_], np.c_[L_, hj_ - bj], np.c_[o_, hi_ - bi], .8)
    # murs de soutènement : faces inclinées entre le haut et le bas
    w = np.where(kind == 2)[0]
    if len(w):
        p3 = np.stack([P[tri[w], 0], Z[tri[w], 2], P[tri[w], 1]], 2); nr = np.cross(p3[:, 1] - p3[:, 0], p3[:, 2] - p3[:, 0]); l = np.linalg.norm(nr, axis=1); nr /= np.maximum(l, 1e-9)[:, None]; g = np.hypot(nr[:, 0], nr[:, 2]); an = np.round(np.arctan2(nr[:, 0], -nr[:, 2]) / (np.pi / 18)) * (np.pi / 18); tx = np.stack([np.cos(an), np.sin(an)], 1); u = p3[:, :, 0] * tx[:, None, 0] + p3[:, :, 2] * tx[:, None, 1]; uv = np.where((g > .3)[:, None, None], np.stack([u, p3[:, :, 1]], 2), p3[:, :, [0, 2]])
        pc = shapely.points(P[tri[w]].mean(1)); pres = np.zeros(len(w), bool)
        if ctx['eau'] is not None: pres[ctx['eau'].query(pc, 'dwithin', 45)[0]] = True
        for mat, m_ in (('quai', pres), ('moellon', ~pres)): V.tri(mat, p3[m_], uv[m_], .92)
        # parapets sur les arêtes hautes
        minv = np.full(n, 99.); [np.minimum.at(minv, tri[w, k], Z[tri[w], 2].min(1)) for k in range(3)]; [np.minimum.at(minv, tri[w, k], minv[tri[w]].min(1)) for k in range(3)]; ar = np.concatenate([aretes(1, 2), aretes(0, 2)])
        if len(ar):
            ok = (Z[ar[:, 0], 2] - minv[ar[:, 0]] > 1.) & (Z[ar[:, 1], 2] - minv[ar[:, 1]] > 1.); ok &= np.array([q[0] in PUBLIC or q[0] == 'cour' for q in cl])[cls[ar[:, 2]]]; ar = ar[ok]
            for c in chaines(ar[:, :2].tolist()):
                c = np.array(c); p = P[c]
                if np.hypot(*np.diff(p, axis=0).T).sum() < 3: continue
                nn = normales2(P, c); f = ar[(ar[:, 0] == c[0]) & (ar[:, 1] == c[1])][0, 2]; nn *= -(np.sign(np.dot(nn[0], P[tri[f]].mean(0) - p[0])) or 1); ax = p + nn * .12; y = lisse(p, Z[c, 2]); pr = ctx['eau'] is not None and len(ctx['eau'].query(Point(*p[len(p) // 2]), 'dwithin', 60)) > 0
                for k in range(len(c) - 1):
                    sg = LineString([p[k], p[k + 1]])
                    if len(ctx['marches'].query(sg, 'dwithin', 1.0)): continue
                    if abs(y[k + 1] - y[k]) > .3 * sg.length + .04: continue      # bout de rampe : pas de garde-corps de travers
                    if len(ctx['clot'].query(sg, 'dwithin', .9)): continue          # une clôture est déjà relevée là
                    if ctx['passages'].tablier(p[k], p[k + 1], (y[k] + y[k + 1]) / 2) or ctx['passages'].barre(p[k], p[k + 1], (y[k] + y[k + 1]) / 2): continue      # une rue ou un pont passe là
                    if niv == 0: ctx['obst'].append((*ax[k], *ax[k + 1], (y[k] + y[k + 1]) / 2 + (.95 if pr else 1.07), .44 if pr else .3, 0 if pr else 1))
                    if pr: V.boite('quai', ax[k], ax[k + 1], .34, (y[k] - .5, y[k + 1] - .5), (y[k] + .82, y[k + 1] + .82), .95, False); V.boite('bordure', ax[k], ax[k + 1], .44, (y[k] + .82, y[k + 1] + .82), (y[k] + .95, y[k + 1] + .95), 1, False)
                    else: V.boite('quai', ax[k], ax[k + 1], .3, (y[k] - .4, y[k + 1] - .4), (y[k] + .12, y[k + 1] + .12), .95, False); grille(V, ax[k], ax[k + 1], y[k] + .12, y[k + 1] + .12, .95, niv)
    return Z, ch, ht
def dressees(P, T, seuls, x0, z0, niv, V, ctx):
    """marches, murs isolés, clôtures : éléments posés sur le sol, rangés dans la tuile de leur milieu"""
    ici = lambda x, z: x0 <= x < x0 + 128 and z0 <= z < z0 + 128; sol = lambda p: T.sol(p[:, 0], p[:, 1])
    if niv == 0:
        import mapbox_earcut as ec
        for c, ar in P['escaliers']:
            m = c[:, :2].mean(0)
            if not ici(*m): continue
            n = len(c); tri = ec.triangulate_float64(c[:, :2], np.array([n], np.uint32)).reshape(-1, 3)
            if not len(tri): continue
            e = np.roll(c[:, :2], -1, 0) - c[:, :2]; k = int(np.argmax(np.hypot(*e.T))); t = e[k] / max(np.hypot(*e[k]), 1e-6); uv = np.stack([c[:, :2] @ t, c[:, :2] @ [-t[1], t[0]]], 1); p = c[:, [0, 2, 1]]; q = p[tri]; nv = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])[:, 1]; tri[nv < 0] = tri[nv < 0][:, [0, 2, 1]]; te = .97 + .06 * (H_(round(m[0], 1)) - .5); V.tri('bordure', p[tri], uv[tri], te)
            haut = {i for i, *_ in ar}; ce = np.array([c[:, 0].mean(), c[:, 1].mean()]); fd = min([h_ - CREUX - .02 for g_, h_ in T.bas if g_.intersects(box(*c[:, :2].min(0), *c[:, :2].max(0)))], default=99.)      # fond du bassin touché : la contremarche descend jusque-là
            y = sol(c[:, :2]); bas = lambda i: min(q) if len(q := ctx['arete'].get((round(c[i, 0] + c[(i + 1) % n, 0], 1), round(c[i, 1] + c[(i + 1) % n, 1], 1)), [])) > 1 else min(y[i], y[(i + 1) % n]) - .06      # pied de la contremarche : la marche du dessous telle qu'elle est, ou le sol
            for i, y0, y1, h0, h1 in ((i_, min(p_, fd, bas(i_)), min(q_, fd, bas(i_)), *r_) for i_, p_, q_, *r_ in ar):                                     # contremarche, tournée vers le giron du bas ; nez usé, plus clair
                a, b = c[i, :2], c[(i + 1) % n, :2]; L = np.hypot(*(b - a)); nn = np.array([b[1] - a[1], a[0] - b[0]]) / max(L, 1e-6); nn = nn if nn @ (ce - (a + b) / 2) > 0 else -nn; f = [[a[0], y0 - .02, a[1]], [b[0], y1 - .02, b[1]], [b[0], h1, b[1]], [a[0], h0, a[1]]]; u = [[0, 0], [L, 0], [L, h1 - y1], [0, h0 - y0]]
                if np.cross(np.subtract(f[1], f[0]), np.subtract(f[3], f[0])) @ [nn[0], 0, nn[1]] < 0: f = [f[1], f[0], f[3], f[2]]; u = [u[1], u[0], u[3], u[2]]
                V.quad('bordure', *f, *u, .80)
            for i in range(n):                                               # joue : ferme le giron jusque sous le sol
                a, b = i, (i + 1) % n
                if i in haut: continue
                cle_ = (round(c[a, 0] + c[b, 0], 1), round(c[a, 1] + c[b, 1], 1))
                if ctx['joints'].get(cle_, 0) > 1:                           # deux girons côte à côte : la différence de niveau est fermée par une contremarche, même là où le plan n'en donne pas
                    h0 = (c[a, 2] + c[b, 2]) / 2; bas_ = min(ctx['arete'][cle_])
                    if h0 - bas_ > .04 and cle_ not in ctx['levee']:
                        L = np.hypot(*(c[b, :2] - c[a, :2])); nn = np.array([c[b, 1] - c[a, 1], c[a, 0] - c[b, 0]]) / max(L, 1e-6); nn = nn if nn @ ((c[a, :2] + c[b, :2]) / 2 - ce) > 0 else -nn; dh = h0 - bas_; f = [[c[a, 0], c[a, 2] - dh - .02, c[a, 1]], [c[b, 0], c[b, 2] - dh - .02, c[b, 1]], [c[b, 0], c[b, 2], c[b, 1]], [c[a, 0], c[a, 2], c[a, 1]]]; u = [[0, 0], [L, 0], [L, dh], [0, dh]]
                        if L > .02:
                            if np.cross(np.subtract(f[1], f[0]), np.subtract(f[3], f[0])) @ [nn[0], 0, nn[1]] < 0: f = [f[1], f[0], f[3], f[2]]; u = [u[1], u[0], u[3], u[2]]
                            V.quad('bordure', *f, *u, .80)
                    continue
                ya, yb = min(y[a], c[a, 2], fd) - .5, min(y[b], c[b, 2], fd) - .5; L = np.hypot(*(c[b, :2] - c[a, :2]))
                if L < .02: continue
                nn = np.array([c[b, 1] - c[a, 1], c[a, 0] - c[b, 0]]) / L; nn = nn if nn @ ((c[a, :2] + c[b, :2]) / 2 - ce) > 0 else -nn; f = [[c[a, 0], ya, c[a, 1]], [c[b, 0], yb, c[b, 1]], [c[b, 0], c[b, 2], c[b, 1]], [c[a, 0], c[a, 2], c[a, 1]]]; u = [[0, 0], [L, 0], [L, c[b, 2] - yb], [0, c[a, 2] - ya]]
                if np.cross(np.subtract(f[1], f[0]), np.subtract(f[3], f[0])) @ [nn[0], 0, nn[1]] < 0: f = [f[1], f[0], f[3], f[2]]; u = [u[1], u[0], u[3], u[2]]
                V.quad('bordure', *f, *u, .84)
    DH = {0: .85, 1: 1.6, 2: .75, 3: 1.3, 4: .6, 5: .5, 6: .6}
    for a, b, ep, mes, t in seuls:
        if b is None:                                                        # contour exact d'un muret relevé des deux côtés
            m = a.representative_point()
            if not ici(m.x, m.y): continue
            h = min(max(mes, .35), 3.2) if mes is not None and mes > .25 else .85; c = np.asarray(shapely.simplify(a.exterior, .02).coords)[:-1, :2]; y = sol(c); top = float(np.median(y)) + h if np.ptp(y) < .35 else None; yt = np.full(len(c), top) if top else y + h; n = len(c); d = np.roll(c, -1, 0); L = np.hypot(*(d - c).T); s = np.r_[0, np.cumsum(L)]; sg = 1 if Polygon(c).exterior.is_ccw else -1; j = np.roll(np.arange(n), -1); A = lambda p, q: np.stack([p[:, 0], q, p[:, 1]], 1); f = (A(c, y - .4), A(d, y[j] - .4), A(d, yt[j]), A(c, yt)); u = (np.stack([s[:-1], y - .4], 1), np.stack([s[1:], y[j] - .4], 1), np.stack([s[1:], yt[j]], 1), np.stack([s[:-1], yt], 1)); mat = 'quai' if ep > .3 else 'beton'
            if niv == 0:
                q4 = np.asarray(a.minimum_rotated_rectangle.exterior.coords)[:4]; e4 = np.hypot(*(np.roll(q4, -1, 0) - q4).T); i4 = int(np.argmax(e4[:2])); ctx['obst'].append((*((q4[i4] + q4[(i4 + 3) % 4]) / 2), *((q4[(i4 + 1) % 4] + q4[(i4 + 2) % 4]) / 2), float(np.median(yt)), float(min(e4[0], e4[1])), 0))
            k = (0, 1, 2, 3) if sg < 0 else (1, 0, 3, 2); V.quad(mat, *[f[q] for q in k], *[u[q] for q in k], .93)
            import mapbox_earcut as ec
            tri = ec.triangulate_float64(c, np.array([n], np.uint32)).reshape(-1, 3); p = A(c, yt)
            if len(tri): q = p[tri]; nv = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])[:, 1]; tri[nv < 0] = tri[nv < 0][:, [0, 2, 1]]; V.tri('bordure', p[tri], c[tri], 1.)
            continue
        m = (a + b) / 2
        if not ici(*m): continue
        h = min(max(mes, .3), 3.5) if mes is not None and mes > .25 else DH.get(t, .8) if mes is None else .35; y = sol(np.array([a, b])); V.boite('moellon' if h > 1.2 else 'quai', a, b, ep, (y[0] - .5, y[1] - .5), (y[0] + h, y[1] + h), .94, True)
        if niv == 0: ctx['obst'].append((*a, *b, float(y.mean()) + h + .07, ep + .08, 0))
        if niv == 0: V.boite('bordure', a, b, ep + .08, (y[0] + h, y[1] + h), (y[0] + h + .07, y[1] + h + .07), 1, True)
    for (a, b, h), y in zip(ctx['cl_seg'], ctx['cl_y']):
        if ici(*((a + b) / 2)):
            if niv == 0: ctx['obst'].append((*a, *b, float(np.mean(y)) + h, .06, 1))
            grille(V, a, b, y[0], y[1], h, niv, 'grille', .045)
def lisse(p, y, fixe=None, R_=5.):
    """altitudes le long d'une ligne sans dents de scie : un creux de moins de 10 m n'existe pas (le relief mord dans le vide au bord d'un quai) ; la pente de la ligne est gardée"""
    n = len(p); y = np.asarray(y, float)
    if n < 3: return y
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; d = np.polyval(np.polyfit(s, y, 1), s) if s[-1] > .1 else y.mean(); r = y - d; w = np.abs(s[:, None] - s[None]) <= R_; di = np.where(w, r[None], -9e9).max(1); z = np.where(w, di[None], 9e9).min(1); z = np.maximum(z, r)
    if n > 4: q = z.copy(); q[1:-1] = .25 * z[:-2] + .5 * z[1:-1] + .25 * z[2:]; z = q
    z = z + d; return z if fixe is None else np.where(fixe, y, z)
def niveaux(clo, T, tm, D=None):
    """pied de chaque clôture, (début, fin) : le côté haut quand elle borde un vide (quai, mur, trémie), puis lissé le long de la ligne ; près des marches, le sol lui-même"""
    o, i = [], 0
    while i < len(clo):
        j = i
        while j + 1 < len(clo) and np.hypot(*(clo[j + 1][0] - clo[j][1])) < .05: j += 1
        p = np.array([clo[i][0]] + [q[1] for q in clo[i:j + 1]], float); t = np.gradient(p, axis=0); t /= np.maximum(np.hypot(*t.T), 1e-6)[:, None]; m = np.stack([-t[:, 1], t[:, 0]], 1); y = T.h(p[:, 0], p[:, 1]) + T.k(p[:, 0], p[:, 1]); c = [(T.h1(*(p + m * 1.4 * g).T) + T.h1(*(p + m * 2. * g).T)) / 2 + T.k(*(p + m * 1.4 * g).T) for g in (1, -1)]
        y = np.where(np.abs(c[0] - c[1]) > .35, np.maximum(*c), y); fixe = np.zeros(len(p), bool)
        if tm is not None: fixe[np.unique(tm.query(shapely.points(p), 'dwithin', .9)[0])] = True
        if D is not None and part(p, D) > .6 and long_du_pont(p, D): y = T.tablier(p[:, 0], p[:, 1]) + .14; fixe[:] = False      # garde-corps d'un pont sans modèle : sur le tablier, pas sur l'eau
        y = lisse(p, y, fixe); o += [(float(y[k]), float(y[k + 1])) for k in range(len(p) - 1)]; i = j + 1
    return o
@functools.lru_cache(1)
def ponts_modeles():
    """emprise des ponts et passerelles qui ont leur modèle (équipe MONUMENTS) : ils portent leurs propres garde-corps"""
    f = RAC + '/public/ville/monuments/emprises.json'; o = []
    if os.path.exists(f):
        for q in json.load(open(f)):
            if q.get('genre') == 'pont': o += [Polygon(c).buffer(0) for c in [q.get('polygone') or [], *(q.get('autres') or [])] if len(c) > 2]
    g = U(o).buffer(.9) if o else Polygon(); shapely.prepare(g); return g
def long_du_pont(p, D):
    """la clôture suit-elle le pont (garde-corps), ou passe-t-elle dessous ?"""
    g = max(polys(D), key=lambda g: LineString(p).intersection(g).length); r = np.asarray(g.minimum_rotated_rectangle.exterior.coords)[:3]; u, w = r[1] - r[0], r[2] - r[1]; u = u if np.hypot(*u) > np.hypot(*w) else w; d = p[-1] - p[0]; return abs(u @ d) > .88 * np.hypot(*u) * max(np.hypot(*d), 1e-6)
def part(c, g):
    """part d'une ligne qui est dans une surface"""
    if g.is_empty: return 0.
    l = LineString(c[:, :2]); q = shapely.get_coordinates(shapely.line_interpolate_point(l, np.linspace(0, l.length, max(3, int(l.length))))); return float(shapely.contains_xy(g, *q.T).mean())
def clotures(P):
    """lignes de clôture et de garde-corps du plan, par segments : (a, b, hauteur)"""
    o = []; Bb = STRtree(np.array(lignes(P['B'].boundary), object)); R = P['R']; Rb = STRtree(polys(R)) if not R.is_empty else None; esc = STRtree(P['marches']) if P['marches'] else None
    for c in P['clotures']:
        if len(c) < 2 or part(c, ponts_modeles()) > .6: continue
        g = shapely.simplify(LineString(c[:, :2]), .05); q = np.asarray(seg(g, 3.).coords)[:, :2]
        if g.length < .8: continue
        for a, b in zip(q[:-1], q[1:]):
            m = Point((a + b) / 2)
            if np.hypot(*(b - a)) < .2 or len(Bb.query(m, 'dwithin', .45)): continue
            pub = Rb is not None and len(Rb.query(m, 'dwithin', 9)); o.append((a, b, 1.0 if pub or esc is not None and len(esc.query(m, 'dwithin', 4)) else 1.5))
    return o
# ---------- nappe : sommets du sol ----------
def pose_photo(q):
    """sens de pose des dalles d'une place, lu sur la photo de 2023 (direction des joints, au soleil) ; à défaut, plus grande direction du contour. Angle en degrés, perpendiculaire aux rangs"""
    b = q.bounds; ins = q.buffer(-1.5); z4 = z2 = 0j; n = 0.; k = 0; pas = max(8., math.sqrt(q.area / 9)); shapely.prepare(ins)
    for x, z in ((x, z) for x in np.arange(b[0] + pas / 2, b[2], pas) for z in np.arange(b[1] + pas / 2, b[3], pas)):
        if k >= 14: break
        if not shapely.contains_xy(ins, x, z): continue
        im = ortho5.vue(x - 5, z - 5, x + 5, z + 5, .05, False).astype(np.float32).mean(2); med = float(np.median(im))
        if med < 92: continue
        m = np.zeros(im.shape, np.uint8)
        for p in polys(shapely.clip_by_rect(ins, x - 5, z - 5, x + 5, z + 5)): cv2.fillPoly(m, [np.round((np.asarray(p.exterior.coords)[:, :2] - [x - 5, z - 5]) / .05).astype(np.int32)], 1)
        sol = cv2.erode(((np.abs(im - med) < .22 * med) & (m > 0)).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        if sol.mean() < .25: continue
        h = np.clip(cv2.GaussianBlur(im, (0, 0), .8) - cv2.GaussianBlur(im, (0, 0), 4), -9, 9); gx, gy = cv2.Sobel(h, cv2.CV_32F, 1, 0), cv2.Sobel(h, cv2.CV_32F, 0, 1); e = (gx * gx + gy * gy) * sol; t = np.arctan2(gy, gx); z4 += (e * np.exp(4j * t)).sum(); z2 += (e * np.exp(2j * t)).sum(); n += float(e.sum()); k += 1
    if k > 1 and abs(z4) > .10 * n:
        a, g = np.angle(z4) / 4, np.angle(z2) / 2; return math.degrees((a + (math.pi / 2 if abs((a - g + math.pi / 2) % math.pi - math.pi / 2) > math.pi / 4 else 0)) % math.pi)
    e = np.diff(np.asarray(q.exterior.coords)[:, :2], axis=0); return math.degrees((np.angle((np.hypot(*e.T) * np.exp(2j * np.arctan2(e[:, 1], e[:, 0]))).sum()) / 2) % math.pi)
def poses(P):
    L = [q for c, m, t, g in P['classes'] if c in ('place', 'place2') and IM.get(m, 0) in MOTIF for q in polys(g) if q.area >= 90]; return (STRtree(L), np.array([int(round(pose_photo(q) / 180 * 240)) % 240 for q in L])) if L else None
CREUX = .35                                                               # le fond d'un bassin est sous son bord
def orientation(P):
    """angle de pose des pavés : arêtes propres pour les petites faces, axe de la voie la plus proche ailleurs"""
    A = [LineString([a, b]) for v in P['voies'] for a, b in zip(v['P'][:-1], v['P'][1:])]
    for p, k, A_ in pickle.load(open(f"{SRC}osm_{P['I']}_{P['J']}.pkl", 'rb')):
        if k == 'L' and p.get('highway') in ('pedestrian', 'footway', 'living_street'): A += [LineString([a, b]) for a, b in zip(A_[0][:-1], A_[0][1:]) if np.hypot(*(b - a)) > 1.5]
    if not A: return None, None
    return STRtree(A), np.array([math.atan2(q.coords[1][1] - q.coords[0][1], q.coords[1][0] - q.coords[0][0]) for q in A])
def nappe(t, Z, ch, ht, niv, ctx):
    P, tri, kind, cls, cl = t['P'], t['tri'], t['kind'], t['cls'], t['cl']; g = kind < 2; T_, k_, c_ = tri[g], kind[g], cls[g]
    if not len(T_): return None
    mc = np.array([IM.get(q[1], 0) for q in cl]); tc = np.array([q[2] for q in cl]); noms = np.array([q[0] for q in cl]); bas = np.array([q[0] == 'bassin' for q in cl]); ac = np.full(len(cl), -1)
    if niv == 0:                                                             # orientation du motif : direction dominante du contour pour les petites faces simples
        for i, q in enumerate(cl):
            if mc[i] in MOTIF and q[0] in ('bande', 'bordure', 'place', 'pieton') and len(q[3].geoms) == 1 and q[3].area < 90:
                e = np.diff(np.asarray(q[3].geoms[0].exterior.coords)[:, :2], axis=0); l = np.hypot(*e.T); a = np.arctan2(e[:, 1], e[:, 0]) * 2; v = (l * np.exp(1j * a)).sum(); ac[i] = int(round((np.angle(v) / 2 % np.pi) / np.pi * 60)) % 60 * 4
    an = np.maximum(ac[c_], 0); f = np.isin(mc[c_], list(MOTIF)) & (ac[c_] < 0)
    if niv == 0 and f.any() and ctx['poses'] is not None:                    # places : un seul sens de pose, celui de la photo
        w_ = np.where(f)[0]; i, j = ctx['poses'][0].query(shapely.points(P[T_[f]].mean(1)), predicate='intersects'); an[w_[i]] = ctx['poses'][1][j]; f[w_[i]] = False
    if niv == 0 and f.any() and ctx['axes'][0] is not None: q = ctx['axes'][0].nearest(shapely.points(P[T_[f]].mean(1))); an[f] = np.round((ctx['axes'][1][q] % np.pi) / np.pi * 60).astype(int) % 60 * 4
    dy = bas[c_]; cle = T_ + len(P) * (k_[:, None] + 2 * (dy[:, None] + 2 * (an[:, None] + 256 * (mc[c_][:, None] + 32 * tc[c_][:, None].astype(np.int64))))); u, inv = np.unique(cle, return_inverse=True); inv = inv.reshape(-1, 3); iv = u % len(P); r = u // len(P); kv = r % 2; dv = (r // 2) % 2; av = (r // 4) % 256; mv = (r // 1024) % 32; tv = r // 32768
    pos = np.stack([P[iv, 0], Z[iv, kv] - dv * CREUX, P[iv, 1]], 1); nr = np.cross(pos[inv[:, 1]] - pos[inv[:, 0]], pos[inv[:, 2]] - pos[inv[:, 0]]); N2 = np.zeros((len(P) * 2, 3)); [np.add.at(N2, T_[:, k] + len(P) * k_, nr) for k in range(3)]; N = N2[iv + len(P) * kv]; N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; N[N[:, 1] < .2] = [0, 1, 0]
    om = np.full(len(iv), 1.); om[(kv == 0) & ch[iv] & ht[iv]] = .93
    if ctx['bati'] is not None: i, d = ctx['bati'].query_nearest(shapely.points(P[iv]), max_distance=.35, return_distance=True, all_matches=False); om[i[0]] = .84
    hz = np.stack([Z[T_[:, k], k_] for k in range(3)], 1); return dict(pos=pos, N=N, om=om, an=av, mat=mv, tei=tv, tri=inv, P=P[T_], hz=hz, route=k_ == 0, dur=~dy)
def a_plat(T2, TY, L, tol=.009):
    """décalques posés d'un seul rectangle dans le plan du triangle qui porte leur centre, quand le sol y est plan (les très petits toujours) : (même sortie que pose(), pris ou non)"""
    p = np.array([m[0] for m in L]); u = np.array([m[1] for m in L]); n = len(L); q = np.concatenate([p.mean(1)[:, None], p], 1); tr = np.full((n, 5), -1); i, j = STRtree(shapely.polygons(T2)).query(shapely.points(q.reshape(-1, 2)), predicate='intersects'); tr.reshape(-1)[i] = j
    a, b, d = T2[:, 0], T2[:, 1] - T2[:, 0], T2[:, 2] - T2[:, 0]; de = b[:, 0] * d[:, 1] - b[:, 1] * d[:, 0]; de = np.where(np.abs(de) > 1e-7, de, 1e-7)
    def plan(k, x): e = x - a[k]; s = (e[..., 0] * d[k, 1] - e[..., 1] * d[k, 0]) / de[k]; t = (b[k, 0] * e[..., 1] - b[k, 1] * e[..., 0]) / de[k]; return TY[k, 0] * (1 - s - t) + TY[k, 1] * s + TY[k, 2] * t
    c = tr[:, 0]; y = np.stack([plan(c, p[:, k]) for k in range(4)], 1); v = np.stack([np.where(tr[:, k + 1] >= 0, plan(tr[:, k + 1], p[:, k]), np.nan) for k in range(4)], 1); petit = np.array([m[4] < .05 for m in L]); ok = (c >= 0) & (petit | (np.nan_to_num(np.abs(y - v), nan=9.).max(1) < tol))
    r = np.concatenate([p[..., :1], y[..., None], p[..., 1:], u, np.broadcast_to(np.arange(n)[:, None, None], (n, 4, 1)).astype(float)], 2)[ok]; return r[:, [0, 1, 2, 0, 2, 3]].reshape(-1, 6), ok
def fabrique(P, T, cl, clp, seuls, M, x0, z0, niv, ctx):
    t = tuile(T, cl, x0, z0, niv); V = Tampon(); V.bo = []
    if t is None or not len(t['tri']): return None
    Z, ch, ht = assemble(T, t, niv, V, ctx); NA = [nappe(t, Z, ch, ht, niv, ctx)]; dressees(P, T, seuls, x0, z0, niv, V, ctx); tr_ = souterrains.pose(ctx['tunnels'], x0, z0, V) if ctx.get('tunnels') else []; tp = tuile(T, clp, x0, z0, niv, True) if clp else None; NA.append(nappe(tp, *assemble(T, tp, niv, V, ctx), niv, ctx) if tp is not None and len(tp['tri']) else None); ok = [q for q in NA if q is not None]
    if not ok: return None
    dec = np.cumsum([0] + [len(q['pos']) for q in ok]); pos, N, om, an, mat, tei = [np.concatenate([q[k] for q in ok]) for k in ('pos', 'N', 'om', 'an', 'mat', 'tei')]; tri = np.concatenate([q['tri'] + d for q, d in zip(ok, dec)]); tri = tri[np.argsort(morton(pos[tri][:, :, [0, 2]].mean(1), x0, z0), kind='stable')]
    vp, vu, vn, vo, gv = [], [], [], [], []; nn = 0
    for m, L in V.d.items():
        a = [np.concatenate([q[k].reshape(-1, q[k].shape[-1]) if k < 3 else q[k].reshape(-1) for q in L]) for k in range(4)]; k = np.repeat(np.linalg.norm(np.cross(a[0][1::3] - a[0][::3], a[0][2::3] - a[0][::3]), axis=1) > 1e-6, 3) & np.repeat(np.isfinite(a[0]).reshape(-1, 9).all(1), 3); a = [q[k] for q in a]
        if len(a[0]): vp.append(a[0]); vu.append(a[1]); vn.append(a[2]); vo.append(a[3]); gv.append([m, nn, len(a[0])]); nn += len(a[0])
    if nn: vp, vu, vn, vo = map(np.concatenate, (vp, vu, vn, vo)); r32 = lambda c: (c - np.floor(c.min(1, keepdims=True) / 32) * 32).reshape(-1); vu = np.stack([r32(vu[:, 0].reshape(-1, 3)), r32(vu[:, 1].reshape(-1, 3))], 1)
    y0 = min(pos[:, 1].min(), vp[:, 1].min() if nn else 1e9) - .5; y1 = max(pos[:, 1].max(), vp[:, 1].max() if nn else -1e9) + .5; ys = max((y1 - y0) / 65535, [.003, .01][niv]); pas = [2, 6][niv]; Q = lambda p: np.round(quant(p, x0, z0, y0, ys) / [pas, 1, pas]).astype(np.uint16); I_, o = ordre(tri.reshape(-1), len(pos)); d = dict(y0=round(float(y0), 4), ys=float(ys), p=pas, nv=len(o), ni=len(I_)); blob = plans(Q(pos[o]))
    aux = np.stack([(np.round(N[:, 0] * 31).astype(np.int8) * 4).view(np.uint8), (np.round(N[:, 2] * 31).astype(np.int8) * 4).view(np.uint8), np.round(om * 100).astype(np.uint8), an.astype(np.uint8), mat.astype(np.uint8), tei.astype(np.uint8)], 1); blob += cale(aux[o].T.tobytes()) + plansi(I_)
    if nn:
        r = np.concatenate([Q(vp), np.round(np.clip(vu, 0, 63.9) * [256, 64][niv]).astype(np.uint16)], 1); a = np.concatenate([(np.round(vn * 31).astype(np.int8) * 4).view(np.uint8), (np.round(vo * 50).clip(0, 63) * 4).astype(np.uint8)[:, None]], 1); d['u'] = [256, 64][niv]; full = np.concatenate([r.view(np.uint8).reshape(nn, -1), a], 1); u, ix, gv2 = [], [], []; bas = ni = 0
        for m, s, c in gv: uu, i2 = np.unique(full[s:s + c].copy().view(np.dtype((np.void, full.shape[1]))).ravel(), return_inverse=True); i2, oo = ordre(i2.reshape(-1), len(uu)); u.append(uu.view(np.uint8).reshape(-1, full.shape[1])[oo]); ix.append(i2 + bas); bas += len(uu); gv2.append([m, ni, c]); ni += c
        u = np.concatenate(u); ix = np.concatenate(ix); d.update(vv=len(u), vi=len(ix), vg=gv2); blob += plans(u[:, :10].copy().view(np.uint16).reshape(-1, 5)) + cale(u[:, 10:14].T.tobytes()) + plansi(ix)
    if V.bo:
        q = np.concatenate(V.bo); d['bo'] = [len(b) for b in V.bo]; blob += plans(np.concatenate([Q(q[:, :3]), np.clip(np.round((q[:, 3:] - y0) / ys), 0, 65535).astype(np.uint16)], 1))
    dm = []
    for nom in ('peinture', 'decalque') if niv == 0 else ('peinture',):     # marquages et décalques épousent les triangles du sol
        L_ = M[nom].get((int(round((x0 - X0) / 128)), int(round((z0 - Z0) / 128))), []); rs = []
        if niv and nom == 'peinture': L_ = [m for m in L_ if m[4] > .45]
        for sp, q in enumerate(NA):
            l = [m for m in L_ if m[3] == bool(sp)] if len(ok) > 1 else ([] if q is None else L_)
            if q is None or not l: continue
            f = q['dur']; pt = nom == 'decalque' and [m for m in l if m[4] < 1.3]; r2 = None
            if pt: r2, ok_ = a_plat(q['P'][f], q['hz'][f], pt); l = [m for m in l if m[4] >= 1.3] + [m for m, k_ in zip(pt, ok_) if not k_]
            r = pose(q['P'][f], q['hz'][f], [(m[0], m[1]) for m in l], x0, z0)
            if pt: r2[:, 5] += len(l); r = np.concatenate([r, r2]); l = l + pt
            if not len(r): continue
            r[:, 5] = np.array([m[2] for m in l])[r[:, 5].astype(int)]; r = r.reshape(-1, 3, 6); r = r[np.isfinite(r).all((1, 2))]; ab, ac = r[:, 1] - r[:, 0], r[:, 2] - r[:, 0]; ny = ab[:, 2] * ac[:, 0] - ab[:, 0] * ac[:, 2]; k = np.abs(ny) > 1e-5; r, ny = r[k], ny[k]; r[ny < 0] = r[ny < 0][:, [0, 2, 1]]; rs.append(r.reshape(-1, 6))
        if not rs: continue
        r = np.concatenate(rs); q = np.empty((len(r), 6), np.uint16); q[:, :3] = Q(r[:, :3]); q[:, 3:5] = 0 if nom == 'peinture' else np.round(np.clip(r[:, 3:5], 0, 1) * 4096); q[:, 5] = r[:, 5]; uu, i2 = np.unique(q.copy().view(np.dtype((np.void, 12))).ravel(), return_inverse=True); i2, oo = ordre(i2.reshape(-1), len(uu)); uu = uu.view(np.uint16).reshape(-1, 6)[oo]; dm.append([nom, len(uu), len(i2)]); blob += plans(uu) + plansi(i2)
    if dm: d['m'] = dm
    if tr_: d['tr'] = tr_
    return d, blob
# ---------- marquages et décalques ----------
AT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'atlas.json')))
def c565(r, g=None, b=None): g = r if g is None else g; b = r if b is None else b; return (int(round(r * 31)) << 11) | (int(round(g * 63)) << 5) | int(round(b * 31))
COUL = [c565(1), c565(1, .70, .08), c565(.18, .34, .72), c565(.52, .20, .13)]
@functools.lru_cache(None)
def contenu(nom):
    """boîte du dessin dans sa case de l'atlas (x, y, l, h en points)"""
    from PIL import Image
    x, y, w, h = AT[nom]; m = np.asarray(Image.open(RAC + '/public/assets/rues/decalques.webp').convert('RGBA'))[y:y + h, x:x + w, 3] > 76; ys, xs = np.where(m); return int(xs.min()), int(ys.min()), int(np.ptp(xs)) + 1, int(np.ptp(ys)) + 1
def marques(P, T):
    import mapbox_earcut as ec
    I, J = P['I'], P['J']; x0, z0 = X0 + I * C, Z0 + J * C; M = {'peinture': collections.defaultdict(list), 'decalque': collections.defaultdict(list)}; n = collections.Counter(); D = U([g for *_, g in P['ponts']]) if P['ponts'] else Polygon(); shapely.prepare(D); vide = D.is_empty
    def met(nom, p, uv, c, aire):
        m = p.mean(0)
        if not (x0 <= m[0] < x0 + C and z0 <= m[1] < z0 + C): return
        M[nom][(int((m[0] - X0) // 128), int((m[1] - Z0) // 128))].append((p, uv, c, not vide and bool(shapely.contains_xy(D, *m)), aire)); n[nom] += 1
    def rect(o, a, l, w, c):
        t = np.array([math.cos(a), math.sin(a)]); k = np.array([-t[1], t[0]]); o = np.asarray(o, float); p = np.array([o - t * l / 2 - k * w / 2, o + t * l / 2 - k * w / 2, o + t * l / 2 + k * w / 2, o - t * l / 2 + k * w / 2]); met('peinture', p, p.copy(), c, l * w)
    def dec(nom, o, t, lo, la, teinte=1.):
        """haut de l'image vers t"""
        x, y, w, h = AT[nom]; t = np.asarray(t, float); t = t / (np.hypot(*t) or 1); k = np.array([-t[1], t[0]]); o = np.asarray(o, float); met('decalque', np.array([o + t * lo / 2 - k * la / 2, o + t * lo / 2 + k * la / 2, o - t * lo / 2 + k * la / 2, o - t * lo / 2 - k * la / 2]), np.array([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) / 2048, c565(teinte), lo * la)
    f = f'{EQ}peinture/{I}_{J}.pkl'
    if os.path.exists(f):
        q = pickle.load(open(f, 'rb'))
        Lb = np.array([LineString(c) for g in lignes(P['R'].boundary) for c in np.array_split(np.asarray(g.coords)[:, :2], max(1, len(g.coords) // 6)) if len(c) > 1], object); Tb_ = STRtree(Lb) if len(Lb) else None
        def bordure_claire(x, z, a, l):
            """reflet d'une bordure de granit pris pour un trait de peinture : posé sur l'arête du trottoir et dans son sens"""
            if Tb_ is None or l > 2.6: return False
            for i in Tb_.query(Point(x, z), 'dwithin', .30):
                g = Lb[int(i)]; s_ = g.project(Point(x, z)); a_, b_ = g.interpolate(max(s_ - .4, 0)), g.interpolate(min(s_ + .4, g.length)); t_ = np.array([b_.x - a_.x, b_.y - a_.y]); t_ /= np.hypot(*t_) or 1
                if abs(t_ @ [math.cos(a), math.sin(a)]) > .88: return True
            return False
        for x, z, a, l, w, c, net in q['r']:
            if not bordure_claire(x, z, a, l): rect((x, z), a, l, w, COUL[int(c)])
        for c, tr, k, net in q['p']:
            fo = Polygon(c); ep = 2 * fo.area / max(fo.length, .01); sol_ = fo.area / max(fo.convex_hull.area, 1e-6)      # tache déchiquetée (pierre de bordure, reflet, symbole à demi caché) : mieux vaut rien ; on garde les formes pleines et nettes et les traits fins
            if not (sol_ > .82 and fo.area > .12 and net > 1.25 or ep < .17 and net > 1.35 and fo.length > 2.4): continue
            v = np.concatenate([c, *tr]); r = np.cumsum([len(c)] + [len(t) for t in tr]).astype(np.uint32)
            for t in ec.triangulate_float64(v, r).reshape(-1, 3): met('peinture', v[t], v[t].copy(), COUL[k], Polygon(c).area)
        for nom, x, z, t, lo, la, v in q.get('s', []):                        # symboles reconnus : dessin net de l'atlas, à la taille mesurée
            x0_, y0_, w_, h_ = contenu(nom); _, _, W, H = AT[nom]; t = np.asarray(t, float); k = np.array([-t[1], t[0]]); Lo, La = lo * H / h_, la * W / w_; o = np.array([x, z]) - k * ((x0_ + w_ / 2) / W - .5) * La + t * ((y0_ + h_ / 2) / H - .5) * Lo; dec(nom, o, t, Lo, La, .97); n['symbole'] += 1
    else: q = {'autos': []}
    # plaques, avaloirs, regards, bouches à clé : à leur vraie place, à leur vraie taille
    d = np.load(f'{SRC}pcrs_{I}_{J}.npz'); R = [str(r) for r in d['reseaux']]; pris = []
    if 'rail_c' in d.files:                                                  # rails du tramway et du train, chacun levé au plan à 10 cm : un trait d'acier ; traverses là où le sol est du ballast
        c, o = d['rail_c'], d['rail_o']; RL = [shapely.simplify(LineString(c[o[i]:o[i + 1], :2].astype(float)), .015) for i in range(len(o) - 1) if o[i + 1] - o[i] > 1]; RL = [g for g in RL if g.length > .3]
        for g in RL:
            lr = np.asarray(seg(g, 4.).coords)[:, :2]
            for p0, p1 in zip(lr[:-1], lr[1:]):
                l = float(np.hypot(*(p1 - p0)))
                if l > .04: rect((p0 + p1) / 2, math.atan2(p1[1] - p0[1], p1[0] - p0[0]), l + .04, .075, c565(.27, .27, .28)); n['rail'] += 1
        Ba = U([g for c_, m_, t_, g in P['classes'] if c_ == 'voie_ferree'])
        if RL and not Ba.is_empty:
            shapely.prepare(Ba); Tr_ = STRtree(RL); pas_ = .6 if sum(g.length for g in RL) < 6000 else 1.2
            for k_, g in enumerate(RL):
                if not g.intersects(Ba): continue
                for s_ in np.arange(pas_ / 2, g.length, pas_):
                    e_, f_ = g.interpolate(max(s_ - .3, 0)), g.interpolate(min(s_ + .3, g.length)); t_ = np.array([f_.x - e_.x, f_.y - e_.y]); t_ /= np.hypot(*t_) or 1; m_ = np.array([(e_.x + f_.x) / 2, (e_.y + f_.y) / 2]); n_ = np.array([-t_[1], t_[0]]); v_ = Point(m_ + n_ * 1.5)
                    if len(Tr_.query(v_, 'dwithin', .16)) and shapely.contains_xy(Ba, *(m_ + n_ * .75)): rect(m_ + n_ * .75, math.atan2(n_[1], n_[0]), 2.5, .24, c565(.33, .31, .28)); n['traverse'] += 1
    if 'affe_c' in d.files:
        c, o, a = d['affe_c'], d['affe_o'], d['affe_a']
        for i in range(len(a)):
            p = c[o[i]:o[i + 1], :2]; (cx, cz), (w, h), an = cv2.minAreaRect((p - p[0]).astype(np.float32)); cx += p[0, 0]; cz += p[0, 1]; nat, res = a[i] // 64, R[a[i] % 64]; an = math.radians(an)
            if w < h: w, h, an = h, w, an + math.pi / 2
            if w > 3.2 or h < .08: continue
            te = .72 + .24 * H_(round(cx, 1), round(cz, 1)); t = (math.cos(an), math.sin(an)); k = (-t[1], t[0])
            if nat == 1: dec('avaloir' if w < 1.7 * h else 'grille', (cx, cz), k, h, w, te); n['avaloir'] += 1
            elif nat == 3:
                if w < .34: dec('plaque4', (cx, cz), t, w, w, te)
                elif res.startswith('ASSA') or res in ('AEP', '00', 'GAZ'): dec('plaque%d' % (1 + int(H_(cx, 2) * 3.99)), (cx, cz), t, min(w, .86), min(w, .86), te)
                else: m = max(1, int(round(w / max(h * 1.2, .5)))); [dec('tampon', (cx + t[0] * w * ((j + .5) / m - .5), cz + t[1] * w * ((j + .5) / m - .5)), k, h, w / m, te) for j in range(m)]
                n['regard'] += 1; pris.append((cx, cz))
    if 'affp' in d.files:
        for (x, z, y), a in zip(d['affp'], d['affp_a']):
            if a // 64 == 4: u = H_(round(float(x), 1)); dec('plaque4' if u < .6 else 'plaque1', (x, z), (math.cos(6 * u), math.sin(6 * u)), .17, .17, .8); n['bouche à clé'] += 1
    # usure : fissures bouchées, taches sous les places, gommes, feuilles au pied des arbres
    R_ = P['R']; shapely.prepare(R_)
    for x, z, l, w, a, cf, g in q['autos']:
        if H_(round(x, 1), 4) < .5 and l < 6: dec('tache%d' % (1 + int(H_(x, 5) * 2.99)), (x + .5 * (H_(z, 1) - .5), z + .5 * (H_(x, 7) - .5)), (math.cos(a), math.sin(a)), 1.7, 1.3)
    for v in P['voies']:
        if v['t'] > 6 or v['mat'] not in ('enrobe', None): continue
        L, s = v['st'][-1], 6 + 20 * H_(v['P'][0][0], 1); w = v['w']['left'] + v['w']['right']
        while s < L - 3:
            u = H_(round(s, 1), round(v['P'][0][0], 1)); k = min(int(s), len(v['st']) - 1); o = v['XZ'][k]; N = v['N'][k]; t = np.array([N[1], -N[0]])
            if u < .38: dec('fissure%d' % (1 + int(u * 97) % 3), o + N * (u / .38 - .5) * w[k] * .8, N if u < .24 else t, .45, 2.6 + 3 * H_(s, 1), .9)
            s += 14 + 26 * H_(round(s, 1), 3)
    for c, m, t, g in P['classes']:
        if c not in ('trottoir', 'pieton', 'place') or m in ('gore', 'gravier', 'herbe', 'terre', 'sous_bois'): continue
        for z_ in polys(g):
            k = int(z_.area / 110)
            if k < 1: continue
            r = np.random.default_rng(int(abs(z_.bounds[0] * 7 + z_.bounds[1] * 13)) + 1); b = z_.bounds; pt = np.stack([r.uniform(b[0], b[2], k * 5), r.uniform(b[1], b[3], k * 5)], 1); zz = z_.buffer(-.7); pt = pt[shapely.contains_xy(zz, *pt.T)][:k] if not zz.is_empty else pt[:0]
            for x, z in pt[::3]: a = r.uniform(0, 6.28); dec('tache%d' % r.integers(1, 4), (x, z), (math.cos(a), math.sin(a)), 1.5, 1.5, .9)
    podotactiles(P, R_, dec)
    return M, n
def podotactiles(P, R, dec):
    """dalles à plots au débouché de chaque traversée d'OpenStreetMap, le long de la bordure"""
    if R.is_empty: return
    Rb = R.boundary; vus = []
    for p, k, A in pickle.load(open(f"{SRC}osm_{P['I']}_{P['J']}.pkl", 'rb')):
        if k != 'L' or p.get('footway') != 'crossing' or len(A[0]) < 2 or p.get('crossing') == 'unmarked': continue
        x = LineString(A[0]).intersection(Rb)
        for q in getattr(x, 'geoms', [x]):
            if q.is_empty or q.geom_type != 'Point' or any((q.x - a) ** 2 + (q.y - b) ** 2 < 6 for a, b in vus): continue
            vus.append((q.x, q.y)); s = Rb.project(q); a, b = Rb.interpolate(max(s - 1.4, 0)), Rb.interpolate(s + 1.4); t = np.array([b.x - a.x, b.y - a.y]); l = np.hypot(*t)
            if l < 2.2: continue
            t /= l; n = np.array([-t[1], t[0]]); o = np.array([q.x, q.y]); n = -n if shapely.contains_xy(R, *(o + n * .6)) else n
            for d in np.arange(-1.5, 1.6, .6): c = o + t * d + n * .82; shapely.contains_xy(R, *c) or dec('podotactile', c, n, .6, .6, .95)
def ctx_arbres(P):
    d = np.load(f"{SRC}pcrs_{P['I']}_{P['J']}.npz"); a = [d['arbre'][:, :2]] if 'arbre' in d.files else []; c = pickle.load(open(f"{SRC}couches_{P['I']}_{P['J']}.pkl", 'rb')); a.append(np.array([A[0][0] for p, k, A in c.get('arbres', []) if p.get('genre') != 'Souche']).reshape(-1, 2)); a = np.concatenate(a); return a if len(a) < 2 else a[np.unique(np.round(a / 1.5).astype(int), axis=0, return_index=True)[1]]
# ---------- carte de teinte et de creux : 1 m par pixel, un secteur ----------
def carte(P, T):
    """RVB : écart à la couleur moyenne de la matière lu sur la photo (128 = aucun, 0 = moitié, 255 = double) ; alpha : profondeur des creux où l'eau reste (255 = 5 cm)"""
    import ortho5
    from plan import reflet, reflet_ombre
    I, J = P['I'], P['J']; x0, z0 = X0 + I * C, Z0 + J * C; m = 8; n = C + 2 * m; f = 5; im = ortho5.vue(x0 - m, z0 - m, x0 + C + m, z0 + C + m, 1 / f, False); N = n * f; ref = np.zeros((N, N, 3), np.float32); o = np.array([x0 - m + .5 / f, z0 - m + .5 / f])
    for c, mt, t, g in P['classes']:
        if c in ('eau', 'bassin', 'mur') or mt in ('herbe', 'sous_bois'): continue
        for q in polys(g): cv2.fillPoly(ref, [np.round((np.asarray(r.coords)[:, :2] - o) * f * 16).astype(np.int32) for r in [q.exterior, *q.interiors]], tuple(float(v) for v in P['palette'][t]), cv2.LINE_8, 4)
    b = im.astype(np.float32); L = b @ np.array([.11, .59, .30], np.float32); ex = 2 * b[..., 1] - b[..., 0] - b[..., 2]; veg = cv2.dilate(((ex > 11) & (ex > .08 * L)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0; ombre = (b[..., 0] > 1.06 * b[..., 2]) & (L < 95) | (L < 46); bord = cv2.dilate(cv2.Canny((ombre * 255).astype(np.uint8), 50, 100), np.ones((5, 5), np.uint8)) > 0; ok = (ref[..., 0] > 0) & (L > 2) & ~veg & ~bord; au = np.zeros((N, N), np.uint8)
    fp = f'{EQ}peinture/{I}_{J}.pkl'
    if os.path.exists(fp):
        for x, z, l, w, a, cf, g in pickle.load(open(fp, 'rb'))['autos']: cv2.fillConvexPoly(au, np.round(cv2.boxPoints((((x - o[0]) * f, (z - o[1]) * f), ((l + .8) * f, (w + .8) * f), math.degrees(a)))).astype(np.int32), 1)
    ok &= au == 0; rvb = b[..., ::-1]; r = np.where(ombre[..., None], .125 * (rvb / np.asarray(P['refo'], np.float32)) ** 2.2, .125 * (rvb / 120.) ** 2.2) / np.maximum(ref, 1e-3); lg = np.log2(np.clip(r, .2, 5)); ok &= np.abs(lg.mean(2)) < 1.25; lum = lg.mean(2, keepdims=True); ok &= np.abs(lg - lum).max(2) < .6; lg = lum + np.clip(lg - lum, -.30, .30)      # une couleur très différente : store, parasol, terrasse, passant
    # médiane large par type d'éclairement : on ne garde que les écarts locaux à l'ombre, et l'écart vrai au soleil
    w = ok.astype(np.float32); s = 151; mo = lambda k: (cv2.blur(lg * k[..., None], (s, s)) / np.maximum(cv2.blur(k, (s, s)), 1e-3)[..., None]); lg = np.where(ombre[..., None], (lg - mo(w * ombre)) * .7, lg); pq = cv2.GaussianBlur(w, (0, 0), 1.2); lg = np.clip(lg, -1, 1)
    A = lambda a: cv2.resize(a, (n, n), interpolation=cv2.INTER_AREA); v, k = A(lg * w[..., None]), A(w); out = np.zeros((n, n, 3), np.float32); fait = np.zeros((n, n), np.float32)
    for sg in (0, 1.2, 3, 8):                                                # trous comblés par le voisinage, de plus en plus large
        vs, ks = (v, k) if sg == 0 else (cv2.GaussianBlur(v, (0, 0), sg), cv2.GaussianBlur(k, (0, 0), sg)); q = np.clip(ks / (.5 if sg == 0 else .15), 0, 1) * (1 - fait); out += (vs / np.maximum(ks, 1e-3)[..., None]) * q[..., None]; fait += q
    out = np.clip(out * .85, -.95, .95)
    # creux : comblement du relief de la chaussée et des places
    gx, gz = np.meshgrid(np.arange(x0 - m, x0 + C + m) + .5, np.arange(z0 - m, z0 + C + m) + .5); h = (T.h(gx.ravel(), gz.ravel())).reshape(n, n); h = cv2.GaussianBlur(h, (0, 0), 1.0); from skimage.morphology import reconstruction
    sd = np.full_like(h, h.max()); sd[0], sd[-1], sd[:, 0], sd[:, -1] = h[0], h[-1], h[:, 0], h[:, -1]; p = np.clip((reconstruction(sd, h, method='erosion') - h) / .05, 0, 1); q = np.dstack([np.clip(np.round(128 + out * 127), 0, 255), np.clip(np.round(p * 255), 1, 255)]).astype(np.uint8)[m:-m, m:-m]
    # feuilles mortes : sous les arbres, en paquets, retenues par les bordures, les murs et les caniveaux, balayées au milieu des rues
    A_ = ctx_arbres(P); fe = np.zeros((n, n), np.float32)
    for x, z in A_:
        i, j = int(x - x0 + m), int(z - z0 + m); r = 11; i0, i1, j0, j1 = max(0, i - r), min(n, i + r + 1), max(0, j - r), min(n, j + r + 1)
        if i1 > i0 and j1 > j0: a, b = np.meshgrid(np.arange(i0, i1) - i, np.arange(j0, j1) - j); fe[j0:j1, i0:i1] += np.exp(-(a * a + b * b) / 34.) * (.35 + .5 * H_(round(float(x), 1), 9))
    if A_ is not None and len(A_):
        g = np.random.default_rng(I * 97 + J * 13 + 5000); br = lambda k: (lambda a: (a - a.mean()) / max(a.std(), 1e-6))(cv2.GaussianBlur(g.standard_normal((n, n)).astype(np.float32), (0, 0), k)); fe = np.minimum(fe, 1.2) * np.clip(.55 + .55 * br(5) + .35 * br(1.6), 0, 2)
        R_ = raster1(P['R'], x0 - m, z0 - m, n); mur_ = raster1(P['B'], x0 - m, z0 - m, n); d1 = cv2.distanceTransform(1 - R_, cv2.DIST_L2, 3); d2 = cv2.distanceTransform(R_, cv2.DIST_L2, 3); d3 = cv2.distanceTransform(1 - mur_, cv2.DIST_L2, 3); fe *= np.where(R_ > 0, np.where(d2 < 1.6, 1.9, .22), 1.) * np.where((d3 < 1.6) & (mur_ == 0), 1.8, 1.) * np.where((d1 > 0) & (d1 < 1.5), .6, 1.)
    fe = np.clip(np.round(fe * 150), 0, 255).astype(np.uint8)[m:-m, m:-m]
    from PIL import Image; import io
    def webp(a, q): b = io.BytesIO(); Image.fromarray(a).save(b, 'WEBP', quality=q, method=6); return b.getvalue()
    return webp(q[..., :3], 72), webp(q[..., 3], 60), webp(fe, 60)
def raster1(g, x0, z0, n):
    m = np.zeros((n, n), np.uint8)
    for p in polys(g): cv2.fillPoly(m, [np.round((np.asarray(r.coords)[:, :2] - [x0 + .5, z0 + .5]) * 16).astype(np.int32) for r in [p.exterior, *p.interiors]], 1, cv2.LINE_8, 4)
    return m
def matieres(P):
    """carte des matières à 1 m, pour les pas, les impacts et les traces : numéro dans MATS, 16 eau, 17 marches, 255 rien (bâti)"""
    I, J = P['I'], P['J']; x0, z0 = X0 + I * C, Z0 + J * C; m = np.full((C, C), 255, np.uint8); q = lambda r: np.round((np.asarray(r.coords)[:, :2] - [x0 + .5, z0 + .5]) * 16).astype(np.int32)
    for c, mat, t, g in P['classes']:
        v = 16 if c in ('eau', 'bassin') else IM.get(mat, IM['beton'])
        for p in polys(g):
            if not p.interiors: cv2.fillPoly(m, [q(p.exterior)], v, cv2.LINE_8, 4); continue
            b = p.bounds; i0, j0, i1, j1 = max(0, int(b[0] - x0) - 1), max(0, int(b[1] - z0) - 1), min(C, int(b[2] - x0) + 2), min(C, int(b[3] - z0) + 2)
            if i1 <= i0 or j1 <= j0: continue
            k = np.zeros((j1 - j0, i1 - i0), np.uint8); cv2.fillPoly(k, [q(r_) - np.array([i0, j0]) * 16 for r_ in [p.exterior, *p.interiors]], 1, cv2.LINE_8, 4); m[j0:j1, i0:i1][k > 0] = v
    for p in P['marches']: cv2.fillPoly(m, [q(p.exterior)], 17, cv2.LINE_8, 4)
    return m
def murets(P, L):
    """murets, parapets, garde-corps : u16 (n, 6) = x0, z0, x1, z1 (cm depuis le coin), dessus (cm au-dessus de y0), épaisseur (cm) | genre << 14"""
    x0, z0 = X0 + P['I'] * C, Z0 + P['J'] * C
    if not L: return np.zeros((0, 6), np.uint16), 0.
    a = np.array(L, float); y0 = math.floor(a[:, 4].min()); a[:, [0, 2]] -= x0; a[:, [1, 3]] -= z0; o = np.zeros((len(a), 6), np.uint16); o[:, :4] = np.clip(np.round(a[:, :4] * 100), 0, 65535); o[:, 4] = np.clip(np.round((a[:, 4] - y0) * 100), 0, 65535); o[:, 5] = np.clip(np.round(a[:, 5] * 100), 1, 16383).astype(int) | (a[:, 6].astype(int) << 14); return o[np.lexsort((o[:, 0], o[:, 1] // 1600))], y0
def eaux(P):
    """contours de l'eau du secteur, à découper pour la surface animée"""
    o = []
    for c, m, t, g in P['classes']:
        if c not in ('eau', 'bassin'): continue
        for q in polys(shapely.clip_by_rect(g.buffer(1.6 if c == 'eau' else 0, join_style=2), X0 + P['I'] * C, Z0 + P['J'] * C, X0 + P['I'] * C + C, Z0 + P['J'] * C + C)):
            if q.area < 3: continue
            q = shapely.simplify(q, .15 if c == 'eau' else .03); r = lambda c_: [[round(float(a), 2), round(float(b), 2)] for a, b in c_.coords[:-1]]; o.append(dict(type='bassin' if c == 'bassin' else 'saone' if q.representative_point().x < 100 and q.representative_point().y > -1500 or q.representative_point().x < -400 else 'rhone', contour=r(q.exterior), trous=[r(i) for i in q.interiors if Polygon(i).area > 2]))
    return o
def joints(q, nmax=10):
    """force des joints d'un dallage sur la photo (0 : enrobé lisse ; plus de 0,25 : dalles ou pavés nets), None si la surface est à l'ombre"""
    b = q.bounds; ins = q.buffer(-.6); z4 = 0j; n = 0.; k = 0
    if ins.is_empty: return None
    L = [p.representative_point() for p in polys(shapely.intersection(ins, shapely.union_all([box(x, z, x + 6, z + 6) for x in np.arange(b[0], b[2], 12) for z in np.arange(b[1], b[3], 12)]))) if p.area > 4]
    for p in L[::max(1, len(L) // nmax)][:nmax + 4]:
        im = ortho5.vue(p.x - 2.5, p.y - 2.5, p.x + 2.5, p.y + 2.5, .05, False).astype(np.float32).mean(2); m = np.zeros(im.shape, np.uint8)
        for w in polys(shapely.clip_by_rect(ins, p.x - 2.5, p.y - 2.5, p.x + 2.5, p.y + 2.5)): cv2.fillPoly(m, [np.round((np.asarray(w.exterior.coords)[:, :2] - [p.x - 2.5, p.y - 2.5]) / .05).astype(np.int32)], 1)
        if m.sum() < 700: continue
        med = float(np.median(im[m > 0])); so = cv2.erode(((np.abs(im - med) < .2 * med) & (m > 0)).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0
        if med < 92 or so.sum() < 600: continue
        h = np.clip(cv2.GaussianBlur(im, (0, 0), .8) - cv2.GaussianBlur(im, (0, 0), 4), -9, 9); gx, gy = cv2.Sobel(h, cv2.CV_32F, 1, 0), cv2.Sobel(h, cv2.CV_32F, 0, 1); e = (gx * gx + gy * gy) * so; z4 += (e * np.exp(4j * np.arctan2(gy, gx))).sum(); n += float(e.sum()); k += 1
    return abs(z4) / n if k > 1 and n else None
def accorde(P):
    """une place d'un seul revêtement a une seule teinte : les morceaux dont la mesure s'écarte (parasols blancs, ombre d'un immeuble) prennent celle de l'ensemble"""
    pal = P['palette']; L = [(i, q) for i, (c, m, t, g) in enumerate(P['classes']) if c in ('place', 'place2', 'pieton') and m not in ('herbe', 'terre', 'sous_bois', 'gore') for q in polys(g)]
    if len(L) < 2: return
    par = list(range(len(L))); cle = [P['classes'][i][:2] for i, _ in L]
    def rac(i):
        while par[i] != i: par[i] = par[par[i]]; i = par[i]
        return i
    G = [q for _, q in L]; a, b = STRtree(G).query(G, 'dwithin', .35)
    for i, j in zip(a, b):
        if i < j and cle[i] == cle[j]: par[rac(i)] = rac(j)
    gr = collections.defaultdict(list); [gr[rac(i)].append(i) for i in range(len(L))]; neuf = {}
    for g in gr.values():
        w = np.array([G[i].area for i in g])
        if len(g) < 2 or w.sum() < 120: continue
        l = np.array([np.dot(pal[P['classes'][L[i][0]][2]], (.21, .72, .07)) for i in g]); o = np.argsort(l); m = o[np.searchsorted(np.cumsum(w[o]), w.sum() / 2)]; lim = .22 if cle[g[0]][0] != 'pieton' else .5
        for i, v in zip(g, l):
            if abs(math.log2(max(v, 1e-3) / max(l[m], 1e-3))) > lim: neuf[i] = P['classes'][L[g[m]][0]][2]
    if not neuf: return
    ote = collections.defaultdict(list); [ote[L[i][0]].append((i, t)) for i, t in neuf.items()]; o = []; par_c = collections.defaultdict(list); [par_c[i].append(k) for k, (i, _) in enumerate(L)]
    for n, (c, m, t, g) in enumerate(P['classes']):
        if n not in ote: o.append((c, m, t, g)); continue
        ch = dict(ote[n]); r_ = [G[k] for k in par_c[n] if k not in ch]
        if r_: o.append((c, m, t, MultiPolygon(r_)))
        for t2 in sorted(set(ch.values())): o.append((c, m, t2, MultiPolygon([G[k] for k, v in ch.items() if v == t2])))
    P['classes'] = o; print('  teintes de place accordées', len(neuf), round(sum(G[i].area for i in neuf)), 'm2', flush=True)
def pierre(P):
    """trottoirs et places donnés pour de l'asphalte mais clairs sur la photo : des dalles s'ils ont des joints, sinon une pierre ou un béton lisse"""
    o, a, nb = [], 0., 0; pal = P['palette']
    for c, m, t, g in P['classes']:
        L = float(np.dot(pal[t], (.21, .72, .07)))
        beton = c == 'place' and m == 'beton'
        if not beton and (c not in ('trottoir', 'pieton', 'place') or m != 'asphalte' or L < .25): o.append((c, m, t, g)); continue
        d, r_ = [], []
        J = [(q, joints(q) if q.area > 40 else None) for q in polys(g)]
        for q, j in J: (d if j is not None and j > (.12 if L > .275 or beton else .35) else r_).append(q)
        if beton:                                                            # une place claire de Lyon est en pierre, et l'est partout ; du béton seulement si la photo le montre lisse
            v = [(q.area, j) for q, j in J if j is not None]
            if not v or sum(x * y for x, y in v) / sum(x for x, _ in v) > .045: d, r_ = d + r_, []
        if d: o.append((c, 'dalles', t, MultiPolygon(d))); a += sum(q.area for q in d); nb += len(d)
        if r_: o.append((c, 'beton' if L > .275 else m, t, MultiPolygon(r_)))
    P['classes'] = o
    if nb: print('  dallages reconnus', nb, round(a), 'm2', flush=True)
def soigne(P, T):
    """volées d'escalier : les hauteurs relatives sont celles du plan (10 cm), l'ensemble est ramené en douceur au niveau du relief ; un giron n'est rendu au sol que si son altitude ne ressemble ni au sol ni à ses voisins (escalier de passerelle, ligne mal levée, volée souterraine) ; teintes des bassins et des ponts ; fond des bassins à plat"""
    bons, esc, faux = [], [], []; M_ = P['marches']; tm = STRtree(M_) if M_ else None; L_ = []
    for q, e in zip(M_, P['escaliers']):
        c = e[0]; y = c[:, 2]
        if not np.isfinite(y).all() or np.ptp(y) > .7: faux.append(q); continue
        L_.append((q, e, float(np.median(y)), not e[1] and len(tm.query(q, 'dwithin', .03)) < 2))
    if L_:
        m = np.array([[q.representative_point().x, q.representative_point().y] for q, *_ in L_]); hm = T.h1(m[:, 0], m[:, 1]); de = hm - np.array([y for *_, y, _ in L_]); k = cKDTree(m).query_ball_point(m, 9.); D_ = np.zeros(len(m)); seul = np.array([x[3] for x in L_])
        for i, v in enumerate(k):                                            # écart de la volée au relief : médiane pondérée des girons voisins, insensible à une ligne mal levée
            v = np.array(v); v = v[~seul[v]] if not seul[i] and (~seul[v]).any() else v; w = np.exp(-((m[v] - m[i]) ** 2).sum(1) / 18.); o = np.argsort(de[v]); cw = np.cumsum(w[o]); D_[i] = de[v][o][np.searchsorted(cw, cw[-1] / 2)]
        for i, v in enumerate(k): v = np.array(v); w = np.exp(-((m[v] - m[i]) ** 2).sum(1) / 10.); de[i] = (w * D_[v]).sum() / w.sum() if not seul[i] else D_[i]      # puis lissée
        for (q, (c, ar), y, s_), d, x in zip(L_, de, hm):
            ok = abs(y - x) < .35 if s_ else abs(d) < 2.6 and abs(y + d - x) < .95
            if not ok: faux.append(q); continue
            d = 0. if s_ else d; bons.append(q); esc.append((np.c_[c[:, :2], c[:, 2] + d], [(i, a_ + d, b_ + d, c_ + d, e_ + d) for i, a_, b_, c_, e_ in ar]))
    P['marches'], P['escaliers'] = bons, esc; pal = P['palette']
    if faux: pal.append(DEF['dalles']); P['classes'].append(('place', 'dalles', len(pal) - 1, U(faux)))
    pal.append((.20, .27, .24)); k = len(pal) - 1; T.bas = []
    for i, (c, m, t, g) in enumerate(P['classes']):
        if c == 'bassin':
            P['classes'][i] = (c, 'beton', k, g)
            for q in polys(g): b = np.asarray(seg(q.exterior, 1.).coords)[:, :2]; T.bas.append((q.buffer(.05), float(np.percentile(T.h1(b[:, 0], b[:, 1]), 30))))
    for i, (c, m, t, g) in enumerate(P['ponts']):
        if t == 0: pal.append(DEF.get(m, DEF['asphalte'])); P['ponts'][i] = (c, m, len(pal) - 1, g)
    if faux: print('  girons rendus au sol', len(faux), 'sur', len(faux) + len(bons), flush=True)
def perrons(P, T):
    """perrons dessinés par l'équipe MONUMENTS (public/ville/monuments/perrons.json) : ni marche, ni bordure, ni muret du plan, et un sol plat à la hauteur du pied, avec un mètre de marge"""
    f = RAC + '/public/ville/monuments/perrons.json'
    if not os.path.exists(f): return 0
    b = box(T.x0, T.z0, T.x0 + T.H1.shape[0] - 1, T.z0 + T.H1.shape[0] - 1); L = [(U([Polygon(c) for c in q['polys'] if len(c) > 2]).buffer(1., join_style=2), float(q['bas'])) for q in json.load(open(f))]; L = [(g, y) for g, y in L if g.intersects(b)]
    if not L: return 0
    Z = U([g for g, _ in L]); H0 = T.H1.copy(); k = [i for i, q in enumerate(P['marches']) if not Z.intersects(q) or q.intersection(Z).area < .4 * q.area]; ote = [q for i, q in enumerate(P['marches']) if i not in set(k)]; P['marches'], P['escaliers'] = [P['marches'][i] for i in k], [P['escaliers'][i] for i in k]
    if ote: P['palette'].append(DEF['dalles']); P['classes'].append(('place', 'dalles', len(P['palette']) - 1, U(ote)))
    P['murs'] = [(a, t) for a, t in P['murs'] if LineString(a[:, :2]).intersection(Z).length < .5 * LineString(a[:, :2]).length]; P['clotures'] = [c for c in P['clotures'] if LineString(c[:, :2]).intersection(Z).length < .5 * LineString(c[:, :2]).length]
    P['classes'] = [(('place', 'dalles', t, g) if c in ('mur', 'bordure') and g.intersects(Z) and g.intersection(Z).area > .5 * g.area else (c, m, t, g)) for c, m, t, g in P['classes']]
    for g, y in L: m = masque(g, T); T.H1[m] = y
    T.H2 = T.H2 + (T.H1 - H0)[::2, ::2][:T.H2.shape[0], :T.H2.shape[1]]; return len(ote)
def masque(g, T):
    """cases de 1 m du relief couvertes par une surface"""
    m = np.zeros(T.H1.shape, np.uint8); [cv2.fillPoly(m, [np.round((np.asarray(r.coords)[:, :2] - [T.x0, T.z0]) * 16).astype(np.int32) for r in (p.exterior, *p.interiors)], 1, cv2.LINE_8, 4) for p in polys(g)]; return m > 0
def roule(v):
    """demi-largeur que prennent les files d'une rue (la largeur mesurée englobe parfois tout un carrefour)"""
    return max(1, int(v['n'] or 1)) * 1.6 + 1.
def jonctions(P, T, creux=2.4, pente=.10):
    """bouts de ponts : le tablier va jusqu'à la terre ferme (le relief plonge vers le quai bas ou l'eau avant lui), puis la rue monte en pente douce jusqu'à son niveau. Sans cela une marche barre la chaussée"""
    if not P['ponts']: return 0, 0.
    D = U([g for *_, g in P['ponts']]); M = masque(D, T)
    if not M.any(): return 0, 0.
    pub = [q for q in P['classes'] if q[0] in PUBLIC or q[0] == 'chaussee']; lar = lambda v: min(9., max([2.6] + [float(np.nanmedian(np.asarray(q, float))) for q in v['w'].values() if np.size(q) and np.isfinite(np.asarray(q, float)).any()])); Po = [(LineString(v['P']), lar(v)) for v in P['voies'] if v['pont'] and len(v['P']) > 1]
    # couloirs : la rue du pont, et les premiers mètres des rues qui s'y accrochent ; jamais à côté, où passent la rue du dessous et le quai bas
    BP = np.array([c for g, _ in Po for c in (g.coords[0], g.coords[-1])]).reshape(-1, 2); suite = []
    for v in P['voies']:
        if v['pont'] or len(v['P']) < 2 or not len(BP): continue
        g = LineString(v['P']); w = min(lar(v), roule(v))
        for sens in (0, 1):
            if np.hypot(*(BP - v['P'][-sens]).T).min() < 1.6: suite.append((shapely.ops.substring(g, 0, 40.) if not sens else shapely.ops.substring(g, max(0, g.length - 40.), g.length), w))
    Ec, Et = U([g.buffer(w + .4, cap_style='square') for g, w in Po]), U([g.buffer(w + 3.2, cap_style='square') for g, w in Po] + [g.buffer(w + 2.4, cap_style='flat') for g, w in suite if g.length > .5]); K_ = masque(Et, T)
    d = ndi.distance_transform_edt(~M); V_ = ((T.H1 < T.pp - creux - .12 * d) & (d < 16) | (d < 1.1)) & ~M & K_; lab, n = ndi.label(V_ | (M & (d < 1)), np.ones((3, 3))); touche = set(np.unique(lab[M])) - {0}; V_ &= np.isin(lab, list(touche)); aire = 0.
    if V_.any():                                                             # le vide entre la rue et le tablier devient tablier, avec un mètre de recouvrement
        j, i = np.where(V_); G = shapely.union_all(shapely.box(T.x0 + i - .55, T.z0 + j - .55, T.x0 + i + .55, T.z0 + j + .55)).buffer(1., join_style=2).difference(D).buffer(-.05).buffer(.05)
        for c, m, t, g in pub:
            q = MultiPolygon([z for z in polys(g.intersection(G)) if z.area > .4])
            if not q.is_empty: P['ponts'].append((c, m, t, q)); aire += q.area
        reste = G.difference(U([q[3] for q in pub if q[3].intersects(G)]).buffer(.02)); tc = next((q for q in P['ponts'] if q[0] == 'chaussee'), None) or next((q for q in P['classes'] if q[0] == 'chaussee'), None); tt = next((q for q in P['ponts'] if q[0] == 'trottoir'), tc)      # sous la rue d'un pont, là où le plan ne dit rien : chaussée dans l'axe, trottoir au bord
        for q_, z in ((tc, reste.intersection(Ec)), (tt, reste.intersection(Et).difference(Ec))):
            z = MultiPolygon([w for w in polys(z) if w.area > .4])
            if q_ is not None and not z.is_empty: P['ponts'].append((*q_[:3], z)); aire += z.area
        D = U([g for *_, g in P['ponts']]); M = masque(D, T); d = ndi.distance_transform_edt(~M)
    haut = (T.H1 > T.pp - creux - .12 * d) & ~V_ & K_; vise = T.pp - .03 - pente * d; k = (haut | ndi.binary_dilation(haut & (d < 36), iterations=1) & V_) & (d < 36) & (vise > T.H1); e = np.where(k, vise - T.H1, 0.)
    if k.any():                                                              # sur les côtés, la rampe s'éteint en talus doux : pas de marche entre deux files voisines
        dl, ix = ndi.distance_transform_edt(~k, return_indices=True); lat = e[ix[0], ix[1]] - .20 * dl; e = np.where((T.H1 > T.pp - creux - .12 * d) & ~V_ & ~M & (dl > 0) & (dl < 14), np.maximum(lat, 0), e)
    T.H1 = T.H1 + e; T.H2 = T.H2 + e[::2, ::2][:T.H2.shape[0], :T.H2.shape[1]]
    return int(k.sum()), aire
def rubans(P, T, saut=.35, pente=.10, tetes=()):
    """dernier contrôle, rue par rue : le long de l'axe, le sol ou le tablier est continu. Là où il saute (bout de pont, mur qui traverse, relief qui plonge), la chaussée est reposée en pente douce entre les deux bords sains : terre remuée si c'est moins d'un mètre, dalle au-dessus du vide sinon"""
    nb, aire = 0, 0.; tc = next((q for q in P['ponts'] if q[0] == 'chaussee'), None) or next((q for q in P['classes'] if q[0] == 'chaussee'), None); N = T.H1.shape[0]; H0 = T.H1.copy()
    if tc is None: return 0, 0.
    if np.isnan(T.pp).any(): T.pp = np.where(np.isnan(T.pp), T.H1, T.pp)            # aucun pont dans le secteur
    BP = np.array([p_ for v in P['voies'] if v['pont'] and len(v['P']) > 1 for p_ in (v['P'][0], v['P'][-1])]).reshape(-1, 2)      # bouts des ponts
    for v in sorted(P['voies'], key=lambda v: (not v['pont'], v['t'])):
        if v['t'] > 6 or (v['p'].get('tunnel') or 'no') != 'no' or len(v['P']) < 2: continue
        g = LineString(v['P'])
        if g.length < 3: continue
        q = shapely.get_coordinates(shapely.line_interpolate_point(g, np.r_[np.arange(0, g.length, 1.), g.length])); k = (q[:, 0] > T.x0 + 3) & (q[:, 0] < T.x0 + N - 4) & (q[:, 1] > T.z0 + 3) & (q[:, 1] < T.z0 + N - 4)
        if k.sum() < 4: continue
        i0, i1 = np.where(k)[0][[0, -1]]; q = q[i0:i1 + 1]; fixe = {}
        for bout in (0, 1):                                                  # bouche de tunnel au bout de la rue : l'axe va jusqu'à elle, et la rampe descend jusqu'à son sol
            if (i1 < len(k) - 1) if bout else i0 > 0: continue
            pt = q[-1] if bout else q[0]; c = [t_ for t_ in tetes if np.hypot(pt[0] - t_[0], pt[1] - t_[1]) < 9. and (t_[0] - pt[0]) * t_[2] + (t_[1] - pt[1]) * t_[3] > -2.5]
            if not c: continue
            t_ = min(c, key=lambda t_: np.hypot(pt[0] - t_[0], pt[1] - t_[1])); m_ = np.array([t_[0] + t_[2] * 1.3, t_[1] + t_[3] * 1.3]); l_ = np.hypot(*(m_ - pt)); aj = pt + (m_ - pt) * np.linspace(0, 1, max(2, int(l_) + 1))[1:, None]; q = np.concatenate([q, aj]) if bout else np.concatenate([aj[::-1], q]); fixe[bout] = (len(aj), t_[5])
        x, z = q.T; n = len(q); D = U([w for *_, w in P['ponts']]); dans = shapely.contains_xy(D, x, z) if not D.is_empty else np.zeros(n, bool); hs, hp = T.h1(x, z), T.tablier(x, z); h = np.zeros(n); sur = np.zeros(n, bool)
        if v['pont']: sur = dans.copy()                                      # la rue d'un pont est sur le tablier
        elif dans.any():                                                     # les autres : dessus si elles y arrivent à son niveau (ou s'accrochent au bout d'un pont), dessous sinon
            lab, m_ = ndi.label(dans)
            for r_ in range(1, m_ + 1):
                w_ = np.where(lab == r_)[0]; r0, r1 = w_[0], w_[-1]; bo_ = ([np.abs(hs[max(0, r0 - 10):r0] - hp[r0]).min() < 1.3] if r0 else []) + ([np.abs(hs[r1 + 1:r1 + 11] - hp[r1]).min() < 1.3] if r1 < n - 1 else []); colle_ = len(BP) and any(np.hypot(*(BP - q[i_]).T).min() < 1.6 for i_ in ([0] if r0 == 0 else []) + ([n - 1] if r1 == n - 1 else [])); sur[w_] = colle_ or bool(bo_) and all(bo_)
        h = np.where(sur, hp, hs)
        w = min(9., max([2.6] + [float(np.nanmedian(np.asarray(c, float))) for c in v['w'].values() if np.size(c) and np.isfinite(np.asarray(c, float)).any()])) + .4; w = min(w, roule(v) + .6)
        lab, m_ = ndi.label(sur)
        for r_ in range(1, m_ + 1):                                          # viaduc plus étroit que la chaussée : le tablier est élargi à la largeur roulée
            w_ = np.where(lab == r_)[0]
            if len(w_) < 4: continue
            G = MultiPolygon([c for c in polys(LineString(q[w_]).buffer(w, cap_style='flat').difference(D)) if c.area > .8 and c.buffer(-.12).area > .1])
            if not G.is_empty and G.area < 1.5 * len(w_) * w:
                P['ponts'].append((*tc[:3], G)); aire += G.area; D = U([D, G])
        for bout, (na, y_) in fixe.items():
            w_ = slice(n - na, n) if bout else slice(0, na); h[w_] = y_; sur[w_] = False
        J_ = np.where(np.abs(np.diff(h)) > saut)[0]
        if not len(J_): continue
        for gr in np.split(J_, np.where(np.diff(J_) > 7)[0] + 1):
            a, b = int(gr[0]), int(gr[-1]) + 1
            for _ in range(28):                                              # on recule du côté de la terre ferme, jamais loin sur le tablier
                if abs(h[b] - h[a]) <= pente * (b - a) and b - a > 5: break
                if a > 0 and (not sur[a] or b >= n - 1 or sur[b]) : a -= 1
                if b < n - 1 and (not sur[b] or a <= 0): b += 1
            if b - a < 2: continue
            L_ = LineString(q[a:b + 1]); C_ = L_.buffer(w, cap_style='flat'); m = masque(C_, T)
            if not m.any(): continue
            j, i = np.where(m); X_, Z_ = T.x0 + i, T.z0 + j; y = np.interp(shapely.line_locate_point(L_, shapely.points(X_, Z_)), np.r_[0, np.cumsum(np.hypot(*np.diff(q[a:b + 1], axis=0).T))], np.linspace(h[a], h[b], b - a + 1)); deck = shapely.contains_xy(D, X_, Z_) & (np.abs(T.pp[j, i] - y) < 1.2) if not D.is_empty else np.zeros(len(j), bool); vide = ~deck & (y - T.H1[j, i] > 1.); sol_ = ~deck & ~vide; T.H1[j[sol_], i[sol_]] = y[sol_]; hors = ~shapely.contains_xy(D, X_, Z_) if not D.is_empty else np.ones(len(j), bool); T.pp[j[hors], i[hors]] = y[hors]
            dp = ndi.binary_dilation(m, iterations=3) & ~m; dp &= ~masque(D, T) if not D.is_empty else True      # autour de la dalle, la même altitude : la hauteur se lit entre quatre cases
            if dp.any(): bi = ndi.distance_transform_edt(~m, return_distances=False, return_indices=True); T.pp[dp] = T.pp[bi[0][dp], bi[1][dp]]
            if vide.any():
                G = shapely.union_all(shapely.box(X_[vide] - .55, Z_[vide] - .55, X_[vide] + .55, Z_[vide] + .55)).buffer(1., join_style=2).intersection(C_).difference(D); G = MultiPolygon([c for c in polys(G) if c.area > .5])
                if not G.is_empty: P['ponts'].append((*tc[:3], G)); aire += G.area
            nb += 1
    T.H2 = T.H2 + (T.H1 - H0)[::2, ::2][:T.H2.shape[0], :T.H2.shape[1]]; return nb, aire
@nb.njit(cache=True)
def _detend(h, mu, A, B, L, tours):
    """rapproche deux à deux les altitudes trop écartées, chacune selon sa liberté, jusqu'à ce que tout se monte"""
    for k in range(tours):
        m = 0.
        for e in range(len(A)):
            a, b = A[e], B[e]; d = h[a] - h[b]; x = abs(d) - L[e]; s = mu[a] + mu[b]
            if x <= 0 or s <= 0: continue
            x = x if d > 0 else -x; h[a] -= x * mu[a] / s; h[b] += x * mu[b] / s; m = max(m, abs(x))
        if m < .003: return k
    return tours
def volees(P, T, pas=.21):
    """marches, paliers et abords mis d'accord : d'une marche à la suivante, ou de la marche au sol, jamais plus de 21 cm ; ce que le relevé a manqué (marches cachées sous un arbre, ligne mal levée) est réparti sur la volée et son palier. Les chaussées ne bougent pas, un mur ou une clôture coupe le lien. Le sol des abords (3 m) suit : T.vol"""
    M_, E_ = P['marches'], P['escaliers']; T.vol = None
    if not M_: return 0, 0.
    e = .5; N = 2 * T.n + 1; pt = lambda g, r: [np.round((np.asarray(c.coords)[:, :2] - [T.x0, T.z0]) / r * 16).astype(np.int32) for q in polys(g) for c in [q.exterior, *q.interiors]]; S = np.zeros((N, N), np.uint8); W = np.zeros((2 * N, 2 * N), np.uint8)
    for q in M_: c = pt(q, e); cv2.fillPoly(S, c, 1, cv2.LINE_8, 4); cv2.polylines(S, c, True, 1, 1, cv2.LINE_8, 4)
    d = ndi.distance_transform_edt(~(S > 0)) * e; pr = d < 4.
    for c, m, t, g in P['classes']:
        if c in ('mur', 'eau'): [cv2.fillPoly(W, pt(q, e / 2), 1, cv2.LINE_8, 4) for q in polys(g)]
    if not P['B'].is_empty: [cv2.fillPoly(W, pt(q, e / 2), 1, cv2.LINE_8, 4) for q in polys(P['B'])]
    for l in [a for a, t in P['murs']] + [c for c in P['clotures']]: cv2.polylines(W, [np.round((np.asarray(l, float)[:, :2] - [T.x0, T.z0]) / (e / 2) * 16).astype(np.int32)], False, 1, 1, cv2.LINE_8, 4)
    route = np.zeros((N, N), np.uint8); [cv2.fillPoly(route, pt(q, e), 1, cv2.LINE_8, 4) for c, m, t, g in P['classes'] if c in ('chaussee', 'voie_ferree') for q in polys(g)]
    jj, ii = np.nonzero(pr & (W[:2 * N:2, :2 * N:2] == 0)); x, z = T.x0 + ii * e, T.z0 + jj * e; tm = STRtree(M_); dans = np.zeros(len(x), bool); dans[tm.query(shapely.points(x, z), 'intersects')[0]] = True; jj, ii, x, z = jj[~dans], ii[~dans], x[~dans], z[~dans]
    n = len(M_); num = np.full((N, N), -1); num[jj, ii] = n + np.arange(len(x)); y0 = np.array([float(np.median(c[:, 2])) for c, _ in E_]); h0 = np.r_[y0, T.h1(x, z) + T.k(x, z)]; h = h0.copy(); mu = np.r_[np.ones(n), np.clip((4. - d[jj, ii]) / 2.5, 0, 1) * (route[jj, ii] == 0)]; A, B, L = [], [], []
    for dj, di in ((0, 1), (1, 0)):                                          # du sol au sol : la pente du terrain, ou 12 %
        k = (jj + dj < N) & (ii + di < N); a = num[jj[k], ii[k]]; b = num[jj[k] + dj, ii[k] + di]; o = (b >= 0) & (W[2 * jj[k] + dj, 2 * ii[k] + di] == 0); a, b = a[o], b[o]; dl = np.abs(h0[a] - h0[b]); A.append(a); B.append(b); L.append(np.maximum(np.minimum(dl, .3), .06))
    ax = []
    for q in M_: c = np.asarray(q.minimum_rotated_rectangle.exterior.coords)[:4] if q.area > 1e-4 else np.zeros((4, 2)); v = np.roll(c, -1, 0) - c; l = np.hypot(*v.T); k = int(np.argmax(l[:2])); ax.append((v[k] / max(l[k], 1e-6), l[k] / max(l[1 - k], 1e-6)))
    a_, b_ = tm.query(M_, 'dwithin', .04); o = a_ < b_; a_, b_ = a_[o], b_[o]; Mo = np.array(M_, object); cm_ = shapely.get_coordinates(shapely.centroid(Mo)); cm = shapely.intersection(shapely.boundary(Mo[a_]), shapely.buffer(Mo[b_], .05)); lo = shapely.length(cm); P1 = []
    for a, b, g, l in zip(a_, b_, cm, lo):                                   # de marche à marche, par le long côté
        if l < .25 or abs(y0[a] - y0[b]) > 1.2: continue
        c = shapely.get_coordinates(g); c = c - c.mean(0); v = np.linalg.svd(c, full_matrices=False)[2][0] if len(c) > 1 else ax[a][0]
        if any(ax[k][1] > 1.8 and abs(v @ ax[k][0]) < .6 for k in (a, b)): continue
        P1.append((a, b, pas))
    q_ = shapely.points(x, z); g_, m_ = tm.query(q_, 'dwithin', .75)
    if len(g_):
        s_ = shapely.shortest_line(Mo[m_], q_[g_]); c = shapely.get_coordinates(s_).reshape(-1, 2, 2); v = c[:, 1] - c[:, 0]; l = np.hypot(*v.T); li = np.ones(len(l), bool)
        for f in (.0, .35, .7): p = c[:, 0] + v * f; li &= W[np.clip(np.round((p[:, 1] - T.z0) / (e / 2)).astype(int), 0, 2 * N - 1), np.clip(np.round((p[:, 0] - T.x0) / (e / 2)).astype(int), 0, 2 * N - 1)] == 0
        cote = collections.defaultdict(list)                                 # par quel côté une marche touche-t-elle ses voisines ? le sol n'est lié que là où il n'y a pas d'autre marche
        for a, b, *_ in P1: w = cm_[b] - cm_[a]; cote[a].append(w); cote[b].append(-w)
        for a, b, u, r, k in zip(m_, g_, v, l, li):                          # de la marche au sol, au bout de la volée seulement : sur les côtés, une joue ferme le vide
            if not k or r < .03 or abs(y0[a] - h0[n + b]) > 1.2 or ax[a][1] > 1.5 and abs(u @ ax[a][0]) / r > .5 or any(u @ w > .5 * r * np.hypot(*w) for w in cote[a]): continue
            P1.append((a, n + b, pas - .02 + .12 * r))
    if P1: p = np.array(P1); A.append(p[:, 0].astype(int)); B.append(p[:, 1].astype(int)); L.append(p[:, 2])
    A, B, L = np.concatenate(A).astype(np.int64), np.concatenate(B).astype(np.int64), np.concatenate(L).astype(float); _detend(h, mu.astype(float), A, B, L, 1500); de = h[:n] - y0
    for k in np.nonzero(np.abs(de) > .004)[0]: c, ar = E_[k]; w = float(de[k]); E_[k] = (np.c_[c[:, :2], c[:, 2] + w], [(i, p + w, q + w, r + w, s + w) for i, p, q, r, s in ar])
    Hv = np.zeros((N, N)); ok = np.zeros((N, N), bool); Hv[jj, ii] = h[n:]; ok[jj, ii] = True
    if ok.any(): Hv = Hv[tuple(ndi.distance_transform_edt(~ok, return_distances=False, return_indices=True))]; T.vol = (Hv, np.clip((3. - d) / 1.8, 0, 1) * (ndi.distance_transform_edt(~ok) < 2.5))
    r = np.abs(h[A] - h[B]) - L; return int((np.abs(de) > .05).sum()), float(np.max(r[A < n], initial=0.))
def secteur(I, J):
    t0 = time.time(); P = pickle.load(open(f'{EQ}plan/{I}_{J}.pkl', 'rb')); T = Terrain(I, J, P); accorde(P); pierre(P); soigne(P, T); pe = perrons(P, T); jo = jonctions(P, T); pe and print('  perrons laissés aux monuments :', pe, 'marches ôtées', flush=True); print('  bouts de ponts : rue relevée', jo[0], 'm2, tablier prolongé', round(jo[1]), 'm2', flush=True); tun_ = souterrains.prepare(T, I, J); ru = rubans(P, T, tetes=[t_ for g_ in tun_ for t_ in g_.tetes]); print('  rues remises en pente douce', ru[0], 'endroits, dalles', round(ru[1]), 'm2', flush=True); vo = volees(P, T); print('  volées accordées : marches déplacées', vo[0], 'écart restant', round(vo[1], 2), 'm', flush=True); bandes, seuls = murs(P, T); trous = U(P['marches']); bandes = bandes.difference(trous); PA = Passages(P, T); ouvre = PA.coupe(bandes); n0 = len(seuls); bandes = bandes if ouvre.is_empty else MultiPolygon([q for q in polys(bandes.difference(ouvre)) if q.area > .15])
    def libre(q):
        if q[1] is not None: return not PA.barre(q[0], q[1])
        r = np.asarray(q[0].minimum_rotated_rectangle.exterior.coords)[:4]; e = np.hypot(*(np.roll(r, -1, 0) - r).T); i = int(np.argmax(e[:2])); return not PA.barre((r[i] + r[(i + 3) % 4]) / 2, (r[(i + 1) % 4] + r[(i + 2) % 4]) / 2)
    seuls = [q for q in seuls if libre(q)]; retires = [len(polys(ouvre)), n0 - len(seuls)]; cl = [('mur', 'mur', 0, bandes)] if not bandes.is_empty else []
    if not trous.is_empty: cl.append(('trou', 'trou', 0, trous))
    for c, m, t, g in P['classes']:                                          # les murets isolés restent sur le sol : ils y reprennent la matière voisine
        if c == 'mur' and not ouvre.is_empty and g.intersects(ouvre):          # mur ouvert au passage d'une rue : la chaussée continue
            z = MultiPolygon(polys(g.intersection(ouvre))); r = next((q for q in P['classes'] if q[0] == 'chaussee' and q[3].distance(z) < .5), None)
            if r is not None and not z.is_empty: cl.append((*r[:3], z)); g = MultiPolygon(polys(g.difference(ouvre)))
        if c == 'mur': c, m, t = 'cour', 'beton', next((k for k, p in enumerate(P['palette']) if k and abs(p[0] - DEF['beton'][0]) < .06), 1)
        q = g.difference(bandes) if not bandes.is_empty and g.intersects(bandes) else g; q = MultiPolygon(polys(q)); cl += [(c, m, t, q)] if not q.is_empty else []
    clL = [q if q[0] != 'trou' else ('marches', 'bordure', 0, q[3]) for q in cl]; E = [q for c, m, t, g in cl if c == 'eau' for q in polys(seg(g, 60))]; joints = collections.Counter()
    arete_, levee_ = collections.defaultdict(list), set()
    for c, ar in P['escaliers']:
        r_ = np.roll(c, -1, 0)
        for a, b in zip(c, r_): joints[(round(a[0] + b[0], 1), round(a[1] + b[1], 1))] += 1; arete_[(round(a[0] + b[0], 1), round(a[1] + b[1], 1))].append(float((a[2] + b[2]) / 2))
        for i, *_ in ar: levee_.add((round(c[i, 0] + r_[i, 0], 1), round(c[i, 1] + r_[i, 1], 1)))
    Bl = lignes(seg(P['B'].boundary, 60)); clo = clotures(P); n0 = len(clo); clo = [q for q in clo if not PA.barre(q[0], q[1])]; print('  en travers des rues : murs ouverts', retires[0], 'murets', retires[1], 'garde-corps', n0 - len(clo), flush=True); ctx = dict(eau=STRtree(E) if E else None, marches=STRtree(P['marches']), clot=STRtree([LineString([a, b]) for a, b, h in clo]), cl_seg=clo, bati=STRtree(np.array([LineString(c) for l in Bl for c in np.array_split(np.asarray(l.coords), max(1, len(l.coords) // 12)) if len(c) > 1], object)) if Bl else None, joints=joints, arete=arete_, levee=levee_, axes=orientation(P), poses=poses(P), tunnels=tun_, obst=[], soutien=STRtree(polys(bandes)) if not bandes.is_empty else None, passages=PA, pas=(lambda q: (cKDTree(q[:, :2]), q[:, 2]))(np.concatenate([c for c, _ in P['escaliers']])) if P['escaliers'] else None); ctx['cl_y'] = niveaux(clo, T, ctx['marches'] if P['marches'] else None, U([g for *_, g in P['ponts']]).buffer(.8).difference(ponts_modeles()) if P['ponts'] else None); M, n = marques(P, T); it, meta, tot = {}, {}, np.zeros(2); print('  prêt', round(time.time() - t0, 1), 's', dict(n), 'murs isolés', len(seuls), 'clôtures', len(clo), flush=True)
    for i in range(I * 4, I * 4 + 4):
        for j in range(J * 4, J * 4 + 4):
            for niv in (0, 1):
                r = fabrique(P, T, cl if niv == 0 else clL, P['ponts'], seuls, M, X0 + i * 128, Z0 + j * 128, niv, ctx)
                if r: meta.setdefault(f'{i}_{j}', [None, None])[niv] = r[0]; it[f'{i}_{j}_{niv}'] = (r[1], 'bin.gz'); tot[niv] += (r[0]['ni'] + r[0].get('vi', 0) + sum(q[2] for q in r[0].get('m', []))) / 3
    ob, oy = murets(P, ctx['obst']); a, b, fe = carte(P, T); s = lambda c: int(round(255 * min(1, max(0, 1.055 * max(c, .0031308) ** (1 / 2.4) - .055)))); pal = [[255, 255, 255]] + [[s(v) for v in p] for p in P['palette'][1:]]
    f = os.environ.get('SOL_SORTIE', RAC + '/public/ville/sol') + f'/t_{I}_{J}.pk'; paquet.ecrit(f + '.tmp', {'meta': (dict(v=2, mats=MATS, pal=pal, eau=eaux(P), t=meta, murets=[len(ob), oy], compte=dict(marches=len(P['escaliers']), bordures=len(P['bordures']), peinture=int(n['peinture'] + n['symbole']), regards=int(n['regard']), avaloirs=int(n['avaloir']))), 'json.gz'), 'teinte': (a, 'webp'), 'creux': (b, 'webp'), 'feuilles': (fe, 'webp'), 'matiere': (matieres(P), 'bin.gz'), 'murets': (ob, 'bin.gz'), **it}); os.replace(f + '.tmp', f); print(I, J, round(time.time() - t0), 's', os.path.getsize(f) // 1024, 'Ko, triangles', tot.round().astype(int).tolist(), 'teinte', len(a) // 1024, 'creux', len(b) // 1024, 'feuilles', len(fe) // 1024, 'Ko, murets', len(ob), flush=True)
if __name__ == '__main__':
    for a in sys.argv[1:]: secteur(*map(int, a.split('_')))
