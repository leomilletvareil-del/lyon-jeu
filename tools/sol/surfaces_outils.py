"""Correspondances OSM -> matériaux et petits outils géométriques partagés."""
from commun import *
GR = 0.01
AUTO = {'motorway': 0, 'trunk': 0, 'primary': 1, 'secondary': 2, 'tertiary': 3, 'unclassified': 4, 'residential': 5, 'living_street': 6, 'service': 7, 'busway': 7}
MATV = {'asphalt': 'asphalte', 'sett': 'pave', 'unhewn_cobblestone': 'pave_vieux', 'cobblestone': 'pave_vieux', 'pebblestone': 'pave_vieux', 'paving_stones': 'pave', 'concrete': 'beton', 'concrete:plates': 'beton', 'wood': 'bois'}
MATP = {'asphalt': 'trottoir', 'chipseal': 'trottoir', 'paved': 'trottoir', 'sett': 'pave', 'unhewn_cobblestone': 'pave_vieux', 'cobblestone': 'pave_vieux', 'pebblestone': 'pave_vieux', 'paving_stones': 'dalle_granit', 'tiles': 'dalle_granit', 'stone': 'dalle_granit', 'concrete': 'beton', 'concrete:plates': 'beton', 'concrete:lanes': 'beton',
        'fine_gravel': 'gravier', 'compacted': 'gravier', 'gravel': 'gravier', 'unpaved': 'gravier', 'clay': 'gore_rouge', 'dirt': 'terre', 'ground': 'terre', 'earth': 'terre', 'woodchips': 'terre', 'grass': 'herbe', 'grass_paver': 'herbe', 'wood': 'bois', 'metal': 'metal', 'metal_grid': 'metal'}
def surf(p, table, defaut):
    s = (p.get('surface') or '').split(';')[0]; return table.get(s, defaut)
def base(p): return p.get('highway', '').replace('_link', '')
def dehors(p): return p.get('tunnel') in (None, 'no') and (nombre(p.get('layer'), 0) or 0) >= 0 and p.get('indoor') in (None, 'no') and p.get('covered') in (None, 'no') and p.get('location') != 'underground'
def pont(p): return p.get('bridge') not in (None, 'no')
U = lambda L, g=GR: shapely.union_all([x for x in L if x is not None and not x.is_empty], grid_size=g) if len(L) else Polygon()
def propre(g, a=0.3): return MultiPolygon([q for q in polys(g) if q.area > a])


def libre(B, x, z, nx, nz, dmax=30, _c={}):
    """distance au premier immeuble dans la direction (nx, nz), sur une image à 0,5 m"""
    if 'm' not in _c: _c['m'] = masque(B, 0.5, X0, Z0, 2 * (X1 - X0) + 1, 2 * (Z1 - Z0) + 1)
    mb = _c['m']; d = np.full(len(x), dmax, float); ok = np.ones(len(x), bool)
    for r in np.arange(1.0, dmax, 0.25):
        i = np.clip(((x + nx * r - X0) * 2).round().astype(int), 0, mb.shape[1] - 1); j = np.clip(((z + nz * r - Z0) * 2).round().astype(int), 0, mb.shape[0] - 1)
        t = ok & (mb[j, i] > 0); d[t] = r; ok &= ~t
    return d
