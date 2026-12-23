#!/usr/bin/env python3
"""Fabrique public/assets/jeu/carte.pk : tout ce que le jeu doit savoir de la ville sans la dessiner.
  bat    emprises des immeubles (collisions, carte), passages des rues déjà découpés
  carte  eau, espaces verts, places, quartiers, arrondissements, lieux, commerces, arrêts de bus
  arbres / lampes  points de secours (servent seulement si les modules végétation et mobilier manquent)
  reseau graphe routier de secours, tiré de legacy/src/city.json (le vrai est public/ville/reseau.json)
Lancer : tools/verrou.sh python3 src/jeu/donnees/carte.py        (environ 1 min, 1 Go)
"""
import sys, os, json, math, pickle, warnings
warnings.filterwarnings('ignore')
import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point, box, shape
from shapely.ops import unary_union
from shapely.strtree import STRtree
from pyproj import Transformer
RAC = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
sys.path.insert(0, RAC + '/tools/ville')
import paquet
RAW = '/home/claude/raw/'
tr = Transformer.from_crs(4326, 3946, always_xy=True)
OX, OY = tr.transform(4.83205, 45.75780)
SOL = box(-1280, -2176, 1152, 896)

def proj(c):
    X, Y = tr.transform(c[:, 0], c[:, 1]); return np.stack([X - OX, -(Y - OY)], -1)
def geo(g):
    s = shapely.transform(shape(g), proj)
    return s if s.is_valid else s.buffer(0) if 'Poly' in s.geom_type else s
def polys(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'Polygon': return [g]
    return [q for x in getattr(g, 'geoms', []) for q in polys(x)]
def dm(r):
    a = np.round(np.asarray(r.coords)[:-1, :2] * 10).astype(int); return a.ravel().tolist()
def anneaux(p, trou=6): return [dm(p.exterior)] + [dm(i) for i in p.interiors if Polygon(i).area > trou]

print('lecture OSM'); OSM = []
for l in open(RAC + '/data/raw/lyon.geojsonseq', encoding='utf-8'):
    l = l.strip().lstrip('\x1e')
    if not l: continue
    f = json.loads(l); p = f['properties']
    if not (p.keys() & {'natural', 'waterway', 'leisure', 'landuse', 'shop', 'amenity', 'tourism', 'historic', 'place', 'building', 'highway', 'craft', 'office'}) and p.get('admin_level') != '9': continue
    OSM.append((p, geo(f['geometry'])))
print(len(OSM))
aires = [(p, g) for p, g in OSM if 'Poly' in g.geom_type]

# ---------- réseau de secours ----------
C = json.load(open(RAC + '/legacy/src/city.json'))
reseau = {k: C[k] for k in ('names', 'nodes', 'e', 'signals')}
routes = []
for t, n, o, l, w, b, na, nb, fl in C['e']:
    a = np.array(fl, float).reshape(-1, 2) / 10 * [1, -1]
    if len(a) > 1: routes.append((t, w / 10 if w else 0, LineString(a)))
# passages sous immeubles : couloir libre le long de l'axe des rues
couloirs = [g.buffer(1.9 if t <= 7 else 1.3, cap_style=2) for t, w, g in routes]
for p, g in OSM:
    if g.geom_type == 'LineString' and p.get('tunnel') == 'building_passage' and p.get('highway') in ('residential', 'living_street', 'service', 'pedestrian', 'unclassified', 'tertiary', 'footway', 'steps') and p.get('access') not in ('private', 'no'):
        couloirs.append(g.buffer(1.4, cap_style=2))
arb_c = STRtree(couloirs)

# ---------- immeubles : maquette quand elle existe, OpenStreetMap ailleurs ----------
IM = pickle.load(open(RAW + 'ville/immeubles.pkl', 'rb'))
bat = []   # (hauteur, altitude, polygone)
for q in IM:
    for p in polys(q['emprise']):
        if p.area > 5: bat.append((q['h'], q['y0'], p))
del IM
cles = {}
emp = json.load(open(RAC + '/public/ville/monuments/emprises.json')) if os.path.exists(RAC + '/public/ville/monuments/emprises.json') else []
for e in emp:
    if e['genre'] == 'batiment':
        P = Polygon(e['polygone']); bat.append((e['hauteur'], e['y0'], P if P.is_valid else P.buffer(0)))
couvert = STRtree([b[2] for b in bat])
nosm = 0
for p, g in aires:
    if 'building' not in p or p.get('building') in ('roof', 'no') or p.get('layer', '0').startswith('-'): continue
    for q in polys(g.intersection(SOL)):
        if q.area < 12: continue
        i = couvert.query(q, predicate='intersects')
        if len(i) and sum(bat[k][2].intersection(q).area for k in i) > .25 * q.area: continue
        h = p.get('height') or (float(p['building:levels'].split(';')[0]) * 3.3 + 2 if p.get('building:levels', '').split(';')[0].replace('.', '').isdigit() else 16)
        try: h = float(str(h).replace('m', '').replace(',', '.'))
        except ValueError: h = 16
        bat.append((h, -999, q)); nosm += 1
print('immeubles', len(bat), 'dont OSM', nosm)
flux = []; nb = nc = 0
for h, y0, p in bat:
    i = arb_c.query(p, predicate='intersects')
    coupe = unary_union([couloirs[k] for k in i]) if len(i) else None
    lib = p.difference(coupe) if coupe is not None else p
    for q in polys(lib.simplify(0.22)):
        if q.area < 3: continue
        for k, r in enumerate([q.exterior] + [r for r in q.interiors if Polygon(r).area > 8]):
            c = np.round(np.asarray(r.coords)[:-1, :2] * 10).astype(int)
            if len(c) < 3: continue
            c = c[::-1] if (Polygon(c).exterior.is_ccw != (k == 0)) else c      # plein à gauche
            flux.append(np.concatenate([[len(c) | (0x4000 if k else 0), round(h * 10), round(y0 * 10) if y0 > -900 else -32768], c.ravel()])); nb += 1; nc += len(c)
print('contours', nb, 'sommets', nc)
bin_bat = np.concatenate(flux).clip(-32768, 32767).astype(np.int16)

# ---------- eau, vert, places ----------
eau = [g for p, g in aires if p.get('natural') == 'water']
fleuves = unary_union([g for p, g in aires if p.get('natural') == 'water' and g.area > 20000]).intersection(SOL).simplify(.5)
bassins = [q for g in eau if g.area < 20000 for q in polys(g.intersection(SOL)) if 8 < q.area]
vert = unary_union([g for p, g in aires if p.get('leisure') in ('park', 'garden') or p.get('landuse') in ('grass', 'forest', 'village_green', 'meadow', 'recreation_ground', 'cemetery') or p.get('natural') in ('wood', 'scrub', 'grassland')]).intersection(SOL).simplify(.8)
places = []
for p, g in aires:
    if (p.get('highway') == 'pedestrian' or p.get('place') == 'square') and p.get('name'):
        for q in polys(g.intersection(SOL)):
            if q.area > 120: places.append((p['name'], q.simplify(.5)))
places.sort(key=lambda a: -a[1].area)
pietons = unary_union([q for _, q in places] + [g for p, g in aires if p.get('highway') == 'pedestrian']).intersection(SOL).simplify(.5)

# ---------- lieux et quartiers ----------
quartiers = [[p['name'], round(g.x), round(g.y)] for p, g in OSM if g.geom_type == 'Point' and p.get('place') in ('suburb', 'neighbourhood', 'quarter') and p.get('name') and 'rrondissement' not in p['name'] and SOL.buffer(300).contains(g)]
quartiers += [['Jacobins', 110, -300], ['Les Célestins', -70, -250], ['Saint-Nizier', 100, -760], ['Saint-Vincent', -330, -1230], ["Perrache", -350, 800], ['Brotteaux', 950, -1000], ["Parc de la Tête d'Or", 900, -1900], ['Bas des Pentes', 60, -1300], ['Plateau de la Croix-Rousse', -250, -1900], ['La Feuillée', -330, -930]]
arr = []
for p, g in OSM:
    if p.get('admin_level') == '9' and 'Poly' in g.geom_type and 'rrondissement' in (p.get('name') or ''):
        for q in polys(g.intersection(SOL)):
            arr.append([p['name'], dm(q.simplify(4).exterior)])
CAT = {'restaurant': 'r', 'cafe': 'c', 'bar': 'c', 'pub': 'c', 'fast_food': 'r', 'ice_cream': 'g', 'theatre': 'k', 'cinema': 'k', 'pharmacy': 'p', 'bank': 'b', 'post_office': 'b', 'library': 'k', 'marketplace': 'a'}
SH = {'bakery': 'g', 'pastry': 'g', 'chocolate': 'g', 'confectionery': 'g', 'butcher': 'a', 'cheese': 'a', 'deli': 'a', 'supermarket': 'a', 'convenience': 'a', 'greengrocer': 'a', 'wine': 'a', 'books': 'l', 'art': 'l', 'antiques': 'l', 'music': 'l', 'florist': 'f', 'clothes': 'v', 'shoes': 'v', 'jewelry': 'v'}
com = []; vus = set()
for p, g in OSM:
    if not p.get('name'): continue
    k = CAT.get(p.get('amenity')) or ('shop' in p and p['shop'] not in ('vacant', 'no') and SH.get(p['shop'], 's'))
    if not k: continue
    c = g if g.geom_type == 'Point' else g.representative_point()
    if not SOL.contains(c) or (p['name'], round(c.x / 20)) in vus: continue
    vus.add((p['name'], round(c.x / 20)))
    num = ' '.join(x for x in (p.get('addr:housenumber'), p.get('addr:street')) if x)
    com.append([k, p['name'], round(c.x, 1), round(c.y, 1)] + ([num] if num else []))
bus = {}
for p, g in OSM:
    if p.get('highway') == 'bus_stop' and g.geom_type == 'Point' and SOL.contains(g): bus[(round(g.x / 6), round(g.y / 6))] = [p.get('name', ''), round(g.x, 1), round(g.y, 1)]
marches = []                                                   # escaliers : [largeur dm, x, z, x, z…] en dm
for p, g in OSM:
    if p.get('highway') == 'steps' and g.geom_type == 'LineString' and g.length > 1.5 and SOL.intersects(g) and p.get('indoor') != 'yes':
        try: w = float(str(p.get('width', '2.4')).replace(',', '.').split(' ')[0])
        except ValueError: w = 2.4
        c = np.round(np.asarray(g.simplify(.3).coords)[:, :2] * 10).astype(int); marches.append([round(w * 10)] + c.ravel().tolist())
print('escaliers', len(marches))
pois = [[a[0], a[1] / 10, -a[2] / 10, a[3], a[4]] for a in C['pois']]
mons = [[e['cle'], e['nom'], e['centre'][0], e['centre'][1], e['hauteur'], e['genre']] for e in emp]
arbres = np.array(C['trees'], np.int32).reshape(-1, 2) * [1, -1]; lampes = np.array(C['lamps'], np.int32).reshape(-1, 2) * [1, -1]
print('places', len(places), 'commerces', len(com), 'bus', len(bus), 'quartiers', len(quartiers), 'arr', [a[0] for a in arr])
carte = {'v': 5, 'eau': [anneaux(p) for p in polys(fleuves)], 'bassins': [anneaux(p) for p in bassins], 'vert': [anneaux(p) for p in polys(vert) if p.area > 30], 'pietons': [anneaux(p) for p in polys(pietons) if p.area > 30],
         'places': [[n, dm(p.exterior)] for n, p in places], 'quartiers': quartiers, 'arr': arr, 'commerces': com, 'bus': list(bus.values()), 'marches': marches, 'lieux': pois, 'monuments': mons}
out = RAC + '/public/assets/jeu/carte.pk'
paquet.ecrit(out, {'carte': (carte, 'json.gz'), 'bat': (bin_bat, 'bin.gz'), 'arbres': (arbres.astype(np.int16), 'bin.gz'), 'lampes': (lampes.astype(np.int16), 'bin.gz'), 'reseau': (reseau, 'json.gz')})
print(out, os.path.getsize(out) // 1024, 'Ko')
