"""Plan exact du sol d'un secteur : chaussées, trottoirs, bordures, marches, murs, revêtements.
Sources rangées par sources.py : plan topographique officiel (10 cm), OpenStreetMap, patrimoine de voirie, photo aérienne 2023.
usage : plan.py I_J …  -> eq_rues/plan/I_J.pkl   (voir la fin du fichier pour le contenu)   ;  plan.py --image I_J : contrôle dans /tmp/plan_I_J.jpg"""
import solide, relief1m as R1, lieux
import sys, os, pickle, json, math, time, collections, functools
import numpy as np, shapely, cv2
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box
from shapely.strtree import STRtree
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
EQ = '/home/claude/raw/eq_rues/'; SRC = EQ + 'src/'; X0, Z0, C = -1280, -2176, 512; M = 44; GR = .01
AUTO = {'motorway': 0, 'trunk': 0, 'primary': 1, 'secondary': 2, 'tertiary': 3, 'unclassified': 4, 'residential': 5, 'living_street': 6, 'service': 7, 'busway': 7, 'road': 5}
def nombre(v, d=None):
    try: return float(str(v).replace(',', '.').replace('m', '').split(';')[0].strip())
    except (ValueError, TypeError): return d
def base(p): return (p.get('highway') or '').replace('_link', '')
def dehors(p): return p.get('tunnel') in (None, 'no') and (nombre(p.get('layer'), 0) or 0) >= 0 and p.get('indoor') in (None, 'no') and p.get('covered') in (None, 'no') and p.get('location') != 'underground' and not str(p.get('level', '0')).startswith('-')
def est_pont(p): return p.get('bridge') not in (None, 'no')
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [q for x in getattr(g, 'geoms', []) for q in polys(x)]
def lignes(g):
    if g is None or g.is_empty: return []
    if g.geom_type in ('LineString', 'LinearRing'): return [LineString(g.coords)]
    return [q for x in getattr(g, 'geoms', []) for q in lignes(x)]
def seg(g, d):
    """shapely.segmentize sans casse : deux points confondus (arrondi au millimètre, coupe au bord d'une tuile) font lever GEOS ; les morceaux de longueur nulle sont écartés, le reste est découpé"""
    if g is None or g.is_empty or g.length == 0: return g
    try: return shapely.segmentize(g, d)
    except shapely.errors.GEOSException: pass
    if hasattr(g, 'geoms'): return shapely.geometrycollections([q for q in (seg(x, d) for x in g.geoms) if q.length > 0])
    q = shapely.remove_repeated_points(g, 1e-6)
    if q.geom_type == 'Polygon': q = Polygon(q.exterior, [r for r in q.interiors if r.length > .01 and len(r.coords) > 3])
    try: return shapely.segmentize(q, d) if q.length > 0 else g
    except (shapely.errors.GEOSException, ValueError): return g
def U(L, g=GR): L = [x for x in L if x is not None and not x.is_empty]; return shapely.union_all(L, grid_size=g) if L else Polygon()
def surface(p, A):
    """anneaux d'une entité surfacique -> géométrie"""
    n = p.get('_m') or [len(A)]; o, i = [], 0
    for c in n:
        try: q = Polygon(A[i], A[i + 1:i + c]); q = q if q.is_valid else q.buffer(0); o.append(q)
        except ValueError: pass
        i += c
    return o[0] if len(o) == 1 else U(o)
class Source:
    def __init__(s, I, J):
        s.I, s.J = I, J; s.x0, s.z0 = X0 + I * C, Z0 + J * C; s.S = box(s.x0, s.z0, s.x0 + C, s.z0 + C); s.W = s.S.buffer(M, join_style=2); f = f'_{I}_{J}'
        s.osm = []
        for p, k, A in pickle.load(open(SRC + 'osm' + f + '.pkl', 'rb')):
            g = Point(A[0][0]) if k == 'P' else (LineString(A[0]) if len(A) == 1 and len(A[0]) > 1 else shapely.multilinestrings([LineString(a) for a in A if len(a) > 1])) if k == 'L' else surface(p, A)
            s.osm.append((p, k, g, A))
        d = np.load(SRC + 'pcrs' + f + '.npz'); s.L = {}; s.P = {}
        for k in d.files:
            if k.endswith('_c'):
                n = k[:-2]; c, o, a = d[k], d[n + '_o'], d[n + '_a']; s.L[n] = [q for q in ((c[o[i]:o[i + 1]].astype(float), int(a[i])) for i in range(len(a))) if len(q[0]) < 2 or np.ptp(q[0][:, :2], 0).max() > .0015]      # un trait d'un millimètre n'est rien, et fait échouer GEOS une fois arrondi
            elif k in ('leve', 'arbre', 'affp', 'habp'): s.P[k] = (d[k].astype(float), d[k + '_a'])
        s.reseaux = [str(r) for r in d['reseaux']]
        s.of = {c: [(p, k, (Point(A[0][0]) if k == 'P' else shapely.multilinestrings([LineString(a) for a in A if len(a) > 1]) if k == 'L' else surface(p, A)), A) for p, k, A in l] for c, l in pickle.load(open(SRC + 'couches' + f + '.pkl', 'rb')).items()}
        s.bati = [(Polygon(r[0], r[1:]).buffer(0), h, y) for r, h, y in pickle.load(open(SRC + 'bati' + f + '.pkl', 'rb'))] if os.path.exists(SRC + 'bati' + f + '.pkl') else []
        l = s.P.get('leve', (np.zeros((0, 3)), 0))[0]; s.leve = l[np.isfinite(l[:, 2])]; s.Tl = cKDTree(s.leve[:, :2]) if len(s.leve) else None
    def lig(s, n, att=None, lmin=0.): return [LineString(a[:, :2]) for a, t in s.L.get(n, []) if (att is None or t in att) and len(a) > 1 and (lmin == 0 or np.hypot(*np.diff(a[:, :2], axis=0).T).sum() > lmin)]
def ferme(L, tol=.02):
    """petits anneaux fermés dessinés par les lignes : (polygones)"""
    return [q for q in shapely.polygonize([shapely.union_all(L, grid_size=GR)]).geoms] if L else []
# ---------- axes des voies carrossables et demi-largeurs mesurées jusqu'aux bordures ----------
class Voie:
    __slots__ = 'p t P s g pont lien n st XZ N w pk of cote id'.split()
def voies(S):
    V = []
    for p, k, g, A in S.osm:
        if k != 'L' or base(p) not in AUTO or p.get('area') == 'yes' or len(A[0]) < 2 or not dehors(p) or p.get('proposed') or p.get('construction'): continue
        if not g.intersects(S.W): continue
        P = np.asarray(A[0], float); d = np.hypot(*np.diff(P, axis=0).T); P = P[np.r_[True, d > 1e-3]]
        if len(P) < 2: continue
        v = Voie(); v.p, v.t, v.P, v.pont, v.lien, v.id = p, AUTO[base(p)], P, est_pont(p), p['highway'].endswith('_link'), p['_id']; v.s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; v.g = LineString(P); v.of = None
        if v.s[-1] > .5: V.append(v)
    return V
WL = {0: 3.4, 1: 3.1, 2: 3.1, 3: 3.0, 4: 3.0, 5: 2.8, 6: 2.7, 7: 2.4}
def defaut(v):
    """demi-largeurs attendues sans mesure (partie roulée et stationnement déclaré)"""
    p, t = v.p, v.t; sens = p.get('oneway') in ('yes', '1', 'true', '-1') or p.get('junction') == 'roundabout'; n = nombre(p.get('lanes')); n = int(n) if n else (1 if sens or t >= 6 else 2); v.n = n
    w = nombre(p.get('width')) or nombre(p.get('est_width')); w = w if w and 2 < w < 30 else n * WL[t] + (.8 if n == 1 else .2); o = {}
    for d in ('left', 'right'):
        x = p.get('parking:' + d, p.get('parking:both')); y = p.get(f'parking:{d}:orientation', p.get('parking:both:orientation')); c = p.get('cycleway:' + d, p.get('cycleway:both', p.get('cycleway')))
        o[d] = w / 2 + (1.4 if c in ('lane', 'opposite_lane') else 0) + ({'diagonal': 4.4, 'perpendicular': 4.9}.get(y, 2.0) if x in ('lane', 'street_side', 'on_street', 'half_on_kerb', 'parallel') and t <= 6 else 0)
    return o
def rayons(O, D, L, T, lmax):
    """distance du premier obstacle (>= mini) le long de demi-droites : O (n,2), D (n,2)"""
    n = len(O); d = np.full(n, np.inf)
    if not n or T is None: return d
    R = shapely.linestrings(np.stack([O, O + D * lmax], 1)); i, j = T.query(R, predicate='intersects')
    if len(i): q = shapely.distance(shapely.points(O[i]), shapely.intersection(R[i], L[j])); np.minimum.at(d, i, q)
    return d
def tangentes(X, st):
    t = np.gradient(X, axis=0) if len(X) > 1 else np.array([[1., 0]]); l = np.hypot(*t.T); l[l == 0] = 1; return t / l[:, None]
def lisse_min(w, ok, st, larg=5.0):
    """bouche les trous (débouchés de rues, portails) : interpolation, et retire les pointes courtes"""
    w = w.copy()
    if not ok.any(): return w
    i = np.arange(len(w)); w = np.interp(i, i[ok], w[ok]); k = max(1, int(larg)); m = ndi.median_filter(w, 2 * k + 1, mode='nearest') if len(w) > 3 else w
    pic = w > m + 1.4; return np.where(pic, m, w)
def largeurs(S, V, B):
    lim = S.lig('limite') ; hab = [g for g in S.lig('habl', (3, 0), 3.0)]
    petits = [q for q in ferme(lim) if q.area < 90 and q.length < 70]; tp = STRtree(petits) if petits else None
    # une boucle fermée traversée ou frôlée par un axe est un refuge : elle n'arrête pas la mesure
    ax = [v.g for v in V if v.t <= 6]; ta = STRtree(ax) if ax else None; ilots = [q for q in petits if q.area > .8 and ta is not None and len(ta.query(q, 'dwithin', 1.0))]; ui = U([q.buffer(.06) for q in ilots + [q for q in petits if q.area < 6.5]])
    if not ui.is_empty: shapely.prepare(ui); lim = [g for g in lim if not ui.contains(g)]
    Lk = np.array(lim, object); Tk = STRtree(Lk) if len(Lk) else None; Lh = np.array(hab, object); Th = STRtree(Lh) if len(Lh) else None
    murs = [g for g in S.lig('mur', None, 1.0)]; Lb = np.array(lignes(B.boundary) + murs, object); Tb = STRtree(Lb) if len(Lb) else None
    for v in V:
        L = v.s[-1]; st = np.unique(np.r_[np.arange(0, L, 1.0), L]); X = np.stack([np.interp(st, v.s, v.P[:, 0]), np.interp(st, v.s, v.P[:, 1])], 1); T = tangentes(X, st); N = np.stack([-T[:, 1], T[:, 0]], 1); d0 = defaut(v); v.st, v.XZ, v.N, v.w, v.cote = st, X, N, {}, {}
        for c, sg in (('left', -1), ('right', 1)):
            a = rayons(X, N * sg, Lk, Tk, 18.); a = np.where(a < 1.0, np.inf, a); b = rayons(X, N * sg, Lb, Tb, 24.); h = rayons(X, N * sg, Lh, Th, 14.); h = np.where(h < 1.6, np.inf, h)
            a = np.where(a > b + .05, np.inf, a); att = d0[c]; ok = np.isfinite(a) & (a < max(att * 2.2, att + 5.5))
            v.cote[c] = float(ok.mean()) if len(ok) else 0
            if ok.mean() > .25 or ok.sum() > 14: w = lisse_min(np.where(ok, a, 0), ok, st)
            else:
                k = np.isfinite(h) & (np.abs(h - att) < 1.8); w = lisse_min(np.where(k, h, 0), k, st) if k.mean() > .5 else np.full(len(st), att)
                w = np.minimum(w, np.maximum(b - (.15 if v.t == 7 else 1.1), .9))
            v.w[c] = np.clip(w, .8, 18)
    bons = []; V6 = [v for v in V if v.t <= 6]
    for q in ilots:                                                         # un plateau de passage qui touche les deux trottoirs n'est pas un refuge
        v = V6[int(ta.nearest(q))]; c = np.asarray(q.exterior.coords); k = cKDTree(v.XZ).query(c)[1]; e = ((c - v.XZ[k]) * v.N[k]).sum(1); wl, wr = float(np.median(v.w['left'][k])), float(np.median(v.w['right'][k]))
        if e.min() < -.72 * wl and e.max() > .72 * wr: continue
        bons.append(q)
    return bons
def emprise(v, discs=True):
    a = v.XZ - v.N * v.w['left'][:, None]; b = v.XZ + v.N * v.w['right'][:, None]; q = shapely.polygons(np.stack([a[:-1], a[1:], b[1:], b[:-1], a[:-1]], 1)); bon = shapely.is_valid(q); q = np.where(bon, q, shapely.convex_hull(q))
    r = np.minimum(v.w['left'], v.w['right']) - .02; k = [i for i in range(len(v.st)) if i in (0, len(v.st) - 1) or v.N[i] @ v.N[i - 1] < .995]
    return U(list(q) + [Point(v.XZ[i]).buffer(r[i], 6) for i in k if r[i] > .1 and (discs or 0 < i < len(v.st) - 1)])
# ---------- partage du plan en faces ----------
def raccorde(L, B, dmax=1.6):
    """prolonge les bouts libres des lignes dures vers la ligne ou la façade la plus proche, dans leur direction ; bouche les petits défauts du levé"""
    L = [g for g in L if g.length > .02]; T = STRtree(L); ends = []; aj = []
    for i, g in enumerate(L):
        c = np.asarray(g.coords)
        if np.hypot(*(c[0] - c[-1])) < .03: continue
        for a, b in ((c[0], c[1:]), (c[-1], c[::-1][1:])):
            d = np.hypot(*(b - a).T); k = min(int(np.searchsorted(np.maximum.accumulate(d), .5)), len(b) - 1); t = a - b[k]; l = np.hypot(*t)
            if l > 1e-6: ends.append((i, a, t / l))
    if not ends: return aj
    P = shapely.points(np.array([e[1] for e in ends])); q = T.query(P, 'dwithin', .03); nb = collections.Counter(int(e) for e, j in zip(*q) if ends[int(e)][0] != int(j)); E_ = cKDTree(np.array([e[1] for e in ends])); Bb = B.boundary
    for k, (i, a, t) in enumerate(ends):
        if nb.get(k): continue
        # 1. un autre bout libre en face ; 2. sinon la ligne ou la façade rencontrée en continuant tout droit
        best = None
        for j in E_.query_ball_point(a, 2.6):
            if j == k or nb.get(j): continue
            v = ends[j][1] - a; l = np.hypot(*v)
            if l < .02: continue
            c1 = v @ t / l; c2 = -(v @ ends[j][2]) / l
            if l < .25 or (c1 > .6 and c2 > .6) : best = min(best or (9, None), (l, tuple(ends[j][1])))
        if best is None:
            r = LineString([a + t * .01, a + t * dmax]); H = [L[int(j)] for j in T.query(r, 'intersects')]; x = [shapely.intersection(r, h) for h in H] + [shapely.intersection(r, Bb)]; pa = Point(a); x = [(pa.distance(q), q) for q in x if q is not None and not q.is_empty]
            if x: d, q = min(x, key=lambda u: u[0]); best = (d, tuple((a + t * (d + .02)).tolist()))
        if best: aj.append(LineString([a, best[1]]))
    return aj
HAB_RUE = (3, 0)
def faces(S, B, V, ilots, douces):
    """toutes les faces du plan, sans recouvrement ; renvoie (liste de polygones, lignes dures, arbre)"""
    W = S.W; dur = S.lig('limite') + S.lig('habl', (5,), 1.0) + S.lig('marche') + S.lig('mur') + S.lig('pilier') + S.lig('quaifl') + S.lig('habl', HAB_RUE, .5) + [LineString(a[:, :2]) for a, t in S.L.get('habe', []) if t == 3 and len(a) > 3 and Polygon(a[:, :2]).buffer(0).area > .7]
    dur = [LineString(np.asarray(shapely.simplify(g, .012).coords)) for g in dur if g.intersects(W)]; dur += raccorde(dur, B)
    L = dur + lignes(B.boundary.intersection(W)) + [W.exterior] + [g for g in douces if g is not None and not g.is_empty]
    u = shapely.union_all([shapely.clip_by_rect(g, *W.bounds) for g in L] + [LineString(W.exterior.coords)], grid_size=GR); F = [f for f in shapely.polygonize([u]).geoms if f.area > 1e-3]; pb = shapely.points([f.representative_point().coords[0] for f in F]); shapely.prepare(B); k = ~shapely.contains(B, pb); return [f for f, a in zip(F, k) if a], dur
def morcelle(G, pas=48.):
    """surface découpée en carreaux : les calculs suivants vont beaucoup plus vite"""
    o = []
    for q in polys(G):
        b = q.bounds
        if len(q.exterior.coords) + sum(len(i.coords) for i in q.interiors) < 60 or (b[2] - b[0] < pas and b[3] - b[1] < pas): o.append(q); continue
        for x in np.arange(math.floor(b[0] / pas) * pas, b[2], pas):
            for z in np.arange(math.floor(b[1] / pas) * pas, b[3], pas): o += polys(shapely.clip_by_rect(q, x, z, x + pas, z + pas))
    return o
def part(F, G):
    """part de chaque face couverte par une géométrie"""
    o = np.zeros(len(F))
    if G.is_empty or not len(F): return o
    P = np.array(morcelle(G), object); T = STRtree(P); Fa = np.array(F, object); i, j = T.query(Fa, predicate='intersects')
    if len(i):
        shapely.prepare(P); d = shapely.contains_properly(P[j], Fa[i]); a = np.zeros(len(i)); a[d] = shapely.area(Fa[i][d]); n = ~d; a[n] = shapely.area(shapely.intersection(Fa[i][n], P[j][n])); np.add.at(o, i, a)
    return o / np.maximum(shapely.area(Fa), 1e-9)
class Contours:
    """contour de chaque face, arête par arête, et la ligne du plan sur laquelle chacune est posée"""
    def __init__(s, F):
        c = [np.asarray(f.exterior.coords)[:, :2] for f in F]; s.n = len(F); s.f = np.repeat(np.arange(len(F)), [len(a) - 1 for a in c]); s.a = np.concatenate([a[:-1] for a in c]); s.b = np.concatenate([a[1:] for a in c]); s.m = (s.a + s.b) / 2; s.l = np.hypot(*(s.b - s.a).T); s.per = np.bincount(s.f, s.l, s.n); s.pm = shapely.points(s.m)
    def sur(s, L, tol=.03):
        """part du contour de chaque face posée sur les lignes L ; numéro de ligne par arête (-1 : aucune)"""
        k = np.full(len(s.l), -1)
        if len(L): i, j = STRtree(L).query_nearest(s.pm, max_distance=tol, all_matches=False); k[i] = j
        return np.bincount(s.f, s.l * (k >= 0), s.n) / np.maximum(s.per, 1e-9), k
def arbres_connus(S):
    a = [S.P['arbre'][0][:, :2]] if len(S.P.get('arbre', ((), 0))[0]) else []; a += [np.array([g.coords[0] for p, k, g, A in S.of.get('arbres', []) if (p.get('genre') or '') != 'Souche']).reshape(-1, 2), np.array([g.coords[0] for p, k, g, A in S.osm if k == 'P' and p.get('natural') == 'tree']).reshape(-1, 2)]; return np.concatenate(a)
def houppiers(S):
    """x, z, rayon des couronnes connues (arbres de rue et de place ; ceux des espaces verts ne cachent pas une rue)"""
    o = []; vus = cKDTree(np.zeros((1, 2)) + 1e9)
    for p, k, g, A in S.of.get('arbres', []):
        if (p.get('localisation') or '') == 'Espace vert' or (p.get('genre') or '') == 'Souche': continue
        o.append((*g.coords[0], (nombre(p.get('diametrecouronne_m')) or 6) / 2 + .8))
    if o: vus = cKDTree(np.array(o)[:, :2])
    for x, z in arbres_connus(S):
        if vus.query([x, z])[0] > 2.5: o.append((x, z, 5.2))
    return o
def abords(S, V):
    """abords des ponts sur la terre ferme : la rue d'un pont, là où le relief n'a ni tablier ni eau, continue au sol jusqu'à la suivante"""
    p = [v for v in V if v.pont]
    if not p: return Polygon()
    D = tablier_relief(S); e = U([emprise(v) for v in p]).difference(D.buffer(.12, join_style=2)); w = eau_relief(S)
    if w is not None and not w.is_empty: e = e.difference(w.buffer(1.))
    return U([q for q in polys(e) if q.area > 6])
def chaussees(S, B, V, ilots, parkings=None):
    """étage 1 : ce qui est roulé. Renvoie (E mesurée, polygone de chaussée exact, refuges, cadres d'arbres, faces, lignes dures)"""
    sol = [v for v in V if not v.pont]; E = U([emprise(v) for v in sol] + [abords(S, V)] + ([parkings] if parkings is not None and not parkings.is_empty else [])).intersection(S.W); E = E.difference(B)
    F, dur = faces(S, B, V, ilots, []); a = part(F, E); aire = shapely.area(F); Co = Contours(F); lm, _ = Co.sur(np.array(S.lig('limite'), object)); mm, _ = Co.sur(np.array(S.lig('mur', None, .4), object)); arb = arbres_connus(S); Ta = cKDTree(arb) if len(arb) else None
    res = collections.Counter(); oui, ref, fos = [], [], []; petites = STRtree(ilots) if ilots else None; larg = 2 * aire / np.maximum(Co.per, 1e-9)
    for i, f in enumerate(F):
        p, s = a[i], aire[i]
        if s < 1e-3: continue
        if s < 9 and lm[i] > .7 and Ta is not None:
            rp = f.representative_point()
            if len(Ta.query_ball_point([rp.x, rp.y], 1.5)): fos.append(f); res['cadre'] += 1; continue
        if p < .04: res['hors'] += 1; continue
        if mm[i] > .6 and larg[i] < .95: res['mur'] += 1; continue
        if petites is not None:
            rp = f.representative_point()
            if any(ilots[int(k)].buffer(.05).contains(f) for k in petites.query(rp, 'within')): ref.append(f); res['refuge'] += 1; continue
        if p > .62: oui.append(f); res['franche'] += 1
        elif p > .3 and s < 40: oui.append(f); res['petite'] += 1
        else:                                                                # face mêlée : une bordure manque, on coupe à la mesure
            g = E.intersection(box(*f.bounds).buffer(1)); d = f.intersection(g); oui.append(d); res['coupée'] += 1; gb = g.buffer(.03)
            for q in polys(f.difference(g)):
                if .02 < q.area < 45:
                    c = shapely.length(shapely.intersection(q.exterior, gb)) / q.length
                    if c > .30 or (q.area < 4 and c > .15): oui.append(q)
    R = U(oui); R = R.buffer(.015, join_style=2).buffer(-.015, join_style=2); P = []
    for q in polys(R):                                                      # trous minuscules rebouchés, éclats retirés
        if q.area < 1.2: continue
        P.append(Polygon(q.exterior, [i for i in q.interiors if Polygon(i).area > .5]))
    R = U(P).difference(U(fos + ref)); print('  faces', len(F), dict(res), 'chaussée', round(R.area), 'mesurée', round(E.area), flush=True); return E, R, ref, fos, F, dur
def charge_bati(S):
    if S.bati: B = [g for g, h, y in S.bati if h > 2.2 and g.area > 6]
    else:
        E = pickle.load(open(EQ + 'emprises.pkl', 'rb')) if os.path.exists(EQ + 'emprises.pkl') else {'l': []}; B = [g for g, h, y in E['l'] if h > 2.2 and g.area > 6 and g.intersects(S.W)]
    for p, k, g, A in S.osm:                                                 # hors des maquettes : contours OpenStreetMap
        pass
    B = U(B).buffer(.25, join_style=2).buffer(-.25, join_style=2); B = U([q for q in polys(B) if q.area > 4]).intersection(S.W.buffer(6)); return MultiPolygon(polys(B)) if polys(B) else Polygon()      # sans immeuble : surface vide, qui a tout de même un contour
def dessine(S, couches, f, ppm=4, fond=True):
    import ortho5
    b = S.S.bounds; w = int(C * ppm); im = cv2.resize(ortho5.vue(*b, 1 / ppm, False), (w, w)) if fond else np.zeros((w, w, 3), np.uint8); im = (im * .7).astype(np.uint8); o = im.copy()
    for g, col, plein in couches:
        for q in (polys(g) if plein else lignes(g) if not plein else []):
            r = [np.round((np.asarray(c.coords)[:, :2] - [b[0], b[1]]) * ppm * 16).astype(np.int32) for c in ([q.exterior, *q.interiors] if plein else [q])]
            if plein: cv2.fillPoly(o, r, col, cv2.LINE_AA, 4)
            else: cv2.polylines(o, r, False, col, 1, cv2.LINE_AA, 4)
    cv2.imwrite(f, cv2.addWeighted(o, .55, im, .45, 0), [1, 88])
# ---------- revêtements ----------
MATS = ['enrobe', 'asphalte', 'desactive', 'beton', 'dalles', 'pave', 'mosaique', 'pave_vieux', 'gore', 'gravier', 'herbe', 'terre', 'caoutchouc', 'bois', 'bordure', 'sous_bois']
OSM_ROUTE = {'asphalt': 'enrobe', 'sett': 'pave', 'unhewn_cobblestone': 'pave_vieux', 'cobblestone': 'pave_vieux', 'pebblestone': 'pave_vieux', 'paving_stones': 'dalles', 'concrete': 'beton', 'concrete:plates': 'beton', 'wood': 'bois', 'gravel': 'gravier', 'fine_gravel': 'gravier', 'compacted': 'gore', 'unpaved': 'gravier', 'dirt': 'terre', 'ground': 'terre', 'grass': 'herbe'}
OSM_PIED = {'asphalt': 'asphalte', 'chipseal': 'asphalte', 'paved': 'asphalte', 'sett': 'pave', 'unhewn_cobblestone': 'pave_vieux', 'cobblestone': 'pave_vieux', 'pebblestone': 'pave_vieux', 'paving_stones': 'dalles', 'tiles': 'dalles', 'stone': 'dalles', 'granite': 'dalles', 'concrete': 'beton', 'concrete:plates': 'beton', 'concrete:lanes': 'beton', 'fine_gravel': 'gore', 'compacted': 'gore', 'gravel': 'gravier', 'pebblestone': 'gravier', 'unpaved': 'gore', 'clay': 'gore', 'sand': 'gore', 'dirt': 'terre', 'ground': 'terre', 'earth': 'terre', 'mud': 'terre', 'woodchips': 'terre', 'grass': 'herbe', 'grass_paver': 'herbe', 'artificial_turf': 'herbe', 'wood': 'bois', 'metal': 'bois', 'metal_grid': 'bois', 'rubber': 'caoutchouc', 'tartan': 'caoutchouc', 'acrylic': 'caoutchouc'}
PATR = {'Béton Bitumineux': 'enrobe', 'Béton Bitumineux spécial': 'enrobe', 'Béton Bitumineux drainant': 'enrobe', 'Enduit Superficiel': 'enrobe', 'Asphalte': 'asphalte', 'Béton Désactivé': 'desactive', 'Béton': 'beton', 'Dalles Pavés Granit': 'dalles', 'Dalles Pavés': 'dalles', 'Dallage': 'dalles', 'Dalles Pavés autre pierre (grès, porphyre...)': 'pave', 'Pavés': 'pave', 'Sable ou stabilisé': 'gore', 'Végétation': 'herbe'}
def osm_surf(p, T, d): return T.get((p.get('surface') or '').split(';')[0], d)
VERTS = dict(landuse={'grass', 'village_green', 'flowerbed', 'forest', 'meadow', 'greenery', 'shrubs', 'vineyard', 'allotments', 'scrub;flowerbed', 'cemetery', 'orchard', 'farmland', 'plant_nursery', 'recreation_ground'}, natural={'wood', 'scrub', 'grassland', 'shrubbery', 'shrubs', 'shrub_row', 'heath'}, leisure={'garden', 'dog_park', 'golf_course'})
class Patrimoine:
    """revêtement officiel de la chaussée et de chaque trottoir, tronçon par tronçon"""
    def __init__(s, S):
        s.l = [(p, g) for p, k, g, A in S.of.get('chaussees', []) if not g.is_empty]; s.T = STRtree([g for p, g in s.l]) if s.l else None
    def pres(s, q, d=14):
        if s.T is None: return None
        k = s.T.query_nearest(q, max_distance=d); return s.l[int(k[0])] if len(k) else None
    def trottoir(s, x, z):
        r = s.pres(Point(x, z), 16)
        if not r: return None
        p, g = r; g = max(lignes(g), key=lambda l: -l.distance(Point(x, z))); u = g.project(Point(x, z)); a, b = g.interpolate(max(u - .5, 0)), g.interpolate(min(u + .5, g.length)); d = (b.x - a.x) * (z - a.y) - (b.y - a.y) * (x - a.x)
        return PATR.get(p.get('revetementtrottoirdroit' if d > 0 else 'revetementtrottoirgauche'))
def bords_libres(S, x, z, nx, nz, B, dmax):
    """distance à la première façade"""
    return rayons(np.stack([x, z], 1), np.stack([nx, nz], 1), np.array(lignes(B.boundary), object), S.TB, dmax)
def pietonnes(S, B):
    """rues piétonnes : (matière, emprise jusqu'aux façades)"""
    o = []
    for p, k, g, A in S.osm:
        if k != 'L' or p.get('highway') not in ('pedestrian', 'living_street') or not dehors(p) or est_pont(p) or p.get('area') == 'yes' or len(A[0]) < 2: continue
        if p['highway'] == 'living_street': continue
        P = np.asarray(seg(LineString(A[0]), 3.0).coords)[:, :2]; t = tangentes(P, None); N = np.stack([-t[:, 1], t[:, 0]], 1); lim = 3.5 if any(q in p.get('name', '') for q in ('Quai', 'Berge')) else 9.; w = nombre(p.get('width'))
        L = np.array(lignes(B.boundary), object); r = []
        for sg in (1, -1): d = np.minimum(rayons(P, N * sg, L, S.TB, lim), lim) + .3; d = np.minimum(d, w / 2 + 1.5) if w and w > 3 else d; r.append(P + N * sg * d[:, None])
        q = shapely.polygons(np.stack([r[0][:-1], r[0][1:], r[1][1:], r[1][:-1], r[0][:-1]], 1)); q = [x if x.is_valid else x.convex_hull for x in q]; m = osm_surf(p, OSM_PIED, None)
        if m is None or m == 'asphalte' and 'Quai' not in p.get('name', '') and 'Berge' not in p.get('name', ''):
            c = P[len(P) // 2]; m = 'pave_vieux' if c[0] < -230 and -1100 < c[1] < 260 else m or 'dalles'
        o.append((m, U(q), p))
    return o
def a_priori(S, B, R):
    """surfaces connues d'avance, de la plus sûre à la moins sûre : (classe, matière, géométrie)"""
    o = collections.defaultdict(list); W = S.W
    def met(c, m, g):
        g = g.intersection(W) if g is not None else None
        if g is not None and not g.is_empty: o[(c, m)].append(g)
    parc, bois, fleuve = [], [], []
    for p, k, g, A in S.of.get('plan_eau_detail', []):
        if p.get('type_surface') != "cours d'eau": met('bassin', 'eau', g)
    for p, k, g, A in S.osm:
        if k == 'A' and dehors(p) and 'building' not in p and not est_pont(p):
            h = p.get('highway'); l = p.get('leisure'); n = p.get('natural'); u = p.get('landuse')
            if p.get('water') == 'river' or p.get('waterway') == 'riverbank': fleuve.append(g); continue
            if p.get('water') in ('basin', 'pond', 'fountain', 'reflecting_pool', 'lake') or p.get('amenity') == 'fountain' and g.area > 6: met('bassin', 'eau', g); continue
            if h in ('pedestrian', 'footway') and p.get('footway') is None and (p.get('area') == 'yes' or int(p['_id'][1:]) % 2 == 1): met('place', osm_surf(p, OSM_PIED, 'dalles' if p.get('place') == 'square' or h == 'pedestrian' else 'asphalte'), g)
            elif p.get('place') == 'square' and p.get('surface'): met('place2', osm_surf(p, OSM_PIED, 'asphalte'), g)
            elif p.get('amenity') == 'parking' and p.get('parking', 'surface') in ('surface', 'street_side', 'lane'): met('parking', osm_surf(p, OSM_ROUTE, 'enrobe'), g)
            elif l == 'playground': met('jeu', osm_surf(p, OSM_PIED, 'caoutchouc'), g)
            elif l == 'pitch': met('jeu', osm_surf(p, OSM_PIED, {'tennis': 'caoutchouc', 'basketball': 'caoutchouc', 'boules': 'gore', 'soccer': 'herbe', 'multi': 'caoutchouc'}.get((p.get('sport') or '').split(';')[0], 'gore')), g)
            elif u in VERTS['landuse'] or n in VERTS['natural'] or l in VERTS['leisure']:
                (bois if n in ('wood', 'scrub') or u == 'forest' else []).append(g); met('bois' if n in ('wood', 'scrub') or u == 'forest' else 'vert', 'sous_bois' if n == 'wood' or u == 'forest' else 'herbe', g)
            elif l == 'park': parc.append(g)
            elif u == 'railway' or p.get('railway') == 'yard': met('voie_ferree', 'gravier', g)
        elif k == 'L' and dehors(p) and not est_pont(p):
            h = p.get('highway')
            if h == 'cycleway' and p.get('cycleway') != 'crossing' and p.get('footway') is None: met('cyclable', osm_surf(p, OSM_ROUTE, 'enrobe'), g.buffer((nombre(p.get('width')) or (2.6 if p.get('oneway') != 'yes' else 1.8)) / 2, cap_style='flat'))
            elif h in ('footway', 'path', 'track', 'bridleway') and p.get('footway') not in ('sidewalk', 'crossing', 'traffic_island', 'link'): met('allee', osm_surf(p, OSM_PIED, 'gore' if h != 'track' else 'gravier'), g.buffer((nombre(p.get('width')) or {'footway': 2.4, 'path': 1.5, 'track': 2.8}.get(h, 1.5)) / 2))
            elif p.get('railway') in ('rail', 'light_rail', 'narrow_gauge') and not p.get('service') == 'siding': met('voie_ferree', 'gravier', g.buffer(2.6, cap_style='flat'))
    if fleuve: met('eau', 'eau', U(fleuve).intersection(eau_relief(S)))
    dej = Polygon()
    for m, g in lieux.surfaces(S.I, S.J): met('main', m, g.difference(dej)); dej = U([dej, g])
    return {k: U(l) for k, l in o.items()}, U(parc), U(bois)
def relief(x, z): return R1.sol(x, z)
def eau_relief(S, y=None):
    """les plans d'eau du relief (niveau connu)"""
    b = S.W.bounds; m = cv2.morphologyEx(R1.masque('eau', *b), cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); return vecteur(m, b[0] - .5, b[1] - .5, 1.0, .5, 60) if m.any() else Polygon()
class Photo:
    """couleur et part de verdure d'une face, lues sur la photo à 10 cm ; ombre, véhicules et houppiers écartés"""
    def __init__(s, S, pas=.1):
        import ortho5
        s.S = S; s.pas = pas; b = S.W.bounds; s.x0, s.z0 = b[0], b[1]; s.im = ortho5.vue(*b, pas, False)
        for x, z, r in houppiers(S): cv2.circle(s.im, (int((x - s.x0) / pas), int((z - s.z0) / pas)), int(r / pas), (0, 0, 0), -1)      # sous les arbres connus, on ne sait rien
    def fenetre(s, g):
        b = g.bounds; h, w = s.im.shape[:2]; i0, j0 = max(0, int((b[0] - s.x0) / s.pas)), max(0, int((b[1] - s.z0) / s.pas)); i1, j1 = min(w, int((b[2] - s.x0) / s.pas) + 2), min(h, int((b[3] - s.z0) / s.pas) + 2); return i0, j0, i1, j1
    def lit(s, g):
        """(nombre de pixels, part verte, part à l'ombre, couleur RVB au soleil ou None, à l'ombre ou None)"""
        i0, j0, i1, j1 = s.fenetre(g)
        if i1 <= i0 or j1 <= j0: return 0, 0, 0, None, None
        k = max(1, int(math.sqrt((i1 - i0) * (j1 - j0)) // 180)); im = s.im[j0:j1:k, i0:i1:k].astype(np.float32); p = s.pas * k; m = np.zeros(im.shape[:2], np.uint8); o = np.array([s.x0 + i0 * s.pas + p / 2, s.z0 + j0 * s.pas + p / 2]); q = lambda c: np.round((np.asarray(c.coords)[:, :2] - o) / p * 16).astype(np.int32)
        for a in polys(g): cv2.fillPoly(m, [q(a.exterior)] + [q(i) for i in a.interiors], 1, shift=4)
        L = im @ np.array([.11, .59, .30], np.float32); m = (m > 0) & (L > 1); n = int(m.sum())
        if n < 4: return n, 0, 0, None, None
        ex = 2 * im[..., 1] - im[..., 0] - im[..., 2]; v = (ex > 12) & (ex > .08 * L) & m; sh = ((im[..., 0] > 1.06 * im[..., 2]) & (L < 95) | (L < 46)) & m & ~v; a = m & ~v & ~sh; med = lambda t: np.median(im[t], 0)[::-1] if t.sum() > max(5, .02 * n) else None; return n, v.sum() / n, sh.sum() / n, med(a), med(sh)
# couleur vraie d'une surface (réflectance, 0..1 linéaire) d'après la photo : l'enrobé ancien au soleil (120 sur la photo) renvoie 12,5 % de la lumière
def reflet(c): return .125 * (np.asarray(c, float) / 120.) ** 2.2
def reflet_ombre(c, ref): return .125 * (np.asarray(c, float) / np.asarray(ref, float)) ** 2.2
DEF = {'enrobe': (.118, .118, .120), 'asphalte': (.150, .148, .146), 'desactive': (.30, .275, .24), 'beton': (.29, .28, .26), 'dalles': (.30, .285, .265), 'pave': (.20, .19, .178), 'mosaique': (.20, .19, .178), 'pave_vieux': (.17, .155, .135), 'gore': (.36, .255, .195), 'gravier': (.34, .30, .245), 'herbe': (.062, .092, .026), 'terre': (.155, .115, .078), 'caoutchouc': (.28, .11, .09), 'bois': (.20, .15, .105), 'bordure': (.32, .31, .29), 'sous_bois': (.095, .072, .045)}
BORNES = {'enrobe': (.055, .24, .10), 'asphalte': (.08, .30, .12), 'herbe': (.03, .16, 9), 'gore': (.12, .55, 9), 'pave_vieux': (.09, .32, .2), 'sous_bois': (.03, .14, 9), 'caoutchouc': (.10, .5, 9), 'gravier': (.12, .55, .35), 'terre': (.06, .3, .5)}   # clarté mini, maxi, écart de teinte admis
def teinte(m, soleil, ombre, refo, sur=False):
    """couleur d'une face : la photo si elle est crédible, sinon la valeur courante de la matière"""
    d = np.array(DEF[m]); c = reflet(soleil) if soleil is not None else reflet_ombre(ombre, refo) if ombre is not None and refo is not None else None
    if c is None: return d
    L = c @ [.2126, .7152, .0722]; a, b, s = BORNES.get(m, (.10, .62, .20)); L2 = min(max(L, a), b)
    if soleil is None: Ld = d @ [.2126, .7152, .0722]; L2 = min(max(L2, .72 * Ld), 1.35 * Ld)      # à l'ombre, la clarté est mal connue; c = c * L2 / max(L, 1e-4)
    if sur and m in ('enrobe', 'asphalte'): s = .5                                                 # vaste surface bien vue au soleil : un enrobé rouge est rouge
    if s < 9: g = c.mean(); c = g + np.clip(c - g, -s * g, s * g)            # enrobés et pavés gris : la teinte reste presque neutre
    k = .85 if soleil is not None else .30; c = d * (1 - k) + c * k
    if m in ('dalles', 'pave', 'mosaique', 'pave_vieux', 'beton', 'desactive', 'bordure', 'bois'): c[0] = min(c[0], 1.14 * c[1]); c[2] = min(max(c[2], .72 * c[1]), 1.03 * c[1])      # une pierre n'est ni rose ni bleue : c'était un store
    return np.clip(c, .01, .8)
def matiere_photo(soleil, ombre, vert, refo):
    """revêtement probable d'un sol privé ou mal renseigné, d'après sa couleur"""
    if vert > .55: return 'herbe'
    c = reflet(soleil) if soleil is not None else reflet_ombre(ombre, refo) if ombre is not None and refo is not None else None
    if c is None: return 'beton'
    L = float(c @ [.2126, .7152, .0722]); r, g, b = c / max(L, 1e-4)
    if r - b < .22: return 'enrobe' if L < .165 else 'asphalte' if L < .23 else 'beton'
    if r - g > .30: return 'gore' if L > .13 else 'terre'
    return 'terre' if L < .13 else 'gore' if L < .36 else 'gravier'
def large(g): return 2 * g.area / max(g.length, 1e-6)
def sur(L, g, T, tol=.03):
    """longueur du contour de g posée sur les lignes L, et nombre de lignes distinctes"""
    k = T.query(g, 'dwithin', tol); 
    if not len(k): return 0., []
    l = [(shapely.length(shapely.intersection(g.exterior, L[int(j)].buffer(tol, cap_style='flat'))), int(j)) for j in k]; l = [q for q in l if q[0] > .12]; return sum(q[0] for q in l), [j for _, j in l]
def vecteur(m, x0, z0, pas, tol, aire):
    """masque -> polygones aux bords lissés"""
    f = cv2.GaussianBlur(cv2.resize(m.astype(np.uint8) * 255, None, fx=2, fy=2, interpolation=cv2.INTER_LINEAR), (0, 0), 1.6); cs, hi = cv2.findContours((f > 127).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
    if hi is None: return Polygon()
    k = pas / 2; o = np.array([x0 + k / 2, z0 + k / 2]); L = [cv2.approxPolyDP(c, tol / k, True)[:, 0] * k + o for c in cs]; h = hi[0]; ext = []
    for i, c in enumerate(L):
        if h[i][3] >= 0 or len(c) < 3: continue
        t = []; j = h[i][2]
        while j >= 0:
            if len(L[j]) > 2 and Polygon(L[j]).area > aire: t.append(L[j])
            j = h[j][0]
        p = Polygon(c, t).buffer(0)
        if p.area > aire: ext.append(p)
    return U(ext)
ORDRE = ['main', 'eau', 'bassin', 'cyclable', 'allee', 'jeu', 'vert', 'bois', 'place', 'pieton', 'place2', 'voie_ferree']
def classe(S, B, V, R, ref, fos, F, dur, ph):
    """étage 2 : toutes les autres faces. Renvoie [(classe, matière, géométrie)], marches [(face, lignes)], lignes de marches"""
    t0 = time.time(); dit = lambda *a: print('   ', round(time.time() - t0, 1), 's', *a, flush=True); S.TB = STRtree(np.array(lignes(B.boundary), object)); AP, parc, bois = a_priori(S, B, R); pat = Patrimoine(S); dit('a priori')
    for m, g, p in pietonnes(S, B): AP[('pieton', m)] = U([AP.get(('pieton', m)), g])
    veg = U([g for (c, m), g in AP.items() if c in ('vert', 'bois', 'jeu')] + [parc]); vb = veg.buffer(3) if not veg.is_empty else veg
    for k in [k for k in AP if k[0] == 'allee']: AP[k] = AP[k].intersection(vb)
    pri = sorted([(ORDRE.index(c), c, m, g) for (c, m), g in AP.items() if c in ORDRE and not g.is_empty], key=lambda q: q[0]); pri = [(o, 'place' if c == 'main' else c, m, g) for o, c, m, g in pri]; dit('piétonnes')
    N = []; prises = STRtree(ref + fos) if ref or fos else None; Rm = np.array(morcelle(R), object); Rt = STRtree(Rm); shapely.prepare(Rm); Fa = np.array(F, object); i, j = Rt.query(Fa, predicate='intersects'); tou = collections.defaultdict(list); [tou[a].append(b) for a, b in zip(i.tolist(), j.tolist())]
    for k, f in enumerate(F):
        if prises is not None and any((ref + fos)[int(q)].buffer(.02).contains(f) for q in prises.query(f.representative_point(), 'within')): continue
        q = f.difference(shapely.union_all(Rm[tou[k]])) if k in tou else f
        N += [z for z in polys(q) if z.area > .004]
    dit('faces', len(N)); Co = Contours(N); ml = [LineString(a[:, :2]) for a, t in S.L.get('marche', [])]; pm, km = Co.sur(np.array(ml, object)); pw, _ = Co.sur(np.array(S.lig('mur', None, .4), object)); pl, _ = Co.sur(np.array(S.lig('limite'), object)); pr_, _ = Co.sur(np.array(lignes(R.boundary), object)); pc, _ = Co.sur(np.array(S.lig('mur', None) + S.lig('habl', (5,)) + lignes(B.boundary), object)); arb = arbres_connus(S); Ta = cKDTree(arb) if len(arb) else None
    parts = [part(N, g) for _, _, _, g in pri]; dit('parts'); aire = shapely.area(N); larg = 2 * aire / np.maximum(Co.per, 1e-9); rps = np.array([f.representative_point().coords[0] for f in N]); deb = np.searchsorted(Co.f, np.arange(len(N) + 1)); out, mar, reste, res = [], [], [], collections.Counter()
    for i, q in enumerate(N):
        a, w = aire[i], larg[i]
        if pm[i] > 0 and a < 90:
            js = sorted(set(km[deb[i]:deb[i + 1]].tolist()) - {-1})
            if len(js) >= 2 and pm[i] > .24 and w < 7 or len(js) == 1 and pm[i] > .42 and w < .5: mar.append((q, js)); res['marche'] += 1; continue
        if pw[i] > .62 and w < .95 and a < 200: out.append(('mur', 'mur', q)); res['mur'] += 1; continue
        p = [k for k, x in enumerate(parts) if x[i] > .02 or x[i] * a > 6]; fort = next((k for k in p if parts[k][i] > (.82 if pri[k][1] != 'eau' else .93) and (1 - parts[k][i]) * a < (70 if pri[k][1] != 'eau' else 12)), None)
        if fort is not None and pri[fort][1] in ('eau', 'bassin'): out.append((pri[fort][1], 'eau', q)); continue
        if a < 9 and pl[i] > .7 and Ta is not None and len(Ta.query_ball_point(rps[i], 1.7)): out.append(('fosse', 'terre', q)); res['fosse'] += 1; continue
        if w < .46 and a < 60 and w > .05:
            if pr_[i] > .3: out.append(('bordure', 'bordure', q)); res['bordure'] += 1; continue
            if w > .1: reste.append((q, 'bande', i)); res['bande'] += 1; continue
        for k in (p if fort is None else [k for k in p if k < fort]):        # face mêlée : découpée par les surfaces connues, de la plus sûre à la moins sûre
            if q.is_empty: break
            for z in polys(q.intersection(pri[k][3])):
                if z.area > .6 and large(z) > (.9 if pri[k][1] in ('eau', 'bassin') else .3 if fort is not None else .12): out.append((pri[k][1], pri[k][2], z)); q = q.difference(z.buffer(.001, join_style=2)); res['découpée'] += 1
        if fort is not None: out += [(pri[fort][1], pri[fort][2], z) for z in polys(q) if z.area > .01]; res['franche'] += 1; continue
        reste += [(z, None, i) for z in polys(q) if z.area > .01]
    dit('hors chaussée', len(N), dict(res))
    # ---------- ce qui reste : public s'il touche la rue de proche en proche sans mur ni clôture ; sinon cour, et la verdure vient de la photo
    im = cv2.resize(ph.im, None, fx=.1, fy=.1, interpolation=cv2.INTER_AREA).astype(np.float32); L = im @ np.array([.11, .59, .30], np.float32); ex = 2 * im[..., 1] - im[..., 0] - im[..., 2]; v = ((ex > 9) & (ex > .07 * L)).astype(np.uint8); hp = houppiers(S); [cv2.circle(v, (int(x - ph.x0), int(z - ph.z0)), int(math.ceil(r + 1)), 0, -1) for x, z, r in hp]; v = cv2.medianBlur(v, 5); gv = vecteur(v, ph.x0, ph.z0, 1.0, .5, 25)
    G = [q for q, n, i in reste]; Gd = np.array(G + [g for c, m, g in out if c in ('pieton', 'place', 'bordure', 'refuge', 'cyclable', 'place2')], object); T = STRtree(Gd); close = U([l.buffer(.05, cap_style='flat') for l in S.lig('mur') + S.lig('habl', (5,))]); dR = np.full(len(Gd), 99.)
    ii, jj, dd = Rt.query(shapely.points([g.representative_point().coords[0] for g in Gd]), 'dwithin', 14)[0], None, None
    pub = np.zeros(len(Gd), bool); pub[len(G):] = True; dR = np.array([shapely.distance(Rm[Rt.nearest(g)], g) if len(Rm) else 99. for g in Gd]); pub[:len(G)] = dR[:len(G)] < .06; vois = [None] * len(Gd); front = [int(k) for k in np.where(pub)[0]]
    while front:                                                             # propagation : arête commune d'au moins 0,8 m, libre de mur
        k = front.pop(); g = Gd[k]
        for j in T.query(g, 'dwithin', .03):
            j = int(j)
            if pub[j] or j == k or dR[j] > 11: continue
            c = shapely.intersection(Gd[j].exterior, g.buffer(.04)); c = c.difference(close) if not close.is_empty else c
            if c.length > .8: pub[j] = True; front.append(j)
    dit('public', int(pub[:len(G)].sum()), 'sur', len(G))
    for (q, note, i), pu, d in zip(reste, pub, dR):
        if note == 'bande': out.append(('bande', 'dalles' if pu else 'cour', q)); continue
        b, pr = (q, Polygon()) if pu and (q.area < 400 or d < .06 and q.area < 900) else (Polygon(), q)
        if pu and b.is_empty: z = shapely.union_all([r for r in Rm[Rt.query(q, 'dwithin', 10)]]).buffer(10); b = q.intersection(z); pr = q.difference(z)
        if not parc.is_empty and not pr.is_empty: e = pr.intersection(parc); out += [('vert', 'herbe', z) for z in polys(e) if z.area > .3]; pr = pr.difference(parc)
        for z in polys(b):
            if z.area > .02: rp = z.representative_point(); out.append(('trottoir', pat.trottoir(rp.x, rp.y) or 'asphalte', z))
        for z in polys(pr):
            if z.area < .05: continue
            for y in polys(z.intersection(gv)) if z.area > 20 else ():
                if y.area > 12: out.append(('vert', 'herbe', y)); z = z.difference(y)
            out += [('cour', 'cour', y) for y in polys(z) if y.area > .02]
    out += [('refuge', 'asphalte', q) for q in ref] + [('fosse', 'terre', q) for q in fos]
    dit('classes', dict(collections.Counter(c for c, _, _ in out))); return out, mar, ml
# ---------- assemblage ----------
def hauteur_bordure(S, R):
    """hauteurs de bordure mesurées : points (x, z, h), altitude d'un point levé côté trottoir moins celle du plus proche côté rue"""
    P = S.leve
    if not len(P) or R.is_empty: return np.zeros((0, 3))
    pt = shapely.points(P[:, :2]); Rm = np.array([g for q in polys(R) for r in [q.exterior, *q.interiors] for g in lignes(seg(LineString(r.coords), 40))], object); d = np.full(len(P), 9.); i, dd = STRtree(Rm).query_nearest(pt, max_distance=.7, return_distance=True, all_matches=False); d[i[0]] = dd
    k = d < .7; P, d, pt = P[k], d[k], pt[k]
    if len(P) < 20: return np.zeros((0, 3))
    shapely.prepare(R); s = np.where(shapely.contains(R, pt), -d, d); e, r = s > .1, s <= .03
    if e.sum() < 5 or r.sum() < 5: return np.zeros((0, 3))
    dd, j = cKDTree(P[r][:, :2]).query(P[e][:, :2]); ok = dd < .75; E = P[e][ok]; h = E[:, 2] - P[r][j[ok], 2]; ok = (h > -.02) & (h < .27); E, h = E[ok], np.clip(h[ok], 0, .24)
    if len(E) < 5: return np.zeros((0, 3))
    T = cKDTree(E[:, :2]); return np.c_[E[:, :2], [np.percentile(h[k], 70) for k in T.query_ball_point(E[:, :2], 2.0)]]
def altitudes(S, a):
    """complète les altitudes manquantes d'une ligne levée (points levés à moins de 8 cm, puis interpolation) ; None si rien"""
    a = a.copy(); y = a[:, 2]
    if S.Tl is not None:
        for i in np.where(~np.isfinite(y))[0]:
            d, k = S.Tl.query(a[i, :2])
            if d < .08: y[i] = S.leve[k, 2]
    ok = np.isfinite(y)
    if not ok.any(): return None
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(a[:, :2], axis=0).T))]; a[:, 2] = np.interp(s, s[ok], y[ok]); return a
def escaliers(S, mar, ml):
    """chaque giron avec l'altitude de ses sommets : [(contour (n, 3) x z y, arêtes de contremarche [(i, h bas, h haut)…])]"""
    al = [altitudes(S, a) for a, t in S.L.get('marche', [])]; G = [LineString(a[:, :2]) for a, t in S.L.get('marche', [])]; out = []; sans = 0
    voisins = collections.defaultdict(list); [voisins[j].append(k) for k, (q, js) in enumerate(mar) for j in js]
    # lignes sans altitude : entre leurs voisines, sinon le relief
    ym = [float(np.mean(a[:, 2])) if a is not None else None for a in al]
    for t in range(3):
        for j in range(len(ym)):
            if ym[j] is None:
                v = [ym[i] for k in voisins[j] for i in mar[k][1] if i != j and ym[i] is not None]
                if len(v) >= 2: ym[j] = float(np.mean(v))
    def yl(j, p):
        if al[j] is None: return np.full(len(p), ym[j]) if ym[j] is not None else relief(p[:, 0], p[:, 1]) + .1
        a = al[j]; s = np.r_[0, np.cumsum(np.hypot(*np.diff(a[:, :2], axis=0).T))]; u = shapely.line_locate_point(G[j], shapely.points(p)); return np.interp(u, s, a[:, 2])
    for q, js in mar:
        c = np.asarray(q.exterior.coords)[:-1, :2]; pts = shapely.points(c); D = np.array([shapely.distance(pts, G[j]) for j in js]); mid = (c + np.roll(c, -1, 0)) / 2; Dm = np.array([shapely.distance(shapely.points(mid), G[j]) for j in js]); Y = np.array([yl(j, c) for j in js]); moy = Y.mean(1)
        bas, haut = [k for k in range(len(js)) if moy[k] <= moy.min() + .035], [k for k in range(len(js)) if moy[k] > moy.min() + .035]
        if not haut: y = Y[D.argmin(0), np.arange(len(c))]; out.append((np.c_[c, y], [])); continue
        gi = large(q); db, dh = D[bas].min(0), D[haut].min(0); yb = Y[bas][D[bas].argmin(0), np.arange(len(c))]; yh = Y[haut][D[haut].argmin(0), np.arange(len(c))]; dy = float(np.median(yh - yb)); r = min(max(dy, .02), .19) if gi < .62 else min(max(dy, .02), .15)
        if dy > .42: r = .16                                                 # une marche manque au plan : giron en pente
        t = db / np.maximum(db + dh, 1e-6); y = yb + (yh - r - yb) * t; ar = [(int(i), float(y[i]), float(y[(i + 1) % len(c)]), float(yh[i]), float(yh[(i + 1) % len(c)])) for i in np.where(Dm[haut].min(0) < .03)[0]]; out.append((np.c_[c, y], ar))
    return out
@functools.lru_cache(1)
def _tabliers():
    """contours exacts des tabliers de pont de la maquette 2018, toute la ville"""
    import glob
    o = []; f0 = EQ + 'tabliers.pkl'
    if os.path.exists(f0): return pickle.load(open(f0, 'rb'))
    for f in sorted(glob.glob('/home/claude/raw/pkl/pont_?.pkl')):
        for ob in pickle.load(open(f, 'rb')):
            g = U([Polygon(q['rings'][0][:, [0, 2]]).buffer(.03) for q in ob['surfs'] if len(q['rings'][0]) > 3])
            if g.area > 12: o.append(g)
    if o: pickle.dump(o, open(f0 + '.tmp', 'wb'), protocol=5); os.replace(f0 + '.tmp', f0)
    return o
def tablier_relief(S):
    """là où le relief publié a un tablier"""
    b = S.W.bounds; m = R1.masque('p', *b); m = cv2.dilate(m, np.ones((3, 3), np.uint8)); return vecteur(m, b[0] - .5, b[1] - .5, 1.0, .5, 30) if m.any() else Polygon()
def ponts(S, V, F):
    """étage des ponts : [(classe, matière, géométrie)], chaussée du tablier"""
    D = U([g for g in _tabliers() if g.intersects(S.W)] + [g for p, k, g, A in S.of.get('ponts', []) if g.area > 40])
    if D.is_empty: return [], Polygon()
    D = U([q for q in polys(D.intersection(tablier_relief(S)).intersection(S.W)) if q.area > 20])
    if D.is_empty: return [], Polygon()
    vp = [v for v in V if v.pont]; E = U([emprise(v) for v in vp]).intersection(D); G = [z for f in F if f.intersects(D) for z in polys(f.intersection(D)) if z.area > .01]; vu = U(G); G += [z for z in polys(D.difference(vu.buffer(.01))) if z.area > .05]; a = part(G, E); R = U([g if a[i] > .6 else g.intersection(E) if a[i] > .04 else Polygon() for i, g in enumerate(G)]); R = U([Polygon(q.exterior, [t for t in q.interiors if Polygon(t).area > .5]) for q in polys(R.buffer(.02, join_style=2).buffer(-.02, join_style=2)) if q.area > 2])
    pi = U([g.buffer((nombre(p.get('width')) or 2.4) / 2, cap_style='flat') for p, k, g, A in S.osm if k == 'L' and p.get('highway') == 'cycleway' and est_pont(p)]).intersection(D).difference(R); reste = D.difference(R).difference(pi); bois = U([g.buffer(4) for p, k, g, A in S.osm if k == 'L' and est_pont(p) and p.get('highway') in ('footway', 'pedestrian', 'path') and p.get('surface') == 'wood']); o = [('chaussee', 'enrobe', q) for q in polys(R)] + [('cyclable', 'enrobe', q) for q in polys(pi) if q.area > .5]
    o += [('trottoir', 'bois', q) for q in polys(reste.intersection(bois)) if q.area > .1] + [('trottoir', 'asphalte', q) for q in polys(reste.difference(bois)) if q.area > .1]; return o, R
def bateaux(S, R):
    """bordures abaissées relevées dans OpenStreetMap, débouchés des rues piétonnes et des pistes : (x, z, rayon)"""
    o = [(g.x, g.y, 1.7) for p, k, g, A in S.osm if k == 'P' and p.get('barrier') == 'kerb' and p.get('kerb') in ('lowered', 'flush', None)]
    for p, k, g, A in S.osm:
        if k == 'L' and p.get('highway') in ('pedestrian', 'cycleway') and len(A[0]) > 1 and dehors(p):
            for q in (A[0][0], A[0][-1]):
                if R.distance(Point(q)) < 1.5: o.append((*q, 3.2 if p['highway'] == 'pedestrian' else 1.6))
    return np.array(o).reshape(-1, 3)
PAL = 24
def fabrique(I, J):
    t = time.time(); S = Source(I, J); B = charge_bati(S); V = voies(S); il = largeurs(S, V, B); pk = U([g for p, k, g, A in S.osm if k == 'A' and p.get('amenity') == 'parking' and p.get('parking', 'surface') in ('surface', 'street_side', 'lane') and dehors(p)]); E, R, ref, fos, F, dur = chaussees(S, B, V, il, pk); ph = Photo(S); K, mar, ml = classe(S, B, V, R, ref, fos, F, dur, ph)
    # revêtement de la chaussée : celui du tronçon officiel, sinon OpenStreetMap ; une matière par voie, partagée à la mesure
    pat = Patrimoine(S); Rm = collections.defaultdict(list); sp = {}
    for v in V:
        if v.pont: continue
        q = v.g.interpolate(.5, normalized=True); r = pat.pres(q, 6); o = osm_surf(v.p, OSM_ROUTE, None); m = PATR.get(r[0].get('revetementchaussee')) if r and v.t <= 6 else None
        m = o if o in ('pave', 'pave_vieux', 'dalles', 'beton', 'gore', 'gravier', 'terre', 'herbe') else m or o or 'enrobe'; m = 'enrobe' if m == 'asphalte' else m; v.of = m
        Rm[m].append(emprise(v, False))
    reste = R
    noir = U(Rm.pop('enrobe', []))
    for m, l in Rm.items():
        g = U(l).difference(noir).intersection(reste); g = U([q for q in polys(g) if q.area > 8])
        if not g.is_empty: K += [('chaussee', m, q) for q in polys(g)]; reste = reste.difference(g)
    # la chaussée est coupée tous les 24 m pour suivre les changements de teinte de l'enrobé ? non : la carte de teinte s'en charge
    K += [('chaussee', 'enrobe', q) for q in polys(reste)]
    # référence de l'ombre : médiane des enrobés à l'ombre
    omb = [ph.lit(q) for q in morcelle(R, 24)[::7]]; o = np.array([x[4] for x in omb if x[4] is not None]); refo = np.median(o, 0) if len(o) > 4 else np.array([54., 57., 66.]); out = collections.defaultdict(list); T = []
    for c, m, q in K:
        n, vert, sh, so, om = ph.lit(q) if q.area > .15 else (0, 0, 0, None, None)
        if m == 'cour': m = matiere_photo(so, om, vert, refo)
        if c in ('eau', 'bassin', 'mur'): out[(c, m, 0)].append(q); continue
        if c == 'chaussee' and m == 'enrobe' or n < 60 and c not in ('bande', 'place', 'pieton'): col = np.array(DEF[m])
        else: col = teinte(m, so if vert < .5 or m in ('herbe', 'sous_bois') else None, om if vert < .5 else None, refo, so is not None and n * (1 - sh - vert) > 1500 and q.area > 14)
        T.append((c, m, q, col))
    # palette : teintes proches réunies, matière par matière ; les petites faces prennent la teinte d'une grande
    pal = [(1., 1., 1.)]
    for m in sorted({m for _, m, _, _ in T}):
        l = [x for x in T if x[1] == m]; a = np.array([x[2].area for x in l]); X = np.log(np.array([x[3] for x in l])); Y = np.c_[X.mean(1) / .17, (X[:, 0] - X[:, 2]) / .22, (X[:, 0] + X[:, 2] - 2 * X[:, 1]) / .26]; c = []
        for i in np.argsort(-a):                                             # du plus grand au plus petit
            d = [np.abs(Y[i] - Y[k]).max() for k, _ in c]; q = int(np.argmin(d)) if d else -1; lim = 1. if a[i] > 25 else 1.6 if a[i] > 4 else 2.6
            if q >= 0 and (d[q] < lim or len(c) > 14): c[q][1].append(i)
            else: c.append((i, [i]))
        for _, ix in c: w = a[ix]; v = np.exp((X[ix] * w[:, None]).sum(0) / w.sum()); pal.append(tuple(float(u) for u in v)); [out[(l[i][0], m, len(pal) - 1)].append(l[i][2]) for i in ix]
    classes = [(c, m, t_, U(l)) for (c, m, t_), l in out.items()]; esc = escaliers(S, mar, ml); hb = hauteur_bordure(S, R); Kp, Rp = ponts(S, V, F)
    EXC = lieux.exclus(); hs = lambda a: EXC.contains(Point(a[len(a) // 2][:2]))                       # rien dans les sites de l'équipe MONUMENTS
    voies_ = [dict(p=v.p, t=v.t, P=v.P, s=v.s, c=[tuple(q) for q in np.round(v.P, 3)], pont=v.pont, st=v.st, XZ=v.XZ, N=v.N, w=v.w, n=v.n, mat=v.of, lien=v.lien, cote=v.cote) for v in V]
    o = dict(I=I, J=J, B=B, R=R, classes=classes, palette=pal, escaliers=esc, marches=[q for q, _ in mar], bordures=hb, voies=voies_, murs=[(a, t_) for a, t_ in S.L.get('mur', []) if not hs(a)], clotures=[a for a, t_ in S.L.get('habl', []) if t_ == 5 and not hs(a)], refo=refo, fosses=fos, ponts=[(c, m, 0, U([q for c2, m2, q in Kp if (c2, m2) == (c, m)])) for c, m in sorted({(c, m) for c, m, _ in Kp})], R_pont=Rp, bateaux=bateaux(S, R))
    os.makedirs(EQ + 'plan', exist_ok=True); f = f'{EQ}plan/{I}_{J}.pkl'; pickle.dump(o, open(f + '.tmp', 'wb'), protocol=5); os.replace(f + '.tmp', f); print(I, J, 'classes', len(classes), 'teintes', len(pal), 'girons', len(esc), 'hauteurs de bordure', len(hb), 'médiane', np.median(hb[:, 2]).round(3) if len(hb) else None, 'voies', len(V), round(time.time() - t), 's', os.path.getsize(f) // 1024, 'Ko', flush=True); return S, o
COL = dict(chaussee=(60, 60, 255), trottoir=(200, 200, 60), place=(60, 200, 255), pieton=(255, 120, 200), place2=(90, 160, 220), vert=(60, 220, 60), bois=(30, 140, 30), allee=(80, 160, 255), cour=(160, 120, 120), mur=(0, 0, 0), bordure=(255, 255, 255), bande=(255, 0, 255), fosse=(0, 90, 160), refuge=(0, 255, 255), eau=(255, 80, 0), bassin=(255, 160, 0), cyclable=(0, 200, 0), jeu=(180, 0, 255), voie_ferree=(90, 90, 90))
def controle(S, o, f, ppm=4):
    """à gauche les classes sur la photo, à droite les couleurs retenues"""
    dessine(S, [(g, COL.get(c, (128, 128, 128)), 1) for c, m, t, g in o['classes']] + [(q, (0, 160, 255), 1) for q in o['marches']] + [(U([g.boundary for c, m, t, g in o['classes']]), (0, 0, 0), 0)], f, ppm)
    s = lambda c: tuple(int(255 * min(1, 1.055 * max(x, .0031) ** (1 / 2.4) - .055)) for x in c[::-1]); a = cv2.imread(f); b = S.S.bounds; im = np.full_like(a, 235)
    for c, m, t, g in o['classes']:
        if c == 'mur': col = (30, 30, 30)
        elif c in ('eau', 'bassin'): col = (110, 90, 50)
        else: col = s(o['palette'][t])
        for q in polys(g): cv2.fillPoly(im, [np.round((np.asarray(r.coords)[:, :2] - [b[0], b[1]]) * ppm * 16).astype(np.int32) for r in [q.exterior, *q.interiors]], col, cv2.LINE_AA, 4)
    for q in o['marches']: cv2.polylines(im, [np.round((np.asarray(q.exterior.coords) - [b[0], b[1]]) * ppm * 16).astype(np.int32)], True, (40, 40, 160), 1, cv2.LINE_AA, 4)
    cv2.imwrite(f.replace('.jpg', '_c.jpg'), im, [1, 88])
if __name__ == '__main__':
    A = sys.argv[1:]; im = '--image' in A
    for a in A:
        if a.startswith('--'): continue
        I, J = map(int, a.split('_')); S, o = fabrique(I, J)
        if im: controle(S, o, f'/tmp/rues/plan_{I}_{J}.jpg')
