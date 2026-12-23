"""Outils communs de la chaîne « rues » : repère, lecture d'OpenStreetMap, relief."""
import sys, os, json, math, functools
import numpy as np, shapely
from pyproj import Transformer
from shapely.geometry import shape, Polygon, MultiPolygon, LineString, Point, box
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.dirname(os.path.dirname(ICI))
sys.path.insert(0, os.path.join(RAC, 'tools/ville'))
RAW = '/home/claude/raw/'; EQ = RAW + 'eq_rues/'
Y0 = 168.0
X0, X1, Z0, Z1 = -1280, 1152, -2176, 896           # zone du sol
TUILE, NTX, NTZ, SECT = 128, 19, 24, 4
ZONE = box(X0, Z0, X1, Z1)
JEU = box(-1100, -2000, 1000, 720)
tr = Transformer.from_crs(4326, 3946, always_xy=True)
OX, OY = tr.transform(4.83205, 45.75780)

def proj(c):
    c = np.asarray(c, float)
    X, Y = tr.transform(c[..., 0], c[..., 1])
    return np.stack([X - OX, -(Y - OY)], -1)

def geo(g):
    """géométrie GeoJSON -> shapely en repère du jeu (x, z)"""
    s = shapely.transform(shape(g), proj)
    return s if s.is_valid else s.buffer(0) if 'Poly' in s.geom_type else s

@functools.lru_cache(1)
def osm():
    """liste de (proprietes, geometrie) ; mise en cache sur disque"""
    import pickle
    c = EQ + 'osm.pkl'; src = RAC + '/data/raw/lyon.geojsonseq'
    if os.path.exists(c) and os.path.getmtime(c) > os.path.getmtime(src): return pickle.load(open(c, 'rb'))
    P, G, C = [], [], []
    for l in open(src, encoding='utf-8'):
        l = l.strip().lstrip('\x1e')
        if not l: continue
        f = json.loads(l); p = f['properties']; p['_id'] = str(f.get('id', ''))
        P.append(p); G.append(geo(f['geometry'])); C.append([tuple(q[:2]) for q in f['geometry']['coordinates']] if f['geometry']['type'] == 'LineString' and 'highway' in p else None)
    out = list(zip(P, G, C)); pickle.dump(out, open(c, 'wb'), protocol=4)
    return out

def nombre(v, d=None):
    try: return float(str(v).replace(',', '.').replace('m', '').split(';')[0].strip())
    except (ValueError, TypeError): return d

def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [q for x in getattr(g, 'geoms', []) for q in polys(x)]

def lignes(g):
    if g is None or g.is_empty: return []
    if g.geom_type in ('LineString', 'LinearRing'): return [LineString(g.coords)]
    return [q for x in getattr(g, 'geoms', []) for q in lignes(x)]

def masque(g, pas=1.0, x0=X0, z0=Z0, nx=2433, nz=3073):
    """polygones -> image 0/1, échantillonnée aux nœuds x0 + i*pas"""
    import cv2
    m = np.zeros((nz, nx), np.uint8)
    for p in polys(g):
        q = np.zeros_like(m) if p.interiors else None
        f = lambda r: np.round((np.asarray(r.coords)[:, :2] - [x0, z0]) / pas * 16).astype(np.int32)
        if q is None: cv2.fillPoly(m, [f(p.exterior)], 1, shift=4)
        else: # avec les trous, dans une fenêtre
            b = p.bounds; i0 = max(0, int((b[0] - x0) / pas) - 2); j0 = max(0, int((b[1] - z0) / pas) - 2); i1 = min(nx, int((b[2] - x0) / pas) + 3); j1 = min(nz, int((b[3] - z0) / pas) + 3)
            if i1 <= i0 or j1 <= j0: continue
            w = np.zeros((j1 - j0, i1 - i0), np.uint8); o = np.array([i0, j0]) * 16
            cv2.fillPoly(w, [f(p.exterior) - o] + [f(i) - o for i in p.interiors], 1, shift=4)
            m[j0:j1, i0:i1] |= w
    return m

class Relief:
    """le relief publié, lu comme dans src/core/relief.js (vectorisé)"""
    def __init__(s, chemin=None):
        import paquet
        d = paquet.lit(chemin or RAC + '/public/ville/relief.pk'); m = s.m = d['meta']
        s.h = np.frombuffer(d['h'], np.int16).reshape(m['nz'], m['nx']); s.p = np.frombuffer(d['p'], np.int16).reshape(m['nz'], m['nx'])
    def _uv(s, x, z):
        m = s.m; u = np.clip((np.asarray(x, float) - m['x0']) / m['pas'], 0, m['nx'] - 1.001); v = np.clip((np.asarray(z, float) - m['z0']) / m['pas'], 0, m['nz'] - 1.001)
        i = u.astype(int); j = v.astype(int); return i, j, u - i, v - j
    def sol(s, x, z):
        i, j, a, b = s._uv(x, z); t = s.h.astype(np.float32)
        return ((t[j, i] * (1 - a) + t[j, i + 1] * a) * (1 - b) + (t[j + 1, i] * (1 - a) + t[j + 1, i + 1] * a) * b) * s.m['ech']
    def pont(s, x, z):
        i, j, a, b = s._uv(x, z); t = s.p.astype(np.float32); q = np.stack([t[j, i], t[j, i + 1], t[j + 1, i], t[j + 1, i + 1]])
        plein = (q > -32768).all(0); v = (q[0] * (1 - a) + q[1] * a) * (1 - b) + (q[2] * (1 - a) + q[3] * a) * b
        mx = q.max(0); return np.where(plein, v, np.where(mx > -32768, mx, np.nan)) * s.m['ech']
