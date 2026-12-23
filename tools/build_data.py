#!/usr/bin/env python3
"""Convertit l'export OSM de Lyon centre en données compactes pour le jeu (version 3 : relief, monuments).
Usage: build_data.py <export.geojsonseq> <buildings_lyon1.geojson> <srtm.tif> <citygml.gml|-> <out.json>
Unités de sortie : décimètres entiers, repère local (x = est, y = nord), origine place Bellecour.
"""
import sys, json, math, hashlib, collections, re, warnings
warnings.filterwarnings('ignore')
import numpy as np
from pyproj import Transformer
from shapely.geometry import shape, Polygon, MultiPolygon, LineString, Point, box
from shapely.ops import unary_union, transform
from shapely.strtree import STRtree
import shapely
from scipy import ndimage
from scipy.interpolate import griddata
from scipy.spatial import cKDTree

SRC, BDTOPO, SRTM, GML, OUT = sys.argv[1:6]
tr = Transformer.from_crs(4326, 3946, always_xy=True)
inv = Transformer.from_crs(3946, 4326, always_xy=True)
OX, OY = tr.transform(4.83205, 45.75780)          # statue de Louis XIV, place Bellecour
BB = box(-1100, -720, 1000, 2000)                  # zone jouable (m)
BBX = box(-1250, -870, 1150, 2150)                 # sol étendu (m)
G = 10                                             # pas de la grille de relief (m)

def proj(x, y, z=None):
    X, Y = tr.transform(x, y)
    return (X - OX, Y - OY)
def dm(v):
    return int(round(v * 10))
def hashf(s):
    return int(hashlib.md5(s.encode()).hexdigest()[:8], 16) / 0xffffffff
def fnum(v):
    if v is None:
        return None
    try:
        return float(str(v).replace(',', '.').replace('m', '').strip())
    except ValueError:
        return None
def polys(g):
    if g.is_empty:
        return []
    if isinstance(g, Polygon):
        return [g]
    if isinstance(g, MultiPolygon):
        return list(g.geoms)
    return [x for x in getattr(g, 'geoms', []) if isinstance(x, Polygon)]
def ring(r):
    out = []
    for x, y in list(r.coords)[:-1]:
        out += [dm(x), dm(y)]
    return out
def poly_out(pg):
    return [ring(pg.exterior)] + [ring(i) for i in pg.interiors if Polygon(i).area > 6]
def geom_of(f):
    g = transform(proj, shape(f['geometry']))
    return g if g.is_valid else g.buffer(0)

feats = []
for line in open(SRC, encoding='utf-8'):
    line = line.strip().lstrip('\x1e')
    if line:
        feats.append(json.loads(line))

# ---------- hauteurs et altitudes réelles BD TOPO (1er arrondissement) ----------
bd_geoms, bd_h, bd_pts, bd_z = [], [], [], []
d = json.load(open(BDTOPO, encoding='utf-8'))
for f in d['features']:
    pr = f['properties']
    g = transform(lambda x, y, z=None: (x - OX, y - OY), shape(f['geometry']))
    if not g.is_valid:
        g = g.buffer(0)
    if pr.get('HAUTEUR'):
        bd_geoms.append(g); bd_h.append(float(pr['HAUTEUR']))
    if pr.get('Z_MIN_SOL') and g.area > 30:
        c = g.centroid
        bd_pts.append((c.x, c.y)); bd_z.append(float(pr['Z_MIN_SOL']))
bd_tree = STRtree(bd_geoms)

# ---------- eau ----------
rivers, basins = [], []
for f in feats:
    p = f['properties']; g = f['geometry']
    if g['type'] not in ('Polygon', 'MultiPolygon') or p.get('natural') != 'water':
        continue
    geom = geom_of(f)
    if p.get('water') == 'river':
        rivers.append(geom)
    else:
        c = geom.intersection(BB)
        if not c.is_empty and c.area > 8:
            basins.append(c)
river = unary_union(rivers).intersection(BBX.buffer(5))
ground = BBX.difference(river).simplify(0.8)
gpolys = sorted(polys(ground), key=lambda g: g.centroid.x)
west_bank = gpolys[0]

# ---------- relief ----------
x0, y0, x1, y1 = BBX.bounds
nx = int(round((x1 - x0) / G)) + 1; ny = int(round((y1 - y0) / G)) + 1
gx = x0 + np.arange(nx) * G; gy = y0 + np.arange(ny) * G
GX, GY = np.meshgrid(gx, gy)                       # [iy, ix], y vers le nord
import tifffile
srtm = tifffile.imread(SRTM).astype(float)
lon, lat = inv.transform(GX + OX, GY + OY)
rows = (46 - lat) * (srtm.shape[0] - 1); cols = (lon - 4) * (srtm.shape[1] - 1)
dem = ndimage.map_coordinates(srtm, [rows, cols], order=3, mode='nearest')
core = (GX > -150) & (GX < 350) & (GY > -500) & (GY < 900)
B = float(np.median(dem[core]))
ts = np.maximum(0, dem - (B + 4))
# altitudes réelles du sol dans le 1er arrondissement (pentes de la Croix-Rousse)
P = np.array(bd_pts); Z = np.array(bd_z)
tb = griddata(P, np.maximum(0, Z - 170.0), (GX, GY), method='linear')
dist_b, _ = cKDTree(P).query(np.c_[GX.ravel(), GY.ravel()])
wb = np.clip((160 - dist_b.reshape(GX.shape)) / 100, 0, 1)
wb[np.isnan(tb)] = 0; tb = np.nan_to_num(tb)
tb = ndimage.gaussian_filter(tb, 1.2)
t = wb * tb + (1 - wb) * ts
in_river = shapely.contains_xy(river, GX, GY)
d_river = ndimage.distance_transform_edt(~in_river) * G
def sstep(v):
    v = np.clip(v, 0, 1); return v * v * (3 - 2 * v)
w = sstep((d_river - 15) / 60)
# le Vieux Lyon reste plat entre la Saône et le pied de la colline
in_west = shapely.contains_xy(west_bank, GX, GY)
band = sstep((GY + 250) / 150) * sstep((1000 - GY) / 150)
wv = sstep((d_river - 130 * band - 15 * (1 - band)) / (130 * band + 60 * (1 - band)))
w = np.where(in_west, np.minimum(w, wv), w)
T = (t * t / (t + 5)) * w
T = ndimage.gaussian_filter(T, 1.0)
T[d_river < 16] = 0
T[T < 0.12] = 0
T = np.round(T, 1)
def t_at(x, y):
    fx = min(max((x - x0) / G, 0), nx - 1.001); fy = min(max((y - y0) / G, 0), ny - 1.001)
    ix, iy = int(fx), int(fy); ax, ay = fx - ix, fy - iy
    return T[iy, ix] * (1 - ax) * (1 - ay) + T[iy, ix + 1] * ax * (1 - ay) + T[iy + 1, ix] * (1 - ax) * ay + T[iy + 1, ix + 1] * ax * ay
print('relief : base', round(B, 1), 'max', T.max(), 'Fourvière', round(t_at(-755, 480), 1), 'Croix-Rousse', round(t_at(-20, 1850), 1), 'Terreaux', round(t_at(135, 1100), 1), 'Saint-Jean', round(t_at(-366, 316), 1))
# région plate (toutes les cases dont les 4 coins sont à zéro) et région en pente
flat_cell = (T[:-1, :-1] == 0) & (T[1:, :-1] == 0) & (T[:-1, 1:] == 0) & (T[1:, 1:] == 0)
rects = []
for iy in range(ny - 1):
    ix = 0
    while ix < nx - 1:
        if flat_cell[iy, ix]:
            j = ix
            while j < nx - 1 and flat_cell[iy, j]:
                j += 1
            rects.append(box(gx[ix], gy[iy], gx[j], gy[iy + 1])); ix = j
        else:
            ix += 1
flat_region = unary_union(rects)
ground_flat = ground.intersection(flat_region)
hill_region = BBX.difference(flat_region)

# ---------- maquette réelle (CityGML) : Hôtel de Ville, Opéra, musée des Beaux-Arts, immeubles des Terreaux ----------
real = []
real_fp = None
if GML != '-':
    import mapbox_earcut as earcut
    s = open(GML, encoding='utf-8', errors='replace').read()
    fps = []
    Z0 = 169.0
    for b in re.split(r'<core:cityObjectMember>', s)[1:]:
        bid = re.search(r'bldg:Building gml:id="([^"]+)"', b)
        verts = {}; vlist = []; tri = {'RoofSurface': [], 'WallSurface': []}
        def vid(p):
            k = (dm(p[0] - OX), dm(p[1] - OY), dm(p[2] - Z0))
            if k not in verts:
                verts[k] = len(vlist); vlist.append(k)
            return verts[k]
        for kind in ('RoofSurface', 'WallSurface'):
            for seg in re.findall(r'<bldg:%s.*?</bldg:%s>' % (kind, kind), b, flags=re.S):
                for pl in re.findall(r'<gml:Polygon.*?</gml:Polygon>', seg, flags=re.S):
                    rings = [np.array(q.split(), dtype=float).reshape(-1, 3)[:-1] for q in re.findall(r'<gml:posList[^>]*>([^<]+)<', pl)]
                    rings = [r for r in rings if len(r) >= 3]
                    if not rings:
                        continue
                    ext = rings[0]
                    if kind == 'RoofSurface':
                        fp = Polygon(ext[:, :2] - [OX, OY])
                        if fp.is_valid and fp.area > 0.5:
                            fps.append(fp)
                    if len(ext) == 3 and len(rings) == 1:
                        ids = [vid(p) for p in ext]
                        if len(set(ids)) == 3:
                            tri[kind].append(ids)
                        continue
                    allp = np.vstack(rings)
                    nrm = np.zeros(3)
                    for i in range(len(ext)):
                        a, c = ext[i], ext[(i + 1) % len(ext)]
                        nrm += [(a[1] - c[1]) * (a[2] + c[2]), (a[2] - c[2]) * (a[0] + c[0]), (a[0] - c[0]) * (a[1] + c[1])]
                    ax = int(np.argmax(np.abs(nrm)))
                    keep = [i for i in range(3) if i != ax]
                    ends = np.cumsum([len(r) for r in rings]).astype(np.uint32)
                    idx = earcut.triangulate_float64(allp[:, keep].copy(), ends)
                    for k in range(0, len(idx), 3):
                        ids = [vid(allp[idx[k + j]]) for j in range(3)]
                        if len(set(ids)) == 3:
                            tri[kind].append(ids)
        if vlist:
            real.append(dict(n=bid.group(1) if bid else '', p=[c for v in vlist for c in v], r=[i for t3 in tri['RoofSurface'] for i in t3], w=[i for t3 in tri['WallSurface'] for i in t3]))
    real_fp = unary_union(fps).buffer(0.6)
    print('maquette réelle :', len(real), 'bâtiments,', sum(len(r['r']) + len(r['w']) for r in real) // 3, 'triangles')

# ---------- bâtiments ----------
SMALL = {'garage', 'garages', 'kiosk', 'shed', 'hut', 'service', 'roof', 'carport', 'toilets', 'bunker', 'container', 'greenhouse'}
CHURCH = {'church', 'cathedral', 'chapel', 'basilica', 'temple', 'synagogue', 'mosque'}
CIVIC = {'civic', 'public', 'government', 'school', 'university', 'college', 'hospital', 'train_station', 'museum', 'theatre', 'kindergarten', 'hall'}
COMM = {'retail', 'commercial', 'office', 'hotel', 'supermarket'}
MONUMENTAL = ('Hôtel-Dieu', 'Hôtel de préfecture', 'Palais de la Bourse', 'Théâtre des Célestins', 'Palais de Justice Historique', 'Hôtel de ville', 'Palais Saint-Pierre', 'Musée des Beaux-Arts', 'Grand Hôtel-Dieu', 'Bourse du Travail', 'Palais du Commerce')
buildings, pois, mons = [], [], []
stat = collections.Counter()
def zone_of(pt):
    for zi, gp in zip((1, 0, 2), gpolys):
        if gp.contains(pt):
            return zi
    return 0
def height_of(p):
    h = fnum(p.get('height'))
    if h is None:
        lv = fnum(p.get('building:levels'))
        if lv is not None and lv > 0:
            h = lv * 3.15 + 1.2 + (fnum(p.get('roof:levels')) or 0) * 2.6
    return h
def obb(geom):
    r = geom.minimum_rotated_rectangle
    c = list(r.exterior.coords)
    e1 = math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]); e2 = math.hypot(c[2][0] - c[1][0], c[2][1] - c[1][1])
    if e1 >= e2:
        ang = math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]); L, Wd = e1, e2
    else:
        ang = math.atan2(c[2][1] - c[1][1], c[2][0] - c[1][0]); L, Wd = e2, e1
    return r.centroid.x, r.centroid.y, ang, L, Wd

raw_parts = []
for f in feats:
    p = f['properties']; g = f['geometry']
    if 'building:part' not in p or p['building:part'] == 'no' or g['type'] not in ('Polygon', 'MultiPolygon'):
        continue
    geom = geom_of(f)
    if geom.is_empty or not BB.contains(geom.centroid):
        continue
    h = height_of(p)
    if h is None:
        continue
    mh = fnum(p.get('min_height'))
    if mh is None:
        ml = fnum(p.get('building:min_level'))
        mh = ml * 3.15 if ml else 0
    rs = p.get('roof:shape', 'flat')
    rh = fnum(p.get('roof:height')) or 0
    pointed = rs in ('dome', 'onion', 'pyramidal', 'cone', 'round')
    if pointed and rh <= 0:
        rh = min(h - mh, max(2.0, math.sqrt(geom.area) * 0.5))
    if h - mh < 0.5:
        continue
    raw_parts.append(dict(g=geom, h=h, mh=mh, rs=1 if pointed else 0, rh=min(rh, h - mh), used=False))
part_tree = STRtree([q['g'] for q in raw_parts]) if raw_parts else None
parts = []

for f in feats:
    p = f['properties']; g = f['geometry']
    if 'building' not in p or g['type'] not in ('Polygon', 'MultiPolygon'):
        continue
    b = p['building']
    if b in ('houseboat', 'no') or p.get('location') == 'underground' or (fnum(p.get('layer')) or 0) < 0:
        continue
    geom = geom_of(f)
    c = geom.centroid
    if not BB.contains(c):
        continue
    nm = p.get('name') or ''
    kind = 0
    if b in CHURCH or p.get('amenity') == 'place_of_worship':
        kind = 1
    elif b in CIVIC or p.get('amenity') in ('townhall', 'theatre', 'courthouse', 'hospital', 'school', 'university', 'library') or p.get('tourism') == 'museum' or any(m in nm for m in MONUMENTAL):
        kind = 2
    elif b in COMM or p.get('shop') or p.get('tourism') == 'hotel':
        kind = 3
    elif b in SMALL:
        kind = 4
    h = height_of(p)
    src = 'osm'
    if h is not None and h < 6 and kind in (1, 2) and geom.area > 400:
        h = None                       # hauteur OSM manifestement fausse (ex. 2,5 m pour une basilique)
    if h is None:
        for i in bd_tree.query(c):
            if bd_geoms[i].contains(c):
                h = bd_h[i]; src = 'bdtopo'
                break
    if h is None:
        r = hashf(f.get('id', '') + 'h')
        src = 'defaut'
        if kind == 4:
            h = 3.2
        elif kind == 1:
            h = 20 + r * 6
        elif kind == 2:
            h = 19 + r * 5
        elif b == 'house':
            h = 8 + r * 3
        else:
            h = 16.5 + r * 7.5
        if geom.area < 25:
            h = min(h, 4 + r * 3)
    h = max(2.6, min(h, 120))
    stat[src] += 1
    zone = zone_of(c)
    flags = zone
    # monuments remplacés par un modèle dédié
    mtype = 0
    if kind == 1 and geom.area > 450 and re.match(r'(Église|Basilique|Chapelle|Cathédrale|Sacré)', nm) and not re.search(r'Scientologie|Adventiste|Protestante|Luthérienne', nm):
        mtype = 1
        if 'Nizier' in nm: mtype = 2
        if 'Cathédrale Saint-Jean' in nm: mtype = 3
        if nm == 'Basilique de Fourvière': mtype = 4
        if 'Bruno' in nm: mtype = 5
        if "Chapelle de l'Hôtel-Dieu" in nm: mtype = 7
    elif kind == 1:
        kind = 2
    if b == 'bell_tower' or 'Clocher de la Charité' in nm:
        mtype = 26
    if real_fp is not None and real_fp.contains(c):
        flags |= 16
    elif mtype:
        cx, cy, ang, L, Wd = obb(geom)
        mons.append([mtype, dm(cx), dm(cy), round(ang, 4), dm(L), dm(Wd), dm(h), nm])
        flags |= 8
    else:
        if 'Hôtel-Dieu' in nm and geom.area > 5000:
            cx, cy, ang, L, Wd = obb(geom); mons.append([10, dm(cx), dm(cy), round(ang, 4), dm(L), dm(Wd), dm(h), nm])
        if 'Palais de Justice Historique' in nm:
            cx, cy, ang, L, Wd = obb(geom); mons.append([11, dm(cx), dm(cy), round(ang, 4), dm(L), dm(Wd), dm(h), nm])
        if part_tree is not None:
            mine = [raw_parts[i] for i in part_tree.query(geom) if geom.buffer(0.5).contains(raw_parts[i]['g'].centroid)]
            if mine and unary_union([q['g'] for q in mine]).intersection(geom).area / max(geom.area, 1) > 0.7:
                flags |= 4
                for q in mine:
                    if q['used']:
                        continue
                    q['used'] = True
                    for pg in polys(q['g'].simplify(0.25)):
                        if pg.area >= 3:
                            parts.append([dm(q['h']), dm(q['mh']), kind, poly_out(pg), q['rs'], dm(q['rh'])])
    for pg in polys(geom.simplify(0.25)):
        if pg.area < 6:
            continue
        pg = Polygon(pg.exterior.coords, [i.coords for i in pg.interiors]) if pg.exterior.is_ccw else Polygon(list(pg.exterior.coords)[::-1], [i.coords for i in pg.interiors])
        inset = 0
        if not (flags & 28) and kind not in (3, 4) and 6 <= h <= 34 and pg.area > 45 and len(pg.interiors) == 0:
            dd = min(2.6, math.sqrt(pg.area) / 5)
            cand = [q for q in polys(pg.buffer(-dd, join_style=2)) if q.area > 8]
            if len(cand) == 1 and len(cand[0].interiors) == 0:
                q = cand[0].simplify(0.3)
                if q.is_valid and len(q.exterior.coords) >= 4 and pg.contains(q):
                    inset = [dm(min(3.0, max(1.1, dd * 0.62))), ring(q.exterior)]
        buildings.append([dm(h), kind, poly_out(pg), inset, flags])
    if nm and (kind in (1, 2) or p.get('tourism') in ('attraction', 'museum') or p.get('historic')) and geom.area > 300:
        pois.append([nm, dm(c.x), dm(c.y), 'b', round(geom.area)])

# monuments sans bâtiment OSM : tour métallique, théâtres romains, fontaines, Gros Caillou
found = set()
for f in feats:
    p = f['properties']; nm = p.get('name') or ''
    t = f['geometry']['type']
    if t == 'LineString':
        continue
    mt = 0
    if p.get('man_made') == 'tower' and ('métallique' in nm.lower() or 'Fourvière' in nm): mt = 20
    elif 'Fontaine Bartholdi' in nm and p.get('amenity') == 'fountain': mt = 21
    elif nm == 'Fontaine des Jacobins': mt = 22
    elif nm == 'Le Gros Caillou': mt = 23
    elif nm == 'Théâtre Gallo-Romain de Fourvière': mt = 24
    elif nm == 'Odéon' and p.get('historic'): mt = 25
    if not mt or mt in found:
        continue
    g = geom_of(f) if t != 'Point' else Point(proj(*f['geometry']['coordinates'][:2]))
    c = g.centroid
    if t == 'Point':
        mons.append([mt, dm(c.x), dm(c.y), 0, 0, 0, 0, nm])
    else:
        cx, cy, ang, L, Wd = obb(g); mons.append([mt, dm(cx), dm(cy), round(ang, 4), dm(L), dm(Wd), 0, nm])
    found.add(mt)
    pois.append([nm, dm(c.x), dm(c.y), 's', 5000])
if 20 not in found:
    x, y = proj(4.82225, 45.76372); mons.append([20, dm(x), dm(y), 0, 0, 0, 0, 'Tour métallique de Fourvière'])
if 21 not in found:
    x, y = proj(4.83337, 45.76760); mons.append([21, dm(x), dm(y), 0, 0, 0, 0, 'Fontaine Bartholdi'])

# ---------- surfaces : places piétonnes, espaces verts, bassins ----------
areas = []   # [type, nameIdx, rings]  type 0 = place, 1 = vert, 2 = bassin (partie plate uniquement)
names = ['']
name_idx = {'': 0}
def nid(n):
    n = n or ''
    if n not in name_idx:
        name_idx[n] = len(names); names.append(n)
    return name_idx[n]
gclass = np.zeros((ny, nx), dtype=np.uint8)      # 0 sol, 1 place, 2 vert, 3 bois
GREEN_L = {'park', 'garden', 'playground', 'dog_park'}
GREEN_U = {'grass', 'village_green', 'flowerbed', 'forest', 'meadow', 'recreation_ground', 'cemetery'}
GREEN_N = {'wood', 'scrub', 'grassland'}
woods = []
named_areas = []
for f in feats:
    p = f['properties']; g = f['geometry']
    if g['type'] not in ('Polygon', 'MultiPolygon') or 'building' in p:
        continue
    t = None
    if p.get('highway') in ('pedestrian', 'footway') and (p.get('area') == 'yes' or g['type'] == 'MultiPolygon' and str(f.get('id', '')).startswith('a') and int(str(f['id'])[1:]) % 2 == 1) or p.get('place') == 'square':
        t = 0
    elif p.get('leisure') in GREEN_L or p.get('landuse') in GREEN_U or p.get('natural') in GREEN_N:
        t = 1
    if t is None:
        continue
    if (fnum(p.get('layer')) or 0) < 0 or p.get('tunnel') or p.get('indoor') or p.get('bridge'):
        continue
    geom = geom_of(f).intersection(BBX)
    if geom.is_empty or geom.area < 30:
        continue
    wood = p.get('natural') in ('wood', 'scrub') or p.get('landuse') == 'forest'
    if t == 1:
        woods.append((geom, 70 if wood else 320))
    fl = geom.intersection(flat_region)
    for pg in polys(fl.simplify(0.4) if not fl.is_empty else fl):
        if pg.area >= 30:
            areas.append([t, nid(p.get('name')), poly_out(pg)])
    hl = geom.intersection(hill_region)
    if not hl.is_empty and hl.area > 20:
        bx0, by0, bx1, by1 = hl.bounds
        i0 = max(0, int((bx0 - x0) / G)); i1 = min(nx, int((bx1 - x0) / G) + 2); j0 = max(0, int((by0 - y0) / G)); j1 = min(ny, int((by1 - y0) / G) + 2)
        m = shapely.contains_xy(geom, GX[j0:j1, i0:i1], GY[j0:j1, i0:i1])
        sub = gclass[j0:j1, i0:i1]
        sub[m] = np.maximum(sub[m], 3 if wood else 2) if t == 1 else np.where(sub[m] == 0, 1, sub[m])
    if p.get('name') and t == 0 and geom.area > 600:
        named_areas.append([nid(p['name']), poly_out(geom.simplify(1.0) if isinstance(geom, Polygon) else max(polys(geom), key=lambda q: q.area).simplify(1.0))])
        if geom.area > 900 and BB.contains(geom.centroid):
            c = geom.centroid
            pois.append([p['name'], dm(c.x), dm(c.y), 's', round(geom.area)])
for bgeom in basins:
    for pg in polys(bgeom.simplify(0.3)):
        areas.append([2, 0, poly_out(pg)])

# ---------- voirie ----------
TYPES = ['trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'service', 'pedestrian', 'footbridge']
TMAP = {'motorway': 0, 'trunk': 0, 'motorway_link': 0, 'trunk_link': 0, 'primary': 1, 'primary_link': 1, 'secondary': 2, 'secondary_link': 2,
        'tertiary': 3, 'tertiary_link': 3, 'unclassified': 4, 'residential': 5, 'living_street': 6, 'service': 7, 'pedestrian': 8}
ways = []
for f in feats:
    p = f['properties']; g = f['geometry']
    if g['type'] != 'LineString' or 'highway' not in p:
        continue
    hw = p['highway']
    bridge = p.get('bridge') not in (None, 'no')
    if hw in TMAP:
        t = TMAP[hw]
    elif hw in ('footway', 'cycleway', 'path') and bridge:
        t = 9
    else:
        continue
    if p.get('area') == 'yes' or p.get('tunnel') not in (None, 'no') or (fnum(p.get('layer')) or 0) < 0 or p.get('indoor') or p.get('covered') == 'yes':
        continue
    if t == 7 and p.get('service') in ('parking_aisle', 'driveway') and not bridge:
        continue
    if p.get('access') in ('private', 'no') and t == 7:
        continue
    ow = p.get('oneway')
    oneway = 1 if ow in ('yes', '1', 'true') or p.get('junction') == 'roundabout' else (-1 if ow == '-1' else 0)
    coords = [tuple(c[:2]) for c in g['coordinates']]
    if oneway == -1:
        coords = coords[::-1]; oneway = 1
    ways.append(dict(t=t, n=p.get('name'), o=oneway, l=int(fnum(p.get('lanes')) or 0), w=fnum(p.get('width')) or 0, b=1 if bridge else 0, c=coords))
cnt = collections.Counter()
for w_ in ways:
    for i, c in enumerate(w_['c']):
        cnt[c] += 2 if i in (0, len(w_['c']) - 1) else 1
node_ids = {}; node_xy = []
def node(key, xy):
    if key not in node_ids:
        node_ids[key] = len(node_xy); node_xy.append(xy)
    return node_ids[key]
edges = []; extra = 0
for w_ in ways:
    cs = w_['c']; pts = [proj(*c) for c in cs]
    start = 0
    for i in range(1, len(cs)):
        if cnt[cs[i]] > 1 or i == len(cs) - 1:
            seg_keys = cs[start:i + 1]; seg = pts[start:i + 1]
            start = i
            inside = [BBX.contains(Point(q)) for q in seg]
            if not any(inside):
                continue
            a_key, b_key = seg_keys[0], seg_keys[-1]
            if not inside[0]:
                k = inside.index(True)
                seg = seg[max(0, k - 1):]; extra += 1; a_key = ('cut', extra)
                inside = inside[max(0, k - 1):]
            if not inside[-1]:
                k = len(inside) - 1 - inside[::-1].index(True)
                seg = seg[:k + 2]; extra += 1; b_key = ('cut', extra)
            if len(seg) < 2:
                continue
            ls = LineString(seg)
            if ls.length < 0.5:
                continue
            q = list(ls.simplify(0.35).coords)
            # sur les pentes : un point tous les 7 m au plus, pour que la chaussée suive le relief
            dense = [q[0]]
            for k in range(1, len(q)):
                ax, ay = q[k - 1]; bx, by = q[k]
                L = math.hypot(bx - ax, by - ay)
                if L > 7 and max(t_at(ax, ay), t_at(bx, by), t_at((ax + bx) / 2, (ay + by) / 2)) > 0:
                    n = int(math.ceil(L / 7))
                    for j in range(1, n):
                        dense.append((ax + (bx - ax) * j / n, ay + (by - ay) * j / n))
                dense.append(q[k])
            a = node(a_key, dense[0]); b2 = node(b_key, dense[-1])
            flat = []
            for x, y in dense:
                flat += [dm(x), dm(y)]
            edges.append([w_['t'], nid(w_['n']), w_['o'], w_['l'], dm(w_['w']), w_['b'], a, b2, flat])

# ---------- arbres (relevés + bois des collines), lampadaires, feux ----------
trees, lamps, signals = [], [], []
for f in feats:
    p = f['properties']; g = f['geometry']
    if g['type'] != 'Point':
        continue
    x, y = proj(*g['coordinates'][:2])
    if not BBX.contains(Point(x, y)):
        continue
    if p.get('natural') == 'tree':
        trees += [dm(x), dm(y)]
    elif p.get('highway') == 'street_lamp':
        lamps += [dm(x), dm(y)]
    elif p.get('highway') == 'traffic_signals':
        signals += [dm(x), dm(y)]
    nm = p.get('name')
    if nm and BB.contains(Point(x, y)) and (p.get('place') == 'square' or p.get('tourism') in ('attraction', 'museum', 'viewpoint') or p.get('historic') in ('monument', 'castle')
                                         or p.get('amenity') in ('theatre', 'townhall') or p.get('railway') == 'station'):
        pois.append([nm, dm(x), dm(y), 'p', 0])
n_real = len(trees) // 2
# belvédères : pas d'arbres de sous-bois devant, pour garder la vue dégagée
views = [Point(proj(*f['geometry']['coordinates'][:2])) for f in feats if f['geometry']['type'] == 'Point' and f['properties'].get('tourism') == 'viewpoint']
view_zone = unary_union([v.buffer(80) for v in views]) if views else Point(0, 0).buffer(0)
rng = np.random.default_rng(7)
btree = STRtree([shape(dict(type='Polygon', coordinates=[[(b[2][0][i] / 10, b[2][0][i + 1] / 10) for i in range(0, len(b[2][0]), 2)]])) for b in buildings])
wood_pts = 0
for geom, dens in woods:
    geom = geom.intersection(BB)
    if geom.is_empty or geom.area < 150:
        continue
    n = int(min(600, geom.area / dens))
    bx0, by0, bx1, by1 = geom.bounds
    tries = 0; got = 0
    while got < n and tries < n * 6:
        tries += 1
        x = bx0 + rng.random() * (bx1 - bx0); y = by0 + rng.random() * (by1 - by0)
        pt = Point(x, y)
        if not geom.contains(pt) or river.contains(pt) or view_zone.contains(pt):
            continue
        if any(btree.geometries[i].contains(pt) for i in btree.query(pt)):
            continue
        trees += [dm(x), dm(y)]; got += 1; wood_pts += 1
        if wood_pts > 4500:
            break
    if wood_pts > 4500:
        break

gz = np.flipud(T)                                   # lignes vers le sud (z croissant)
out = dict(
    v=3,
    bb=[dm(v) for v in BB.bounds], bbx=[dm(v) for v in BBX.bounds],
    grid=dict(g=G, nx=nx, nz=ny, h=[int(round(v * 10)) for v in gz.ravel()], c=''.join(str(int(v)) for v in np.flipud(gclass).ravel())),
    ground=[poly_out(pg) for pg in polys(ground_flat) if pg.area > 2],
    land=[poly_out(pg) for pg in polys(ground)],
    b=buildings, p=parts, m=mons, real=real, a=areas, na=named_areas, names=names, e=edges,
    nodes=[[dm(x), dm(y)] for x, y in node_xy],
    trees=trees, lamps=lamps, signals=signals, pois=pois,
)
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
import os
print('batiments', len(buildings), dict(stat), 'volumes', len(parts), 'toits en pente', sum(1 for b in buildings if b[3]), 'zones', collections.Counter(b[4] & 3 for b in buildings), 'maquette', sum(1 for b in buildings if b[4] & 16))
print('monuments', [(m[0], m[7], round(m[4] / 10), round(m[5] / 10), round(m[6] / 10)) for m in mons])
print('surfaces plates', collections.Counter(a[0] for a in areas), 'troncons', len(edges), 'noeuds', len(node_xy), collections.Counter(TYPES[e[0]] for e in edges))
print('arbres', len(trees) // 2, '(dont bois', wood_pts, ') lampadaires', len(lamps) // 2, 'feux', len(signals) // 2, 'sol plat', len(out['ground']), 'cases en pente', int((~flat_cell).sum()))
print('pois', len(pois), 'belvédères', len(views), 'taille', os.path.getsize(OUT))
