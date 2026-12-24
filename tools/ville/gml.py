"""Lecture des maquettes 3D photographiées 2018 (CityGML, Métropole de Lyon, Licence Ouverte 2.0).

lire(fichier.gml) -> liste d'objets {id, attrs, surfs:[{t, rings:[(n,3)], tex, uv:[(n,2)]}]}
Repère du jeu : x = est (m), y = altitude NGF (m), z = sud (m), origine = statue de Louis XIV.
t : 'R' toit, 'W' mur, 'G' sol, 'X' autre (ponts, fontaines, relief…)
"""
import os, sys, pickle
import numpy as np
from lxml import etree
from pyproj import Transformer

OX, OY = Transformer.from_crs(4326, 3946, always_xy=True).transform(4.83205, 45.75780)
GML = '{http://www.opengis.net/gml}'
GID = GML + 'id'
OBJETS = ('Building', 'Bridge', 'CityFurniture', 'GenericCityObject', 'ReliefFeature', 'TINRelief', 'SolitaryVegetationObject')
TYPES = {'RoofSurface': 'R', 'WallSurface': 'W', 'GroundSurface': 'G', 'OuterCeilingSurface': 'C', 'OuterFloorSurface': 'F', 'InstallationSurface': 'X'}


def _pts(txt):
    a = np.array(txt.split(), dtype=np.float64).reshape(-1, 3)
    return np.stack([a[:, 0] - OX, a[:, 2], -(a[:, 1] - OY)], 1)


def lire(path):
    base = os.path.dirname(path)
    uv = {}      # id d'anneau -> (texture, tableau uv)
    coul = {}    # id de surface -> couleur diffuse (matériaux sans photo)
    objs, cur, pile = [], None, []
    ctx = etree.iterparse(path, events=('start', 'end'), huge_tree=True)
    for ev, el in ctx:
        if not isinstance(el.tag, str):
            continue
        q = etree.QName(el).localname
        if ev == 'start':
            if q in OBJETS and cur is None:
                cur = dict(id=el.get(GID), genre=q, attrs={}, surfs=[], _el=el)
                pile = []
            elif cur is not None and q in TYPES:
                pile.append(TYPES[q])
            continue
        if q == 'ParameterizedTexture':
            im = el.findtext('{*}imageURI')
            for tc in el.iter('{*}textureCoordinates'):
                r = tc.get('ring', '').lstrip('#')
                a = np.array([v if '#' not in v else 'nan' for v in tc.text.split()], dtype=np.float32).reshape(-1, 2)
                if np.isfinite(a).all():
                    uv.setdefault(r, (im, a))
            el.clear()
        elif q == 'X3DMaterial':
            d = el.findtext('{*}diffuseColor')
            if d:
                c = tuple(float(v) for v in d.split())
                for t in el.iter('{*}target'):
                    coul[(t.text or '').strip().lstrip('#')] = c
            el.clear()
        elif cur is not None:
            if q in TYPES and pile:
                pile.pop()
            elif q in ('stringAttribute', 'intAttribute', 'doubleAttribute'):
                v = el.findtext('{*}value')
                if v and v not in ('-9999',):
                    cur['attrs'][el.get('name')] = v
            elif q == 'Polygon' or q == 'Triangle':
                rings, ids = [], []
                for lr in el.iter(GML + 'LinearRing'):
                    pl = lr.findtext(GML + 'posList')
                    if pl is None:
                        pl = ' '.join(p.text for p in lr.iter(GML + 'pos'))
                    p = _pts(pl)
                    if len(p) > 3:
                        rings.append(p); ids.append(lr.get(GID))
                if rings:
                    cur['surfs'].append(dict(t=pile[-1] if pile else 'X', rings=rings, ids=ids, pid=el.get(GID)))
                el.clear()
            elif el is cur['_el']:
                del cur['_el']
                objs.append(cur); cur = None
                el.clear()
    # raccord des photos (l'apparence peut être avant ou après la géométrie)
    n = nt = 0
    for o in objs:
        for s in o['surfs']:
            n += 1
            s['tex'] = None; s['uv'] = None
            t = [uv.get(i) for i in s['ids']]
            if t and t[0] is not None and all(x is not None and len(x[1]) == len(r) for x, r in zip(t, s['rings'])):
                s['tex'] = os.path.join(base, t[0][0].replace('\\', '/')); s['uv'] = [x[1] for x in t]; nt += 1
            elif s['pid'] in coul:
                s['coul'] = coul[s['pid']]
            del s['ids'], s['pid']
    print(f'{os.path.basename(path)} : {len(objs)} objets, {n} faces, {nt} photographiées', file=sys.stderr)
    return objs


if __name__ == '__main__':
    pickle.dump(lire(sys.argv[1]), open(sys.argv[2], 'wb'), protocol=4)
