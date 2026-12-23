#!/usr/bin/env python3
"""Ce que les règles du jeu doivent savoir de chaque secteur de 512 m -> public/assets/jeu/s/s_I_J.pk
  bat    Int16 : emprises des immeubles, passages des rues et porches déjà découpés. [n | 0x4000 si trou, hauteur dm, pied dm, x z x z…] en dm depuis le coin du secteur
  infos  json : marches [[largeur dm, x, z, …] dm], commerces [[catégorie, nom, x, z, adresse?] m]
et public/assets/jeu/ville.pk : ce qui sert partout (grande carte, noms) : eau, vert, places, piétons, quartiers, arrondissements, lieux.
  tools/verrou.sh --fond python3 src/jeu/donnees/secteurs.py [secteurs | ville | tout] [I,J …]
Sources rangées par secteur par l'équipe RUES : /home/claude/raw/eq_rues/src/{osm,bati}_I_J.pkl
"""
import sys, os, json, pickle, glob, time, collections, warnings
warnings.filterwarnings('ignore'); import numpy as np, shapely
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
RAC = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..')); sys.path.insert(0, RAC + '/tools/ville'); import paquet
SRC = '/home/claude/raw/eq_rues/src/'; OUT = RAC + '/public/assets/jeu/'; X0, Z0, C = -1280, -2176, 512; T0 = time.time(); dit = lambda *a: print(round(time.time() - T0), 's', *a, flush=True)
AUTO = {'motorway': 13, 'trunk': 12, 'primary': 8, 'secondary': 7, 'tertiary': 6, 'unclassified': 5.4, 'residential': 5, 'living_street': 4.4, 'service': 3.4, 'busway': 4}
CAT = {'restaurant': 'r', 'cafe': 'c', 'bar': 'c', 'pub': 'c', 'fast_food': 'r', 'ice_cream': 'g', 'theatre': 'k', 'cinema': 'k', 'pharmacy': 'p', 'bank': 'b', 'post_office': 'b', 'library': 'k', 'marketplace': 'a'}
SH = {'bakery': 'g', 'pastry': 'g', 'chocolate': 'g', 'confectionery': 'g', 'butcher': 'a', 'cheese': 'a', 'deli': 'a', 'supermarket': 'a', 'convenience': 'a', 'greengrocer': 'a', 'wine': 'a', 'books': 'l', 'art': 'l', 'antiques': 'l', 'music': 'l', 'florist': 'f', 'clothes': 'v', 'shoes': 'v', 'jewelry': 'v', 'bag': 'v'}
def nombre(s, d=None):
    try: return float(str(s).replace(',', '.').split(';')[0].split(' ')[0].replace('m', ''))
    except (ValueError, TypeError): return d
def polys(g):
    if g is None or g.is_empty: return []
    return [g] if g.geom_type == 'Polygon' else [q for x in getattr(g, 'geoms', []) for q in polys(x)]
def aire(p, L):
    """anneaux OSM d'une surface (p['_m'] : nombre d'anneaux de chaque morceau) -> géométrie valide"""
    m = p.get('_m') or [len(L)]; i = 0; o = []
    for n in m:
        r = [a for a in L[i:i + n] if len(a) > 3]; i += n
        if r: q = Polygon(r[0], r[1:]); o.append(q if q.is_valid else q.buffer(0))
    return unary_union(o) if len(o) > 1 else o[0] if o else Polygon()
def liste():
    a = [tuple(q) for q in json.load(open(SRC + 'secteurs.json'))]; v = [tuple(map(int, s.split(','))) for s in sys.argv[2:] if ',' in s]; return v or a
def charge(I, J): return pickle.load(open(f'{SRC}osm_{I}_{J}.pkl', 'rb'))

def secteur(I, J):
    ox, oz = X0 + I * C, Z0 + J * C; zone = box(ox, oz, ox + C, oz + C); O = charge(I, J); dedans = lambda x, z: ox <= x < ox + C and oz <= z < oz + C
    # couloirs : rues qui passent sous un immeuble (porches, passages, traboules ouvertes)
    co = []
    for p, t, L in O:
        h = p.get('highway')
        if t != 'L' or not h or (p.get('tunnel') not in (None, 'no', 'building_passage')) or (nombre(p.get('layer'), 0) or 0) < 0: continue
        b = AUTO.get(h.replace('_link', '')); k = (b if b else 2.6 if p.get('tunnel') == 'building_passage' or h == 'pedestrian' else 0)
        if not k or p.get('access') in ('private', 'no') and p.get('tunnel') != 'building_passage': continue
        co += [LineString(c).buffer(min(k, nombre(p.get('width'), k) or k) / 2 if b else 1.4, cap_style=2) for c in L if len(c) > 1]
    ar = STRtree(co) if co else None; flux = []; n = 0
    for F, h, y in pickle.load(open(f'{SRC}bati_{I}_{J}.pkl', 'rb')):
        r = [a for a in F if len(a) > 3]
        if not r: continue
        g = Polygon(r[0], r[1:]); g = g if g.is_valid else g.buffer(0)
        if g.area < 5 or h < 2: continue
        c = g.representative_point()
        if not dedans(c.x, c.y): continue
        i = ar.query(g, predicate='intersects') if ar else []
        if len(i): g = g.difference(unary_union([co[k] for k in i]))
        for q in polys(g.simplify(.22)):
            if q.area < 3: continue
            for k, r in enumerate([q.exterior] + [r for r in q.interiors if Polygon(r).area > 8]):
                a = np.round((np.asarray(r.coords)[:-1, :2] - [ox, oz]) * 10).astype(int)
                if len(a) < 3: continue
                if Polygon(a).exterior.is_ccw != (k == 0): a = a[::-1]
                flux.append(np.concatenate([[len(a) | (0x4000 if k else 0), round(h * 10), round(y * 10) if y is not None and y > -900 else -32768], a.ravel()])); n += 1
    bat = np.concatenate(flux).clip(-32768, 32767).astype(np.int16) if flux else np.zeros(0, np.int16)
    marches, com, vus = [], [], set()
    for p, t, L in O:
        if t == 'L' and p.get('highway') == 'steps' and p.get('indoor') != 'yes':
            for c in L:
                m = c[len(c) // 2]
                if len(c) > 1 and dedans(*m): marches.append([round((nombre(p.get('width'), 2.4) or 2.4) * 10)] + np.round(np.asarray(LineString(c).simplify(.3).coords) * 10).astype(int).ravel().tolist())
        k = p.get('name') and (CAT.get(p.get('amenity')) or ('shop' in p and p['shop'] not in ('vacant', 'no') and SH.get(p['shop'], 's')))
        if k:
            c = L[0][0] if t == 'P' else np.mean(L[0], 0)
            if dedans(*c) and (p['name'], round(c[0] / 20)) not in vus: vus.add((p['name'], round(c[0] / 20))); num = ' '.join(x for x in (p.get('addr:housenumber'), p.get('addr:street')) if x); com.append([k, p['name'], round(float(c[0]), 1), round(float(c[1]), 1)] + ([num] if num else []))
    S = f'{OUT}s/s_{I}_{J}.pk'; paquet.ecrit(S + '.tmp', {'bat': (bat, 'i16.gz'), 'infos': (dict(I=I, J=J, marches=marches, commerces=com), 'json.gz')}); os.replace(S + '.tmp', S); return n, len(bat), len(marches), len(com), os.path.getsize(S)

def dm(r, s=1): a = np.round(np.asarray(r.coords)[:-1, :2] * 10).astype(int); return a.ravel().tolist()
def anneaux(p, trou=60): return [dm(p.exterior)] + [dm(i) for i in p.interiors if Polygon(i).area > trou]
def ville():
    vus = set(); eau, bas, vert, pie, places, quart, arr = [], [], [], [], [], [], []; lieux = {}
    for I, J in [tuple(q) for q in json.load(open(SRC + 'secteurs.json'))]:
        for p, t, L in charge(I, J):
            i = p.get('_id')
            if i in vus: continue
            if t == 'P':
                if p.get('place') in ('suburb', 'neighbourhood', 'quarter') and p.get('name') and 'rrondissement' not in p['name']: vus.add(i); quart.append([p['name'], round(float(L[0][0][0])), round(float(L[0][0][1]))])
                continue
            if t != 'A': continue
            n, l, h, le = p.get('natural'), p.get('landuse'), p.get('highway'), p.get('leisure')
            if n == 'water': vus.add(i); g = aire(p, L); (eau if g.area > 20000 else bas).append(g)
            elif le in ('park', 'garden') or l in ('grass', 'forest', 'village_green', 'meadow', 'recreation_ground', 'cemetery') or n in ('wood', 'scrub', 'grassland'):
                vus.add(i); g = aire(p, L)
                if g.area > 60: vert.append(g.simplify(.6))
            elif h == 'pedestrian' or p.get('place') == 'square':
                vus.add(i); g = aire(p, L)
                if g.area > 60: pie.append(g.simplify(.5)); places += [[p['name'], q] for q in polys(g.simplify(.5)) if p.get('name') and q.area > 120]
    dit('surfaces', len(eau), len(bas), len(vert), len(pie), len(places), len(quart))
    U = lambda l, s: [q for q in polys(unary_union([x.buffer(0) for x in l]).simplify(s)) if q.area > 40]
    A = json.load(open('/home/claude/raw/officiel/arrondissements.geojson')); arr = []
    for f in A['features']:
        q = shapely.transform(shapely.geometry.shape(f['geometry']).buffer(0), lambda c: np.stack([c[:, 0] - 1842511.1137, 5174721.0176 - c[:, 1]], 1)); nom = f['properties'].get('nom') or f['properties'].get('nomreduit') or ''; arr += [[nom, dm(r.simplify(3).exterior)] for r in polys(q)]
    places.sort(key=lambda a: -a[1].area); C_ = {'v': 6, 'eau': [anneaux(p) for p in U(eau, .8)], 'bassins': [anneaux(p) for g in bas for p in polys(g.simplify(.4)) if p.area > 8], 'vert': [anneaux(p) for p in U(vert, .8) if p.area > 120], 'pietons': [anneaux(p) for p in U(pie, .5)], 'places': [[n, dm(p.exterior)] for n, p in places], 'quartiers': quart, 'arr': arr}
    S = OUT + 'ville.pk'; paquet.ecrit(S + '.tmp', {'carte': (C_, 'json.gz')}); os.replace(S + '.tmp', S); dit('ville.pk', round(os.path.getsize(S) / 1e6, 2), 'Mo', {k: len(v) for k, v in C_.items() if k != 'v'}, [a[0] for a in arr][:9])

if __name__ == '__main__':
    quoi = sys.argv[1] if len(sys.argv) > 1 else 'tout'; os.makedirs(OUT + 's', exist_ok=True)
    if quoi in ('ville', 'tout'): ville()
    if quoi in ('secteurs', 'tout'):
        tot = 0
        for k, (I, J) in enumerate(liste()):
            try: r = secteur(I, J); tot += r[-1]
            except Exception as e: print('ÉCHEC', I, J, repr(e)); continue
            if k % 20 == 0: dit(k, (I, J), r, round(tot / 1e6, 1), 'Mo')
        dit('total', round(tot / 1e6, 1), 'Mo')
