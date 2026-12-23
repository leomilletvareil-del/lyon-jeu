"""Outils communs de l'équipe LASER : repère, secteurs, écriture atomique, lecture des couches officielles et du plan à 10 cm.
Repère du jeu : x = X - OX (est), z = -(Y - OY) (sud), y = altitude NGF - 168. Secteurs de 512 m, indices parfois négatifs."""
import os, sys, json, math, functools
import numpy as np
ICI = os.path.dirname(os.path.abspath(__file__)); RAC = os.path.dirname(os.path.dirname(ICI))
sys.path.append(os.path.join(RAC, 'tools/ville'))
RAW = '/home/claude/raw/'; LAS = RAW + 'laser/'; OFF = RAW + 'officiel/'
OX, OY, Y0 = 1842511.1137, 5174721.0176, 168.0
TX0, TZ0, COTE = -1280, -2176, 512
VILLE = (-4700, -5650, 5200, 5600)                                      # x0, z0, x1, z1
I0, I1, J0, J1 = -7, 12, -7, 15                                         # secteurs, bornes comprises
GX0, GZ0 = TX0 + I0 * COTE, TZ0 + J0 * COTE                             # coin nord-ouest de la grille générale (pas 1 m)
NX, NZ = (I1 - I0 + 1) * COTE + 1, (J1 - J0 + 1) * COTE + 1
CENTRE = (-1280, -2176, 1152, 896)                                      # couvert par relief_1m.npz (équipe RUES)
def secteur(x, z): return math.floor((x - TX0) / COTE), math.floor((z - TZ0) / COTE)
def origine(I, J): return TX0 + I * COTE, TZ0 + J * COTE
def ordre():
    """tous les secteurs, du centre (Presqu'île) vers les bords"""
    L = [(I, J) for I in range(I0, I1 + 1) for J in range(J0, J1 + 1)]
    return sorted(L, key=lambda s: math.hypot(origine(*s)[0] + 256, origine(*s)[1] + 256 + 600))
@functools.lru_cache(1)
def arrondissements():
    """contour des 9 arrondissements, repère du jeu"""
    import shapely
    from shapely.geometry import shape
    return shapely.union_all([shapely.transform(shape(q['geometry']), lambda c: np.stack([c[:, 0] - OX, OY - c[:, 1]], 1)).buffer(0) for q in json.load(open(OFF + 'arrondissements.geojson'))['features']])
@functools.lru_cache(1)
def fins():
    """les 258 secteurs au relief fin : ceux qui touchent les 9 arrondissements élargis de 120 m, du centre vers les bords"""
    from shapely.geometry import box
    A = arrondissements().buffer(120); return [s for s in ordre() if A.intersects(box(*origine(*s), origine(*s)[0] + COTE, origine(*s)[1] + COTE))]
def sauve(chemin, **k):
    """npz écrit d'un coup : jamais de fichier à moitié fait"""
    os.makedirs(os.path.dirname(chemin), exist_ok=True); t = chemin + f'.{os.getpid()}.tmp.npz'
    np.savez_compressed(t, **k); os.replace(t, chemin)
def ecrit_json(chemin, d):
    os.makedirs(os.path.dirname(chemin), exist_ok=True); t = chemin + '.tmp'
    json.dump(d, open(t, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); os.replace(t, chemin)
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [q for x in getattr(g, 'geoms', []) for q in polys(x)]
def lignes(g):
    from shapely.geometry import LineString
    if g is None or g.is_empty: return []
    if g.geom_type in ('LineString', 'LinearRing'): return [LineString(g.coords)]
    return [q for x in getattr(g, 'geoms', []) for q in lignes(x)]
def masque(g, x0, z0, nx, nz, pas=1.0):
    """polygones -> image 0/1 échantillonnée aux nœuds x0 + i*pas, z0 + j*pas"""
    import cv2
    m = np.zeros((nz, nx), np.uint8); f = lambda r: np.round((np.asarray(r.coords)[:, :2] - [x0, z0]) / pas * 16).astype(np.int32)
    for p in polys(g):
        if not p.interiors: cv2.fillPoly(m, [f(p.exterior)], 1, shift=4); continue
        b = p.bounds; i0 = max(0, int((b[0] - x0) / pas) - 2); j0 = max(0, int((b[1] - z0) / pas) - 2); i1 = min(nx, int((b[2] - x0) / pas) + 3); j1 = min(nz, int((b[3] - z0) / pas) + 3)
        if i1 <= i0 or j1 <= j0: continue
        w = np.zeros((j1 - j0, i1 - i0), np.uint8); o = np.array([i0, j0]) * 16
        cv2.fillPoly(w, [f(p.exterior) - o] + [f(i) - o for i in p.interiors], 1, shift=4); m[j0:j1, i0:i1] |= w
    return m
