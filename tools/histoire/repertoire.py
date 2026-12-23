#!/usr/bin/env python3
"""Répertoire des lieux nommés de tout Lyon, tiré d'OpenStreetMap (extrait /home/claude/raw/osm/lyon_entier.geojsonseq).
Écrit /tmp/lyon-repertoire.json : { noms: [[nom, genre, x, z, rayon]…], rues: {nom: [[x,z]…]…} } dans le repère du jeu.
Sert à placer les scènes de l'histoire sur la vraie carte.   tools/verrou.sh python3 tools/histoire/repertoire.py
Interroger ensuite :  python3 tools/histoire/repertoire.py cherche "gros caillou" """
import json, sys, math
SORTIE = '/tmp/lyon-repertoire.json'
OX, OY = 1842511.1137, 5174721.0176
def fabrique():
    from pyproj import Transformer
    T = Transformer.from_crs(4326, 3946, always_xy=True)
    noms, rues = [], {}
    garde = ('amenity', 'tourism', 'historic', 'leisure', 'building', 'man_made', 'railway', 'place', 'bridge', 'natural', 'shop', 'office', 'waterway', 'landuse', 'public_transport', 'station', 'artwork_type', 'tunnel', 'aeroway', 'military', 'craft', 'entrance', 'ruins', 'memorial', 'sport', 'attraction', 'barrier')
    pts = []; ref = []
    def ajoute(coords): i = len(pts); pts.extend(coords); return (i, len(pts))
    for l in open('/home/claude/raw/osm/lyon_entier.geojsonseq', encoding='utf8'):
        l = l.strip('\x1e\n ');
        if '"name"' not in l and '"steps"' not in l: continue
        d = json.loads(l); p = d['properties']; g = d['geometry']; n = p.get('name')
        t = g['type']; c = g['coordinates']
        if t == 'Point': co = [c]
        elif t == 'LineString': co = c
        elif t == 'Polygon': co = c[0]
        elif t == 'MultiPolygon': co = max((q[0] for q in c), key=len)
        elif t == 'MultiLineString': co = [q for s in c for q in s]
        else: continue
        co = [q[:2] for q in co]
        if p.get('highway') and t in ('LineString', 'MultiLineString') and (n or p['highway'] == 'steps'):
            ref.append(('rue', n or '', p['highway'], ajoute(co), p.get('tunnel'), p.get('bridge'), p.get('layer'), p.get('step_count'))); continue
        if not n: continue
        genre = next((f'{k}={p[k]}' for k in garde if k in p), None) or next((f'{k}={v}' for k, v in p.items() if k in ('highway', 'route')), '?')
        ref.append(('nom', n, genre, ajoute(co), None, None, None, None))
    import numpy as np
    a = np.array(pts); X, Y = T.transform(a[:, 0], a[:, 1]); x = X - OX; z = -(Y - OY)
    esc = []
    for (k, n, g, (i, j), tu, br, la, sc) in ref:
        u, v = x[i:j], z[i:j]
        if k == 'rue':
            pl = [[round(float(p), 1), round(float(q), 1)] for p, q in zip(u, v)]
            if g == 'steps': esc.append([n, pl, sc])
            if n: rues.setdefault(n, []).append([g, tu or '', br or '', pl])
        else:
            cx, cz = float((u.min() + u.max()) / 2), float((v.min() + v.max()) / 2); noms.append([n, g, round(cx, 1), round(cz, 1), round(float(max(np.ptp(u), np.ptp(v)) / 2), 1)])
    json.dump({'noms': noms, 'rues': rues, 'escaliers': esc}, open(SORTIE, 'w'), ensure_ascii=False)
    print(len(noms), 'lieux nommés,', len(rues), 'rues,', len(esc), 'escaliers')
def norme(s):
    import unicodedata
    return ''.join(c for c in unicodedata.normalize('NFD', s.lower()) if not unicodedata.combining(c)).replace('’', "'")
def cherche(mots, maxi=25):
    D = json.load(open(SORTIE)); m = norme(mots); n = 0
    for q in D['noms']:
        if m in norme(q[0]): print(f'  {q[0]:55s} {q[1]:34s} x {q[2]:8.1f}  z {q[3]:8.1f}  r {q[4]:.0f}'); n += 1
        if n >= maxi: print('  …'); break
    for r, l in D['rues'].items():
        if m in norme(r):
            P = [p for s in l for p in s[3]]; xs = [p[0] for p in P]; zs = [p[1] for p in P]
            print(f"  RUE {r} [{','.join(sorted({s[0] for s in l}))}{' tunnel' if any(s[1] for s in l) else ''}{' pont' if any(s[2] for s in l) else ''}] x {min(xs):.0f}..{max(xs):.0f}  z {min(zs):.0f}..{max(zs):.0f}")
def pres(x, z, r=60):
    D = json.load(open(SORTIE)); o = []
    for q in D['noms']:
        d = math.hypot(q[2] - x, q[3] - z)
        if d < r + min(q[4], 30): o.append((d, q))
    for d, q in sorted(o, key=lambda t: t[0])[:40]: print(f'  {d:5.0f} m  {q[0]:50s} {q[1]:30s} {q[2]:8.1f} {q[3]:8.1f}')
    R = []
    for r2, l in D['rues'].items():
        b = min((math.hypot(p[0] - x, p[1] - z) for s in l for p in s[3]), default=1e9)
        if b < r: R.append((b, r2))
    print('  rues :', ', '.join(f'{n} ({d:.0f})' for d, n in sorted(R)[:14]))
if __name__ == '__main__':
    a = sys.argv[1:]
    if not a: fabrique()
    elif a[0] == 'cherche':
        for m in a[1:]: print('—', m); cherche(m)
    elif a[0] == 'pres': pres(float(a[1]), float(a[2]), float(a[3]) if len(a) > 3 else 60)
