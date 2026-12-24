"""OpenStreetMap (extrait de tout Lyon) -> petites collections en repère du jeu, une par usage.
usage : osm.py   -> /home/claude/raw/laser/osm/<eau|voies|batis|murs|arbres|sols>.pkl : listes de (proprietes, geometrie shapely)"""
import pickle, time, shapely
from pyproj import Transformer
from shapely.geometry import shape
from commun import *
SRC = RAW + 'osm/lyon_entier.geojsonseq'; tr = Transformer.from_crs(4326, 3946, always_xy=True)
def proj(c):
    X, Y = tr.transform(c[:, 0], c[:, 1]); return np.stack([X - OX, -(Y - OY)], 1)
def range_(p, t):
    if p.get('natural') == 'water' or p.get('waterway') in ('riverbank', 'dock', 'weir', 'dam', 'lock_gate', 'river', 'canal', 'stream') or p.get('water') or p.get('leisure') == 'swimming_pool' or p.get('amenity') == 'fountain': return 'eau'
    if 'highway' in p or 'railway' in p or p.get('man_made') in ('bridge', 'pier', 'embankment'): return 'voies'
    if 'building' in p or 'building:part' in p: return 'batis'
    if p.get('barrier') in ('wall', 'retaining_wall', 'city_wall', 'hedge', 'fence', 'guard_rail', 'kerb') or p.get('natural') in ('cliff', 'arete') or 'historic' in p: return 'murs'
    if p.get('natural') in ('tree', 'tree_row', 'wood', 'scrub') or p.get('landuse') in ('forest', 'orchard', 'vineyard', 'plant_nursery'): return 'arbres'
    if 'landuse' in p or 'leisure' in p or 'natural' in p or p.get('amenity') in ('parking', 'school', 'grave_yard') or 'place' in p: return 'sols'
def lit(nom): return pickle.load(open(LAS + f'osm/{nom}.pkl', 'rb'))
if __name__ == '__main__':
    t = time.time(); D = {}; os.makedirs(LAS + 'osm', exist_ok=True); n = 0
    for l in open(SRC, encoding='utf-8'):
        l = l.strip().lstrip('\x1e')
        if not l: continue
        f = json.loads(l); p = f['properties']; n += 1; k = range_(p, f['geometry']['type'])
        if k is None: continue
        g = shapely.transform(shape(f['geometry']), proj)
        if not g.is_valid and 'Poly' in g.geom_type: g = g.buffer(0)
        p['_id'] = str(f.get('id', '')); D.setdefault(k, []).append((p, g))
    for k, L in D.items(): pickle.dump(L, open(LAS + f'osm/{k}.pkl.tmp', 'wb'), protocol=5); os.replace(LAS + f'osm/{k}.pkl.tmp', LAS + f'osm/{k}.pkl'); print(k, len(L))
    print(n, 'objets', round(time.time() - t, 1), 's')
