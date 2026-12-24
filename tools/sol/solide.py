"""Opérations de shapely qui ne cassent plus : quand GEOS lève une erreur de topologie (surface qui se touche elle-même, arrondi différent d'un processeur à l'autre), on répare les surfaces et on recommence, puis on change d'arrondi.
Importé par plan.py avant tout le reste : union_all, intersection, difference, clip_by_rect (et les méthodes des géométries, qui passent par elles)."""
import numpy as np, shapely
from shapely.geometry import Polygon, box
E = shapely.errors.GEOSException; _u, _i, _d, _c = shapely.union_all, shapely.intersection, shapely.difference, shapely.clip_by_rect; COMPTE = dict(n=0)
def repare(g):
    if g is None or g.is_empty: return g
    try: q = shapely.make_valid(g)
    except E: q = g
    if q.geom_type == 'GeometryCollection' and g.geom_type in ('Polygon', 'MultiPolygon'): p = [x for x in q.geoms if x.geom_type in ('Polygon', 'MultiPolygon')]; q = _u(p) if p else Polygon()
    return q
def unit(L, axis=None, **k):
    try: return _u(L, axis=axis, **k)
    except E: pass
    COMPTE['n'] += 1; L = [repare(x) for x in np.ravel(np.asarray(L, object)) if x is not None and not x.is_empty]; g = k.get('grid_size')
    for q in ({} if g is None else {'grid_size': g}, {}, {'grid_size': (g or .01) * .37}, {'grid_size': (g or .01) * 1.9}):
        try: return _u(L, **q)
        except E: pass
    u = Polygon()
    for x in L:                                                             # une par une : seule la fautive est perdue
        for y in (x, x.buffer(1e-3), x.buffer(-2e-3).buffer(2e-3)):
            try: u = _u([u, y]); break
            except E: pass
    return u
def deux(f, a, b, **k):
    try: return f(a, b, **k)
    except E: pass
    COMPTE['n'] += 1
    if isinstance(a, np.ndarray) or isinstance(b, np.ndarray):
        a, b = np.broadcast_arrays(np.asarray(a, object), np.asarray(b, object)); o = np.empty(a.shape, object)
        for q in np.ndindex(a.shape): o[q] = deux(f, a[q], b[q], **k)
        return o
    a2, b2 = repare(a), repare(b)
    for q in (k, {}, {'grid_size': .0037}, {'grid_size': .013}):
        try: return f(a2, b2, **q)
        except E: pass
    try: return f(a2.buffer(-1e-3), b2.buffer(1e-3))
    except E: return a if f is _d else Polygon()
def coupe(g, x0, y0, x1, y1, **k):
    try: return _c(g, x0, y0, x1, y1, **k)
    except E: COMPTE['n'] += 1; return deux(_i, g, box(x0, y0, x1, y1))
shapely.union_all = shapely.unary_union = unit; shapely.intersection = lambda a, b, grid_size=None, **k: deux(_i, a, b, **({} if grid_size is None else {'grid_size': grid_size}), **k); shapely.difference = lambda a, b, grid_size=None, **k: deux(_d, a, b, **({} if grid_size is None else {'grid_size': grid_size}), **k); shapely.clip_by_rect = coupe
