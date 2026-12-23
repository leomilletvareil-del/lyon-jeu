"""Ponts, viaducs, passerelles et trémies relevés dans le relief -> /home/claude/raw/laser/structures.json (pour MONUMENTS et RUES)
usage : structures.py    (après la publication du relief version 2)
[{ nom, genre: route·rail·passerelle·tablier, sur: Saône·Rhône·…·terre, x, z, aire, y (médiane du tablier), bas, haut, degage (hauteur libre maximale dessous), pente (%), contour: [[x, z], …] }]"""
import cv2, shapely, osm
from scipy import ndimage as ndi
from commun import *
import eaux
P = 2; n = ((NZ - 1) // P + 1, (NX - 1) // P + 1); T = np.full(n, np.nan, np.float32); H = np.full(n, np.nan, np.float32)
for I, J in fins():
    f = LAS + f'relief/r_{I}_{J}.npz'
    if not os.path.exists(f): continue
    d = np.load(f); s = (slice((J - J0) * COTE // P, (J - J0) * COTE // P + COTE // P + 1), slice((I - I0) * COTE // P, (I - I0) * COTE // P + COTE // P + 1)); T[s] = d['p'][::P, ::P]; H[s] = d['h'][::P, ::P]
m = cv2.morphologyEx(np.isfinite(T).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)); lab, k = ndi.label(m); V = [(p, g) for p, g in osm.lit('voies') if p.get('bridge') not in (None, 'no') and g.geom_type == 'LineString']; A = shapely.STRtree([g for _, g in V]); E = [(q[0], q[3]) for q in eaux.lit()]; O = []
for a, s in enumerate(ndi.find_objects(lab), 1):
    g = lab[s] == a; v = g & np.isfinite(T[s])
    if v.sum() * P * P < 40: continue
    t = T[s][v]; e = (T[s] - H[s])[v]; c = max(cv2.findContours(np.pad(g.astype(np.uint8), 1), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[0], key=len)[:, 0].astype(float)
    if len(c) < 4: continue
    q = shapely.Polygon(np.stack([GX0 + (s[1].start + c[:, 0] - 1) * P, GZ0 + (s[0].start + c[:, 1] - 1) * P], 1)).buffer(1).simplify(1); q = max(polys(q), key=lambda r: r.area); w = [(V[i][0], V[i][1].intersection(q).length) for i in A.query(q)]; w = sorted([x for x in w if x[1] > 4], key=lambda x: -x[1]); genre = 'tablier'; nom = ''
    if w: r = [x for x in w if 'railway' in x[0]]; h = [x for x in w if x[0].get('highway') in ('footway', 'path', 'cycleway', 'pedestrian', 'steps')]; genre = 'rail' if sum(x[1] for x in r) > .5 * sum(x[1] for x in w) else 'passerelle' if len(h) == len(w) else 'route'; nom = next((x[0].get('bridge:name') or x[0].get('name') for x in w if x[0].get('bridge:name') or x[0].get('name')), '')
    sur = max(((n_, x.intersection(q).area) for n_, x in E if x.intersects(q)), key=lambda x: x[1], default=('terre', 0)); x0, z0, x1, z1 = q.bounds; L = math.hypot(*(lambda b: (b[0], b[1]))(cv2.minAreaRect(c.astype(np.float32))[1])) * P
    O.append(dict(nom=nom, genre=genre, sur=sur[0] if sur[1] > .15 * q.area else 'terre', x=round(q.centroid.x, 1), z=round(q.centroid.y, 1), aire=round(q.area), y=round(float(np.median(t)), 2), bas=round(float(np.percentile(t, 2)), 2), haut=round(float(np.percentile(t, 98)), 2), degage=round(float(np.percentile(e, 95)), 1), pente=round(100 * float(np.percentile(t, 98) - np.percentile(t, 2)) / max(L, 1), 1), contour=[[round(a_, 1), round(b_, 1)] for a_, b_ in list(q.exterior.coords)[:-1]]))
O.sort(key=lambda o: -o['aire']); ecrit_json(LAS + 'structures.json', O); print(len(O), 'ouvrages'); [print(f"  {o['genre']:11s}{o['nom'][:38]:40s}sur {o['sur'][:22]:24s}{o['aire']:7d} m2  y {o['y']:6.1f}  dégagé {o['degage']} m") for o in O[:30]]
